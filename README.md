# FinGate Voice — Vernacular Voice-First Pre-Trade Safety Shield for India

[![Live Demo](https://img.shields.io/badge/Live%20Demo-fingate--voice.vercel.app-blue?style=for-the-badge&logo=vercel)](https://fingate-voice.vercel.app)
[![Zero Keys](https://img.shields.io/badge/Secret%20Keys%20Required-0-success?style=for-the-badge)]()
[![Tests](https://img.shields.io/badge/Tests-11%2F11%20Passing-brightgreen?style=for-the-badge)]()

**Theme:** Livelihoods and small business  
**Paper Trading Sandbox Only (`₹5,00,000` virtual capital · zero real money · zero API keys required)**

> **Live Web App:** [https://fingate-voice.vercel.app](https://fingate-voice.vercel.app) *(Best experienced on Chrome/Edge/Safari for live Web Speech mic + spoken `hi-IN` / `en-IN` audio replies; includes built-in 1-click Hinglish & Hindi voice scenarios for instant testing anywhere.)*

---

## 1. The Problem & Why Voice Comes First

Millions of Tier-2 and Tier-3 retail traders, kirana shopkeepers, and salaried commuters across India lose hard-earned savings within seconds during NSE weekly expiry swings and viral Telegram/WhatsApp stock tips. Existing trading apps present dense, English-only option chains, hide risk controls in submenus, and surprise users with SEBI Securities Transaction Tax (STT) and 20% STCG taxes only after money vanishes.

In a fast 30-second market drop—or behind a busy shop counter or train commute—typing multi-condition Boolean limits on a phone keyboard is impractical. Speaking one natural Hinglish or Hindi sentence is the fastest, hands-free primary way to lock loss limits, check risky tips aloud, and pull an instant emergency halt.

---

## 2. Core End-to-End Voice Flow

```mermaid
flowchart LR
    Mic["Speak Hinglish / Hindi / English<br/>(Mic, Devanagari, or Demo Clips)"] --> Gate["Fail-Closed Acoustic & ASR Guard<br/>(78dB Noise Gate + &lt;80% Disambiguation)"]
    Gate -->|Clear| Intent["Zero-Key Hinglish &amp; Hindi Parser<br/>(hazaar, lakh, Devanagari digits, accents)"]
    Intent -->|Rule| DryRun["12-Bar NSE Crash Dry-Run<br/>('Stops 3 traps · Save Rs 12,348')"]
    Intent -->|Screen Trade| Shield["Limit + VPIN Toxicity + India Tax Math<br/>(Brokerage, STT, Stamp, 18% GST, STCG)"]
    Intent -->|Emergency| Halt["Instant Spoken Kill Switch<br/>(Locks trades until PIN 108 unlock)"]
    DryRun --> TTS["Audio Verdict + Action Card<br/>(hi-IN / en-IN SpeechSynthesis)"]
    Shield --> TTS
    Halt --> TTS
```

1. **Speak Safety Limits (`Set Rule + 12-Bar Crash Test`):**  
   Speak *"Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko"* (or Devanagari `"मेरा डेली नुकसान 5000 रखो..."`). FinGate extracts the limits, simulates them across 12 historical NSE expiry bars (`+₹12,348` saved vs. unguarded trading), speaks back the summary, and waits for `"Haan, save karo"`.
2. **Pre-Trade Screening (`Blocked Unsafe vs. Safe + Tax Math`):**  
   Ask *"Kya abhi ₹50,000 ka Nifty call lena safe hai?"*. FinGate detects the limit breach + high expiry VPIN toxicity, plays a chime, blocks it immediately, and warns you aloud in Hinglish. For a safe trade (*"₹10,000 ka Nifty ETF kharido"*), it computes exact SEBI charges (Brokerage ₹0, STT, Stamp Duty, 18% GST + 20% STCG reminder) and settles paper equity only after explicit `"Haan confirm"`.
3. **Spoken Emergency Brake (`Emergency Halt + PIN 108`):**  
   Say *"Abhi sab trading band karo"* to freeze all trading instantaneously until unlocked with Recovery PIN `108`.
4. **Built-In Indian Audio Failure Safeguards:**  
   - **Loud Shop/Train Noise (`>72 dB`):** Rejects cleanly without executing anything (*"Shoor zyada hai, kripya phone ke paas bolkar dubara batayein"*).
   - **Accents & Mixed Language:** Normalizes phonetic variants (`nif-tee`, `beng nifty`, `lac`, `hazaar`, `nuksaan`) and Devanagari digits (`५००००`).
   - **Low-Confidence Ambiguity (`<80%` / `15k vs 50k`):** Reads back both words and Indian digits (*"Aapne pachas hazaar — ₹50,000 — bola hai?"*) and auto-cancels after 2 uncertain retries.

---

## 3. Zero-Key Local Start (No API Keys Required)

Requires only [Node.js](https://nodejs.org/) (v18+). Zero `npm install`, zero `.env`, zero secret keys.

```bash
git clone https://github.com/ashum9/fingate-voice.git
cd fingate-voice
node server.js
```

Open **`http://localhost:3000`** in Chrome, Edge, or Safari.

### Run Automated Test Suite
```bash
npm test
# Runs 11 deterministic checks covering Hinglish/Hindi parsing, rule dry-run,
# unsafe order block, Indian statutory fee math, PIN 108 halt/unlock, noise guard & ambiguity cancellation.
```

---

## 4. Repository Structure

```
fingate-voice/
├── public/
│   ├── index.html          # Semantic, accessible mobile-first voice dashboard
│   ├── styles.css          # Responsive institutional light UI
│   └── js/
│       ├── app.js          # UI controller, 12-bar NSE crash canvas chart, audio state machine
│       ├── asr-parser.js   # Hinglish / Devanagari Hindi / Indian accent & currency parser
│       ├── nse-tape.js     # Curated 12-bar historical NSE expiry crash tape & instruments
│       ├── risk-engine.js  # Pre-trade firewall, statutory charge calculator, fail-closed engine
│       └── voice-io.js     # Browser Web Speech API (hi-IN/en-IN), TTS & Web Audio tones
├── scripts/
│   └── generate_pitch_deck.py
├── tests/
│   └── run_tests.js        # 11 automated unit & integration tests
├── FinGate_Voice_Pitch_Deck.pdf
├── server.js               # Zero-dependency Node HTTP server
├── package.json
└── vercel.json
```

---

## 5. License

Dual-licensed under Apache License, Version 2.0 or MIT License, at your option.
