// Universal Voice IO:
// 1. Synchronous Native Web Speech API (Google Chrome / Safari)
// 2. Instant Zero-Latency Wispr Flow & macOS Dictation Capture Mode (focuses dictation box + RMS wave monitor)

export class VoiceIO {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.userStopped = false;
    this.ttsMuted = false;
    this.audioCtx = null;
    this.silenceTimer = null;
    this.simWaveTimer = null;
    this.mediaStream = null;
    this.analyser = null;
    this.rafId = null;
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

  async startLiveWaveMeter(onVolume) {
    this.stopLiveWaveMeter();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.startWavePulse(onVolume);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaStream = stream;
      const ctx = this.ensureAudioContext();
      if (!ctx) {
        this.startWavePulse(onVolume);
        return;
      }
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      this.analyser = analyser;

      const buf = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        if (!this.isListening || !this.analyser) return;
        this.analyser.getByteTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        const db = Math.min(88, Math.max(28, Math.round(30 + rms * 135)));
        if (onVolume) onVolume(Math.min(1, rms * 6.5), db);
        this.rafId = requestAnimationFrame(draw);
      };
      this.rafId = requestAnimationFrame(draw);
    } catch (_) {
      this.startWavePulse(onVolume);
    }
  }

  stopLiveWaveMeter() {
    this.stopWavePulse();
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

  startWavePulse(onVolume) {
    this.stopWavePulse();
    let phase = 0;
    this.simWaveTimer = setInterval(() => {
      if (!this.isListening) return;
      phase += 0.35;
      const lvl = 0.22 + 0.35 * Math.abs(Math.sin(phase));
      if (onVolume) onVolume(lvl, 36);
    }, 90);
  }

  stopWavePulse() {
    if (this.simWaveTimer) {
      clearInterval(this.simWaveTimer);
      this.simWaveTimer = null;
    }
  }

  activateWisprFlowMode({ onVolume, onWisprReady }) {
    this.isListening = true;
    this.userStopped = false;
    this.startLiveWaveMeter(onVolume);
    if (onWisprReady) {
      onWisprReady('🎙️ Wispr Flow / Dictation Active — hold your Wispr Flow hotkey & speak; auto-runs when finished!');
    }
  }

  startListening({ lang = 'en-IN', onVolume, onWisprReady, onInterim, onResult, onError, onEnd }) {
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }

    this.stopListening();

    // If browser previously hit 'network' or lacks Web Speech API, jump straight to instant Wispr Flow mode
    let preferWispr = false;
    try { preferWispr = localStorage.getItem('fg_prefer_wispr') === '1'; } catch (_) {}

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || preferWispr) {
      this.activateWisprFlowMode({ onVolume, onWisprReady });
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
      let switchedToWispr = false;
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
          this.stopLiveWaveMeter();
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

        // Instant zero-stall pivot into Wispr Flow Dictation Mode!
        if (e.error === 'network' || e.error === 'service-not-allowed') {
          switchedToWispr = true;
          try { localStorage.setItem('fg_prefer_wispr', '1'); } catch (_) {}
          clearSilenceTimer();
          this.stopWavePulse();
          try { rec.abort(); } catch (_) {}
          this.activateWisprFlowMode({ onVolume, onWisprReady });
          return;
        }

        clearSilenceTimer();
        this.isListening = false;
        this.stopLiveWaveMeter();

        if (e.error === 'not-allowed') {
          onError('Mic permission blocked. Allow mic OR speak into the Wispr Flow Dictation box below!');
        } else if (e.error === 'no-speech') {
          switchedToWispr = true;
          this.activateWisprFlowMode({ onVolume, onWisprReady });
        } else {
          onError(`Mic status (${e.error}). Hold your Wispr Flow key in the dictation box below.`);
        }
      };

      rec.onend = () => {
        if (switchedToWispr) return;
        clearSilenceTimer();
        const combined = `${finalTranscript} ${latestInterim}`.replace(/\s+/g, ' ').trim();
        if (!submitted && combined.length > 0) {
          submitted = true;
          this.stopLiveWaveMeter();
          this.isListening = false;
          onResult(combined, bestConf);
          onEnd();
          return;
        }
        if (!submitted && !this.userStopped && Date.now() - startedAt < 1800) {
          switchedToWispr = true;
          try { localStorage.setItem('fg_prefer_wispr', '1'); } catch (_) {}
          this.activateWisprFlowMode({ onVolume, onWisprReady });
          return;
        }
        this.stopLiveWaveMeter();
        this.isListening = false;
        onEnd();
      };

      rec.start();
    } catch (_) {
      this.activateWisprFlowMode({ onVolume, onWisprReady });
    }
  }

  stopListening() {
    this.userStopped = true;
    this.isListening = false;
    this.stopLiveWaveMeter();
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.recognition) {
      try { this.recognition.stop(); } catch (_) {}
    }
  }
}
