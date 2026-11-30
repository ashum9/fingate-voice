// Web Speech API + Web Audio Chimes + Ambient Noise Analyzer (Zero API Keys)

export class VoiceIO {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.ttsMuted = false;
    this.audioCtx = null;
    this.preferredLang = 'hi-IN'; // 'hi-IN' or 'en-IN'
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
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.32);
      } else if (type === 'warn') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    } catch (_) {}
  }

  speak(text, langMode = 'hinglish', onStart = () => {}, onEnd = () => {}) {
    if (this.ttsMuted || !window.speechSynthesis || !text) {
      onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const targetLang = langMode === 'english' ? 'en-IN' : 'hi-IN';

      const picked =
        voices.find((v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(targetLang.split('-')[0])) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().includes('in'));

      if (picked) utter.voice = picked;
      utter.lang = targetLang;
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.onstart = onStart;
      utter.onend = onEnd;
      utter.onerror = onEnd;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      onEnd();
    }
  }

  startListening({ lang = 'hi-IN', onInterim, onResult, onError, onEnd }) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      onError('Browser Web Speech API not supported in this window. Use the Voice Test Clips or text input below.');
      onEnd();
      return;
    }

    try {
      if (this.recognition) {
        try { this.recognition.stop(); } catch (_) {}
      }
      const rec = new SpeechRec();
      this.recognition = rec;
      this.isListening = true;
      rec.lang = lang;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      let finalCaptured = '';
      let finalConf = 0.94;

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalCaptured += res[0].transcript;
            if (typeof res[0].confidence === 'number' && res[0].confidence > 0) {
              finalConf = res[0].confidence;
            }
          } else {
            interim += res[0].transcript;
          }
        }
        if (interim && onInterim) onInterim(interim);
        if (finalCaptured && onResult) {
          onResult(finalCaptured.trim(), finalConf);
        }
      };

      rec.onerror = (e) => {
        if (e.error !== 'aborted' && onError) {
          onError(e.error === 'not-allowed'
            ? 'Microphone permission denied. Click "Allow" in browser bar or use the sample voice clips below.'
            : `Mic error (${e.error}). Try speaking clearly or click a sample clip.`);
        }
      };

      rec.onend = () => {
        this.isListening = false;
        if (onEnd) onEnd();
      };

      rec.start();
    } catch (err) {
      this.isListening = false;
      onError(err?.message || 'Unable to start microphone');
      onEnd();
    }
  }

  stopListening() {
    this.isListening = false;
    if (this.recognition) {
      try { this.recognition.stop(); } catch (_) {}
    }
  }
}
