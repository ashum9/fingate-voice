import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/dist/transformers.min.mjs';

env.allowLocalModels = false;
env.useBrowserCache = true;
// Force single-threaded WASM so pages without COOP/COEP headers never deadlock
if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
}

let transcriber = null;
let loadingPromise = null;

async function getTranscriber() {
  if (transcriber) return transcriber;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    self.postMessage({ type: 'status', message: 'Loading on-device Whisper speech engine (~40 MB, cached once)...' });
    transcriber = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (p) => {
        if (p && p.status === 'progress' && typeof p.progress === 'number') {
          self.postMessage({
            type: 'progress',
            file: p.file || 'model',
            progress: Math.round(p.progress),
          });
        }
      },
    });
    self.postMessage({ type: 'ready' });
    return transcriber;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

self.addEventListener('message', async (event) => {
  const { type, id, audio, language } = event.data || {};
  if (type === 'load') {
    try {
      await getTranscriber();
    } catch (err) {
      self.postMessage({ type: 'error', id, message: err?.message || 'Failed to load speech model' });
    }
    return;
  }

  if (type === 'transcribe') {
    try {
      const asr = await getTranscriber();
      self.postMessage({ type: 'status', message: 'Transcribing your voice locally on device...' });
      const out = await asr(audio, {
        language: language === 'hindi' ? 'hindi' : 'english',
        task: 'transcribe',
        chunk_length_s: 15,
      });
      const text = (out && out.text ? String(out.text) : '').replace(/\[.*?\]/g, '').trim();
      self.postMessage({ type: 'result', id, text });
    } catch (err) {
      self.postMessage({ type: 'error', id, message: err?.message || 'Local transcription failed' });
    }
  }
});
