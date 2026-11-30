// Dual-Engine Voice IO:
// 1. Synchronous Native Web Speech API (Chrome / Safari)
// 2. Zero-Key On-Device Whisper Fallback (MediaRecorder -> 16kHz PCM -> Web Worker) for Arc/Brave/Chromium forks

export class VoiceIO {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.userStopped = false;
    this.ttsMuted = false;
    this.audioCtx = null;
    this.silenceTimer = null;
    this.simWaveTimer = null;

    // On-device Whisper fallback state
    this.mediaStream = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.analyser = null;
    this.rafId = null;
    this.whisperWorker = null;
    this.whisperReady = false;
    this.activeCallbacks = null;
    this.activeRequestId = 0;
    this.transcribeTimeout = null;
    this.activeLangMode = 'hinglish';
    this.maxRecordTimer = null;
  }

  hasSpeechRecognition() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  ensureAudioContext() {
    if (!this.audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  playTone(type = 'ok') {
    if (this.ttsMuted) return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (type === 'danger') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.setValueAtTime(340, now + 0.12);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
        osc.start(now);
        osc.stop(now + 0.30);
      } else if (type === 'warn') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
        osc.start(now);
        osc.stop(now + 0.20);
      }
    } catch (_) {}
  }

  speak(text, langMode = 'hinglish', onStart = () => {}, onEnd = () => {}) {
    if (this.ttsMuted || !window.speechSynthesis || !text || this.isListening) {
      onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const targetLang = langMode === 'hindi' ? 'hi-IN' : 'en-IN';

      const picked =
        voices.find((v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().includes('in')) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(targetLang.split('-')[0]));

      if (picked) utter.voice = picked;
      utter.lang = targetLang;
      utter.rate = 1.04;
      utter.pitch = 1.0;
      utter.onstart = onStart;
      utter.onend = onEnd;
      utter.onerror = onEnd;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      onEnd();
    }
  }

  ensureWhisperWorker(onStatus) {
    if (this.whisperWorker) return this.whisperWorker;
    this.whisperWorker = new Worker('./js/whisper-worker.js', { type: 'module' });
    this.whisperWorker.addEventListener('message', async (e) => {
      const msg = e.data || {};
      if (msg.type === 'status' && onStatus) {
        onStatus(msg.message);
      } else if (msg.type === 'progress' && onStatus && msg.file && msg.file.includes('.onnx')) {
        onStatus(`Downloading voice engine (${msg.progress}% once)...`);
      } else if (msg.type === 'ready') {
        this.whisperReady = true;
      } else if (msg.type === 'result') {
        if (msg.id !== this.activeRequestId) return;
        if (this.transcribeTimeout) {
          clearTimeout(this.transcribeTimeout);
          this.transcribeTimeout = null;
        }
        const cb = this.activeCallbacks;
        this.isListening = false;
        this.activeCallbacks = null;
        if (cb) {
          if (msg.text && msg.text.length > 1) {
            cb.onResult(msg.text, 0.90);
          } else {
            cb.onError('No clear speech detected in mic recording. Speak closer to mic or tap a scenario below.');
          }
          cb.onEnd();
        }
      } else if (msg.type === 'error') {
        if (msg.id && msg.id !== this.activeRequestId) return;
        if (this.transcribeTimeout) {
          clearTimeout(this.transcribeTimeout);
          this.transcribeTimeout = null;
        }
        const cb = this.activeCallbacks;
        this.isListening = false;
        this.activeCallbacks = null;
        if (cb) {
          cb.onError(`On-device Whisper offline/blocked (${msg.message}). Use Google Chrome or type/Wispr Flow below.`);
          cb.onEnd();
        }
      }
    });
    return this.whisperWorker;
  }

  prewarmWhisper() {
    try {
      if (localStorage.getItem('fg_use_whisper') === '1') {
        const w = this.ensureWhisperWorker();
        w.postMessage({ type: 'load' });
      }
    } catch (_) {}
  }

  startWavePulse(onVolume) {
    this.stopWavePulse();
    let phase = 0;
    this.simWaveTimer = setInterval(() => {
      if (!this.isListening) return;
      phase += 0.35;
      const lvl = 0.25 + 0.35 * Math.abs(Math.sin(phase));
      if (onVolume) onVolume(lvl, 38);
    }, 90);
  }

  stopWavePulse() {
    if (this.simWaveTimer) {
      clearInterval(this.simWaveTimer);
      this.simWaveTimer = null;
    }
  }

  stopMediaRecorderHardware() {
    if (this.maxRecordTimer) {
      clearTimeout(this.maxRecordTimer);
      this.maxRecordTimer = null;
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.analyser = null;
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => {
        try { t.stop(); } catch (_) {}
      });
      this.mediaStream = null;
    }
  }

  async resampleBlobTo16k(blob) {
    const arrayBuf = await blob.arrayBuffer();
    const ctx = this.ensureAudioContext();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  }

  async startWhisperMicRecording(callbacks, langMode) {
    this.activeCallbacks = callbacks;
    this.activeLangMode = langMode;
    this.isListening = true;
    this.userStopped = false;
    this.stopWavePulse();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.isListening = false;
      callbacks.onError('Microphone hardware API unavailable. Click a voice scenario or type/Wispr Flow below.');
      callbacks.onEnd();
      return;
    }

    // Start warming Whisper model right away while user speaks!
    const worker = this.ensureWhisperWorker((statusMsg) => {
      if (callbacks.onStatus) callbacks.onStatus(statusMsg);
    });
    if (!this.whisperReady) {
      worker.postMessage({ type: 'load' });
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      this.mediaStream = stream;
      this.recordedChunks = [];

      const recorder = new MediaRecorder(stream);
      this.mediaRecorder = recorder;

      if (callbacks.onStatus) {
        callbacks.onStatus('Mic recording on-device... speak in Hinglish/Hindi, tap Mic when done (auto-stops on pause)');
      }

      // Live RMS audio visualizer + auto silence endpointing
      const ctx = this.ensureAudioContext();
      let heardSpeech = false;
      let lastSpeechAt = Date.now();
      const startedAt = Date.now();

      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        this.analyser = analyser;

        const buf = new Uint8Array(analyser.frequencyBinCount);
        const monitor = () => {
          if (!this.isListening || !this.analyser) return;
          this.analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          const db = Math.min(88, Math.max(28, Math.round(30 + rms * 135)));
          if (callbacks.onVolume) callbacks.onVolume(Math.min(1, rms * 6.5), db);

          if (rms > 0.025) {
            heardSpeech = true;
            lastSpeechAt = Date.now();
          } else if (heardSpeech && Date.now() - lastSpeechAt > 1800 && Date.now() - startedAt > 1500) {
            // User finished speaking cleanly -> stop recorder!
            this.finishWhisperRecording();
            return;
          }
          this.rafId = requestAnimationFrame(monitor);
        };
        this.rafId = requestAnimationFrame(monitor);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.recordedChunks.push(ev.data);
      };

      recorder.onstop = async () => {
        this.stopMediaRecorderHardware();
        const blob = new Blob(this.recordedChunks, { type: recorder.mimeType || 'audio/webm' });
        this.recordedChunks = [];

        if (blob.size < 500) {
          this.isListening = false;
          callbacks.onError('Recording too short — hold/speak clearly and tap Mic when finished.');
          callbacks.onEnd();
          return;
        }

        try {
          const reqId = ++this.activeRequestId;
          if (callbacks.onStatus) {
            callbacks.onStatus(this.whisperReady ? 'Transcribing locally...' : 'Loading on-device Whisper (~40MB once)...');
          }
          const pcm16k = await this.resampleBlobTo16k(blob);
          worker.postMessage({ type: 'transcribe', id: reqId, audio: pcm16k, language: langMode }, [pcm16k.buffer]);

          this.transcribeTimeout = setTimeout(() => {
            if (this.activeRequestId === reqId && this.activeCallbacks) {
              const cb = this.activeCallbacks;
              this.isListening = false;
              this.activeCallbacks = null;
              cb.onError('Speech download/decode timed out. Use Google Chrome for instant mic or type/Wispr Flow below.');
              cb.onEnd();
            }
          }, 25000);
        } catch (err) {
          this.isListening = false;
          callbacks.onError(`Audio decode error: ${err?.message || 'unknown'}`);
          callbacks.onEnd();
        }
      };

      recorder.start(250);
      this.maxRecordTimer = setTimeout(() => {
        if (this.isListening && this.mediaRecorder && this.mediaRecorder.state === 'recording') {
          this.finishWhisperRecording();
        }
      }, 11000);
    } catch (err) {
      this.stopMediaRecorderHardware();
      this.isListening = false;
      callbacks.onError(`Mic permission or hardware unavailable (${err?.name || 'Error'}). Use Chrome or type/Wispr Flow below.`);
      callbacks.onEnd();
    }
  }

  finishWhisperRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      try { this.mediaRecorder.stop(); } catch (_) {}
    } else {
      this.stopMediaRecorderHardware();
      this.isListening = false;
    }
  }

  // Must start SpeechRecognition synchronously inside user click gesture!
  startListening({ lang = 'en-IN', langMode = 'hinglish', onVolume, onStatus, onInterim, onResult, onError, onEnd }) {
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }

    const callbacks = { onVolume, onStatus, onInterim, onResult, onError, onEnd };
    this.stopListening();

    // If native SpeechRecognition previously hit 'network' or isn't present, use On-Device Whisper directly!
    let preferWhisper = false;
    try { preferWhisper = localStorage.getItem('fg_use_whisper') === '1'; } catch (_) {}

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || preferWhisper) {
      this.startWhisperMicRecording(callbacks, langMode);
      return;
    }

    this.isListening = true;
    this.userStopped = false;
    this.startWavePulse(onVolume);

    try {
      const rec = new SpeechRec();
      this.recognition = rec;
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      let finalTranscript = '';
      let latestInterim = '';
      let bestConf = 0.94;
      let submitted = false;
      let switchedToWhisper = false;
      const startedAt = Date.now();

      const clearSilenceTimer = () => {
        if (this.silenceTimer) {
          clearTimeout(this.silenceTimer);
          this.silenceTimer = null;
        }
      };

      const flushResult = () => {
        clearSilenceTimer();
        if (submitted) return;
        const combined = `${finalTranscript} ${latestInterim}`.replace(/\s+/g, ' ').trim();
        if (combined.length > 0) {
          submitted = true;
          this.userStopped = true;
          this.isListening = false;
          this.stopWavePulse();
          try { rec.stop(); } catch (_) {}
          onResult(combined, bestConf);
        }
      };

      const scheduleAutoSubmit = () => {
        clearSilenceTimer();
        this.silenceTimer = setTimeout(() => {
          flushResult();
        }, 1800);
      };

      rec.onresult = (event) => {
        let interimPart = '';
        let newlyFinal = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const alt = res[0];
          if (res.isFinal) {
            newlyFinal += ` ${alt.transcript}`;
            if (typeof alt.confidence === 'number' && alt.confidence > 0) {
              bestConf = alt.confidence;
            }
          } else {
            interimPart += ` ${alt.transcript}`;
          }
        }
        if (newlyFinal.trim()) {
          finalTranscript = `${finalTranscript} ${newlyFinal}`.trim();
        }
        latestInterim = interimPart.trim();

        const liveText = `${finalTranscript} ${latestInterim}`.replace(/\s+/g, ' ').trim();
        if (liveText && onInterim) onInterim(liveText);
        if (liveText) scheduleAutoSubmit();
      };

      rec.onerror = (e) => {
        if (e.error === 'aborted' && this.userStopped) return;

        // Crucial fix: When Arc/Brave/Embedded Chromium hits 'network', pivot seamlessly into On-Device Whisper!
        if (e.error === 'network' || e.error === 'service-not-allowed') {
          switchedToWhisper = true;
          try { localStorage.setItem('fg_use_whisper', '1'); } catch (_) {}
          clearSilenceTimer();
          this.stopWavePulse();
          try { rec.abort(); } catch (_) {}
          this.startWhisperMicRecording(callbacks, langMode);
          return;
        }

        clearSilenceTimer();
        this.isListening = false;
        this.stopWavePulse();

        if (e.error === 'not-allowed') {
          onError('Microphone permission blocked. Allow mic in browser & macOS Privacy settings, or type/dictate below.');
        } else if (e.error === 'no-speech') {
          onError('No speech heard yet — speak clearly into the mic, or click a voice scenario below.');
        } else {
          onError(`Mic note (${e.error}). Speak clearly or use the input bar below.`);
        }
      };

      rec.onend = () => {
        if (switchedToWhisper) return;
        clearSilenceTimer();
        const combined = `${finalTranscript} ${latestInterim}`.replace(/\s+/g, ' ').trim();
        if (!submitted && combined.length > 0) {
          submitted = true;
          this.stopWavePulse();
          this.isListening = false;
          onResult(combined, bestConf);
          onEnd();
          return;
        }
        if (!submitted && !this.userStopped && Date.now() - startedAt < 1800) {
          // Silent <1s close in Chromium fork: switch seamlessly to on-device Whisper recording!
          switchedToWhisper = true;
          try { localStorage.setItem('fg_use_whisper', '1'); } catch (_) {}
          this.stopWavePulse();
          this.startWhisperMicRecording(callbacks, langMode);
          return;
        }
        this.stopWavePulse();
        this.isListening = false;
        onEnd();
      };

      rec.start();
    } catch (err) {
      this.stopWavePulse();
      this.startWhisperMicRecording(callbacks, langMode);
    }
  }

  stopListening() {
    this.userStopped = true;
    this.stopWavePulse();
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.finishWhisperRecording();
      return;
    }
    this.activeRequestId += 1;
    this.activeCallbacks = null;
    if (this.transcribeTimeout) {
      clearTimeout(this.transcribeTimeout);
      this.transcribeTimeout = null;
    }
    this.isListening = false;
    this.stopMediaRecorderHardware();
    if (this.recognition) {
      try { this.recognition.stop(); } catch (_) {}
    }
  }
}
