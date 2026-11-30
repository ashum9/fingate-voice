// Web Speech API (synchronous gesture start + continuous mode) + TTS + Web Audio Chimes

export class VoiceIO {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.userStopped = false;
    this.ttsMuted = false;
    this.audioCtx = null;
    this.silenceTimer = null;
    this.simWaveTimer = null;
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

  startWavePulse(onVolume) {
    this.stopWavePulse();
    let phase = 0;
    this.simWaveTimer = setInterval(() => {
      if (!this.isListening) return;
      phase += 0.35;
      const lvl = 0.28 + 0.42 * Math.abs(Math.sin(phase));
      if (onVolume) onVolume(lvl, 38);
    }, 90);
  }

  stopWavePulse() {
    if (this.simWaveTimer) {
      clearInterval(this.simWaveTimer);
      this.simWaveTimer = null;
    }
  }

  // Must start recognition synchronously inside the user click gesture!
  startListening({ lang = 'en-IN', onVolume, onInterim, onResult, onError, onEnd }) {
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      onError('Live mic ASR requires Google Chrome / Edge / Safari. Click a voice scenario or dictate into the text box below.');
      onEnd();
      return;
    }

    this.stopListening();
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
      let lastError = null;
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
          if (onResult) onResult(combined, bestConf);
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
        lastError = e.error;
        if (e.error === 'aborted' && this.userStopped) return;

        clearSilenceTimer();
        this.isListening = false;
        this.stopWavePulse();

        if (e.error === 'network') {
          onError('Speech service blocked/offline ("network" error in this browser). Use Google Chrome, or use Wispr Flow / type in the box below.');
        } else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          onError('Microphone permission blocked. Allow mic in address bar & macOS Privacy settings, or type/dictate below.');
        } else if (e.error === 'no-speech') {
          onError('No speech heard — hold/keep speaking clearly into the mic, or dictate into the text box below.');
        } else {
          onError(`Mic stopped (${e.error}). Speak clearly in Chrome or dictate into the text box below.`);
        }
      };

      rec.onend = () => {
        clearSilenceTimer();
        const combined = `${finalTranscript} ${latestInterim}`.replace(/\s+/g, ' ').trim();
        if (!submitted && combined.length > 0) {
          submitted = true;
          this.stopWavePulse();
          this.isListening = false;
          if (onResult) onResult(combined, bestConf);
          if (onEnd) onEnd();
          return;
        }
        // If Safari/Chrome silently terminated in < 1.5s with no error message shown, inform user clearly
        if (!submitted && !this.userStopped && !lastError && Date.now() - startedAt < 1800) {
          onError('Browser speech service closed after 1s (common in Arc/Brave/non-dictation Safari). Open in Google Chrome or type/dictate via Wispr Flow below!');
        }
        this.stopWavePulse();
        this.isListening = false;
        if (onEnd) onEnd();
      };

      rec.start();
    } catch (err) {
      this.stopWavePulse();
      this.isListening = false;
      onError(err?.message || 'Unable to start speech capture');
      onEnd();
    }
  }

  stopListening() {
    this.userStopped = true;
    this.isListening = false;
    this.stopWavePulse();
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.recognition) {
      try { this.recognition.stop(); } catch (_) {}
    }
  }
}
