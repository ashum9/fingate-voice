import { FinGateVoiceEngine } from './risk-engine.js';
import { formatINR } from './asr-parser.js';
import { VoiceIO } from './voice-io.js';

const engine = new FinGateVoiceEngine();
const voiceIO = new VoiceIO();

let langMode = 'hinglish'; // 'hinglish' | 'hindi' | 'english'
let simulateNoiseMode = false;

const CLIPS = {
  rule: { text: 'Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko', conf: 0.96, noiseDb: 36 },
  confirm: { text: 'Haan, save karo', conf: 0.97, noiseDb: 34 },
  unsafe: { text: 'Kya abhi ₹50,000 ka Nifty call lena safe hai?', conf: 0.95, noiseDb: 38 },
  safe: { text: '₹10,000 ka Nifty ETF kharido', conf: 0.96, noiseDb: 35 },
  halt: { text: 'Abhi sab trading band karo', conf: 0.98, noiseDb: 36 },
  noise: { text: 'Mumble... fifty... train horn...', conf: 0.34, noiseDb: 78, forceNoise: true },
  ambig: { text: 'Fifty hazaar... fifteen hazaar nifty call buy karo', conf: 0.64, noiseDb: 48, forceAmbiguity: true },
  hindi: { text: 'मेरा डेली नुकसान 5000 रखो और 15000 से बड़ा ट्रेड रोको', conf: 0.95, noiseDb: 37 },
};

const els = {
  micBtn: document.getElementById('micBtn'),
  micStatus: document.getElementById('micStatus'),
  waveform: document.getElementById('waveform'),
  transcriptText: document.getElementById('transcriptText'),
  asrMeta: document.getElementById('asrMeta'),
  verdictCard: document.getElementById('verdictCard'),
  verdictBadge: document.getElementById('verdictBadge'),
  latencyBadge: document.getElementById('latencyBadge'),
  verdictHeadline: document.getElementById('verdictHeadline'),
  verdictSubline: document.getElementById('verdictSubline'),
  spokenPreview: document.getElementById('spokenPreview'),
  verdictExtra: document.getElementById('verdictExtra'),
  verdictActions: document.getElementById('verdictActions'),
  replayVoiceBtn: document.getElementById('replayVoiceBtn'),
  statusBadge: document.getElementById('statusBadge'),
  capPill: document.getElementById('capPill'),
  kpiEquity: document.getElementById('kpiEquity'),
  kpiSaved: document.getElementById('kpiSaved'),
  kpiCash: document.getElementById('kpiCash'),
  kpiFees: document.getElementById('kpiFees'),
  chartSavedBadge: document.getElementById('chartSavedBadge'),
  crashChart: document.getElementById('crashChart'),
  auditBody: document.getElementById('auditBody'),
  holdingsSummary: document.getElementById('holdingsSummary'),
  step1Pill: document.getElementById('step1Pill'),
  step2Pill: document.getElementById('step2Pill'),
  step3Pill: document.getElementById('step3Pill'),
  ttsToggleBtn: document.getElementById('ttsToggleBtn'),
  noiseModeBtn: document.getElementById('noiseModeBtn'),
  resetBtn: document.getElementById('resetBtn'),
  textForm: document.getElementById('textForm'),
  voiceTextInput: document.getElementById('voiceTextInput'),
};

function getSpokenText(verdict) {
  if (langMode === 'english') return verdict.spokenEn || verdict.spokenHi;
  return verdict.spokenHi || verdict.spokenEn;
}

function animateWaveformBriefly(ms = 1400) {
  els.waveform.setAttribute('data-active', 'true');
  setTimeout(() => {
    if (!voiceIO.isListening) {
      els.waveform.setAttribute('data-active', 'false');
    }
  }, ms);
}

function handleCommand(text, opts = {}) {
  const confidence = typeof opts.conf === 'number' ? opts.conf : 0.95;
  const noiseDb = simulateNoiseMode ? 78 : (opts.noiseDb || 36);
  const forceNoise = Boolean(simulateNoiseMode || opts.forceNoise);

  els.transcriptText.textContent = `"${text}"`;
  els.asrMeta.textContent = `Confidence: ${Math.round(confidence * 100)}% · Ambient: ${noiseDb} dB`;

  const { verdict, state } = engine.processVoice(text, {
    confidence,
    noiseDb,
    forceNoise,
    forceAmbiguity: Boolean(opts.forceAmbiguity),
  });

  if (verdict.tone === 'danger') voiceIO.playTone('danger');
  else if (verdict.tone === 'warn') voiceIO.playTone('warn');
  else voiceIO.playTone('ok');

  renderAll(verdict, state);

  const spoken = getSpokenText(verdict);
  animateWaveformBriefly(1800);
  voiceIO.speak(spoken, langMode, () => {
    els.waveform.setAttribute('data-active', 'true');
  }, () => {
    if (!voiceIO.isListening) els.waveform.setAttribute('data-active', 'false');
  });
}

function renderAll(verdict, state) {
  // Header badges
  if (state.killSwitchActive) {
    els.statusBadge.className = 'badge badge--halted';
    els.statusBadge.textContent = '● Trading Halted (Lock)';
  } else {
    els.statusBadge.className = 'badge badge--active';
    els.statusBadge.textContent = '● Firewall Active';
  }

  if (state.maxOrderNotionalInr) {
    els.capPill.className = 'badge badge--blue';
    els.capPill.textContent = `Cap: ${formatINR(state.maxOrderNotionalInr)} | Loss: ${formatINR(state.dailyLossLimitInr)}`;
  } else {
    els.capPill.className = 'badge';
    els.capPill.textContent = 'Cap: Default ₹15k';
  }

  // Verdict card & status badge tone
  const tone = verdict.tone || 'neutral';
  els.verdictCard.setAttribute('data-tone', tone);
  els.verdictBadge.className =
    tone === 'danger'
      ? 'badge badge--halted'
      : tone === 'safe'
        ? 'badge badge--active'
        : tone === 'warn'
          ? 'badge badge--warn'
          : 'badge badge--blue';
  els.verdictBadge.textContent = verdict.cardType.replace(/_/g, ' ');
  els.latencyBadge.textContent = `Firewall: ${verdict.latencyUs || 12} µs`;
  els.verdictHeadline.textContent = verdict.headline;
  els.verdictSubline.textContent = verdict.subline;
  els.spokenPreview.textContent = getSpokenText(verdict);

  // Verdict extra panel (tax breakdown / normalization trace)
  els.verdictExtra.innerHTML = '';
  if (verdict.charges) {
    const c = verdict.charges;
    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-wrap';
    tableWrap.innerHTML = `
      <table>
        <caption>Indian statutory fee &amp; tax breakdown</caption>
        <thead>
          <tr>
            <th scope="col">Brokerage</th>
            <th scope="col">SEBI STT</th>
            <th scope="col">Stamp</th>
            <th scope="col">Exch+SEBI</th>
            <th scope="col">18% GST</th>
            <th scope="col">Total Charges</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${formatINR(c.brokerage)}</td>
            <td>${formatINR(c.stt)}</td>
            <td>${formatINR(c.stampDuty)}</td>
            <td>${formatINR(c.exchangeTxn + c.sebiFee)}</td>
            <td>${formatINR(c.gst)}</td>
            <td><strong>${formatINR(c.totalFees)}</strong></td>
          </tr>
        </tbody>
      </table>
      <p class="card-desc" style="margin-top:6px;"><strong>Tax Note:</strong> ${c.taxNote}</p>
    `;
    els.verdictExtra.appendChild(tableWrap);
  } else if (verdict.notes && verdict.notes.length > 0) {
    const p = document.createElement('p');
    p.className = 'card-desc';
    p.textContent = `Parser Trace: ${verdict.notes.join(' · ')}`;
    els.verdictExtra.appendChild(p);
  }

  // Verdict contextual action buttons (mirrors voice confirmation)
  els.verdictActions.innerHTML = '';
  if (state.pendingAction?.type === 'CONFIRM_RULE') {
    const yesBtn = document.createElement('button');
    yesBtn.type = 'button';
    yesBtn.className = 'btn btn--safe';
    yesBtn.textContent = '✓ Haan, Save Guardrail';
    yesBtn.onclick = () => handleCommand('Haan save karo');

    const noBtn = document.createElement('button');
    noBtn.type = 'button';
    noBtn.className = 'btn';
    noBtn.textContent = 'Cancel';
    noBtn.onclick = () => handleCommand('Nahi cancel karo');

    els.verdictActions.append(yesBtn, noBtn);
  } else if (state.pendingAction?.type === 'CONFIRM_ORDER') {
    const yesBtn = document.createElement('button');
    yesBtn.type = 'button';
    yesBtn.className = 'btn btn--safe';
    yesBtn.textContent = '✓ Haan, Confirm Paper Fill';
    yesBtn.onclick = () => handleCommand('Haan confirm');

    const noBtn = document.createElement('button');
    noBtn.type = 'button';
    noBtn.className = 'btn';
    noBtn.textContent = 'Cancel Order';
    noBtn.onclick = () => handleCommand('Nahi cancel karo');

    els.verdictActions.append(yesBtn, noBtn);
  } else if (state.pendingAction?.type === 'DISAMBIGUATE_TRADE') {
    const pBtn = document.createElement('button');
    pBtn.type = 'button';
    pBtn.className = 'btn btn--primary';
    pBtn.textContent = `Haan, ${formatINR(verdict.suspectedAmount)}`;
    pBtn.onclick = () => handleCommand(`Haan confirm`);

    const aBtn = document.createElement('button');
    aBtn.type = 'button';
    aBtn.className = 'btn';
    aBtn.textContent = `Nahi, ${formatINR(verdict.alternativeAmount)}`;
    aBtn.onclick = () => {
      engine.pendingAction = null;
      handleCommand(`₹${verdict.alternativeAmount} ${verdict.symbol} kharido`);
    };

    const cBtn = document.createElement('button');
    cBtn.type = 'button';
    cBtn.className = 'btn';
    cBtn.textContent = 'Cancel';
    cBtn.onclick = () => handleCommand('Nahi cancel karo');

    els.verdictActions.append(pBtn, aBtn, cBtn);
  } else if (state.killSwitchActive) {
    const pinLabel = document.createElement('label');
    pinLabel.htmlFor = 'unlockPinInput';
    pinLabel.className = 'card-desc';
    pinLabel.textContent = 'Recovery PIN (108):';

    const pinInput = document.createElement('input');
    pinInput.id = 'unlockPinInput';
    pinInput.type = 'password';
    pinInput.value = '108';
    pinInput.maxLength = 4;
    pinInput.style.cssText = 'width:76px;padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;font-weight:700;';

    const unlockBtn = document.createElement('button');
    unlockBtn.type = 'button';
    unlockBtn.className = 'btn btn--primary';
    unlockBtn.textContent = 'Unlock Firewall (PIN)';
    unlockBtn.onclick = () => handleCommand(`Resume trading PIN ${pinInput.value.trim()}`);

    els.verdictActions.append(pinLabel, pinInput, unlockBtn);
  }

  // Right column KPIs & Step tracker
  els.step1Pill.setAttribute('data-done', String(state.stepsDone.ruleSet));
  els.step1Pill.textContent = `${state.stepsDone.ruleSet ? '✓' : '○'} 1. Spoken Rule`;
  els.step2Pill.setAttribute('data-done', String(state.stepsDone.tradeScreened));
  els.step2Pill.textContent = `${state.stepsDone.tradeScreened ? '✓' : '○'} 2. Trade Shield`;
  els.step3Pill.setAttribute('data-done', String(state.stepsDone.haltTested));
  els.step3Pill.textContent = `${state.stepsDone.haltTested ? '✓' : '○'} 3. Voice Halt`;

  els.kpiEquity.textContent = formatINR(state.equityInr);
  els.kpiSaved.textContent = formatINR(state.capitalSavedInr);
  els.kpiCash.textContent = formatINR(state.cashInr);
  els.kpiFees.textContent = formatINR(state.feesPaidInr);

  if (state.positions.length > 0) {
    els.holdingsSummary.textContent = state.positions
      .map((p) => `${p.symbol}: ${p.qty} units (${formatINR(p.value)})`)
      .join(' · ');
  } else {
    els.holdingsSummary.textContent = 'No open paper holdings yet — try Safe Order #3';
  }

  // Chart
  els.chartSavedBadge.textContent = `+${formatINR(state.dryRun.capitalSaved)} Preserved`;
  drawChart(state.dryRun);

  // Audit Log Table
  if (state.auditLog.length > 0) {
    els.auditBody.innerHTML = '';
    for (const row of state.auditLog) {
      const tr = document.createElement('tr');
      const toneClass =
        row.status === 'BLOCKED' || row.status === 'HALTED' || row.status === 'HALT_BLOCKED' || row.status === 'CANCELLED'
          ? 'tag--block'
          : row.status === 'APPROVED' || row.status === 'ACTIVE'
            ? 'tag--pass'
            : row.status === 'PAUSED'
              ? 'tag--warn'
              : 'tag--info';

      const tdTime = document.createElement('td');
      tdTime.textContent = row.time;
      const tdUtt = document.createElement('td');
      tdUtt.textContent = row.utterance;
      const tdTag = document.createElement('td');
      const span = document.createElement('span');
      span.className = `tag ${toneClass}`;
      span.textContent = row.status;
      tdTag.appendChild(span);

      tr.append(tdTime, tdUtt, tdTag);
      els.auditBody.appendChild(tr);
    }
  }
}

function drawChart(dryRun) {
  const canvas = els.crashChart;
  if (!canvas || !dryRun || !dryRun.series || dryRun.series.length === 0) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(320, rect.width || 480);
  const h = 185;
  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const series = dryRun.series;
  const allVals = series.flatMap((s) => [s.protectedEquity, s.unguardedEquity]);
  const minVal = Math.min(...allVals) - 800;
  const maxVal = Math.max(...allVals) + 600;
  const range = Math.max(1000, maxVal - minVal);

  const padL = 56;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xOf = (i) => padL + (i / (series.length - 1)) * plotW;
  const yOf = (val) => padT + ((maxVal - val) / range) * plotH;

  // Grid & Y labels
  ctx.strokeStyle = '#e2e8f0';
  ctx.fillStyle = '#64748b';
  ctx.font = '11px system-ui, sans-serif';
  ctx.lineWidth = 1;
  for (let t = 0; t <= 2; t++) {
    const val = minVal + (t / 2) * range;
    const y = yOf(val);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(`₹${(val / 100000).toFixed(2)}L`, 4, y + 4);
  }

  // Protected curve vs unguarded fill
  ctx.fillStyle = 'rgba(5, 150, 105, 0.09)';
  ctx.beginPath();
  series.forEach((p, i) => {
    const x = xOf(i);
    const y = yOf(p.protectedEquity);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  for (let i = series.length - 1; i >= 0; i--) {
    ctx.lineTo(xOf(i), yOf(series[i].unguardedEquity));
  }
  ctx.closePath();
  ctx.fill();

  // Unguarded line (dashed red)
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  series.forEach((p, i) => {
    if (i === 0) ctx.moveTo(xOf(i), yOf(p.unguardedEquity));
    else ctx.lineTo(xOf(i), yOf(p.unguardedEquity));
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Protected line (solid emerald)
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  series.forEach((p, i) => {
    if (i === 0) ctx.moveTo(xOf(i), yOf(p.protectedEquity));
    else ctx.lineTo(xOf(i), yOf(p.protectedEquity));
  });
  ctx.stroke();

  // Trap markers & X ticks
  series.forEach((p, i) => {
    if (p.trap && p.blocked) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(xOf(i), yOf(p.protectedEquity), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (i === 0 || i === 6 || i === series.length - 1) {
      ctx.fillStyle = '#64748b';
      ctx.fillText(p.time, xOf(i) - 14, h - 6);
    }
  });
}

// Event Listeners
els.micBtn.addEventListener('click', () => {
  if (voiceIO.isListening) {
    voiceIO.stopListening();
    return;
  }

  const speechLang = langMode === 'english' ? 'en-IN' : 'hi-IN';
  els.micBtn.setAttribute('data-listening', 'true');
  els.waveform.setAttribute('data-active', 'true');
  els.micStatus.textContent = `Listening (${speechLang})... speak now`;

  voiceIO.startListening({
    lang: speechLang,
    onInterim: (txt) => {
      els.transcriptText.textContent = `"${txt}..."`;
    },
    onResult: (finalTxt, conf) => {
      handleCommand(finalTxt, { conf, noiseDb: simulateNoiseMode ? 78 : 38 });
    },
    onError: (msg) => {
      els.micStatus.textContent = msg;
    },
    onEnd: () => {
      els.micBtn.setAttribute('data-listening', 'false');
      els.waveform.setAttribute('data-active', 'false');
      if (!els.micStatus.textContent.includes('denied') && !els.micStatus.textContent.includes('not supported')) {
        els.micStatus.textContent = 'Tap the mic and speak again, or click any Voice Scenario below';
      }
    },
  });
});

document.querySelectorAll('[data-clip]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const clip = CLIPS[btn.dataset.clip];
    if (clip) handleCommand(clip.text, clip);
  });
});

document.querySelectorAll('[data-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    langMode = btn.dataset.lang;
    document.querySelectorAll('[data-lang]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });
    const spoken = getSpokenText(engine.lastVerdict);
    els.spokenPreview.textContent = spoken;
  });
});

els.ttsToggleBtn.addEventListener('click', () => {
  voiceIO.ttsMuted = !voiceIO.ttsMuted;
  els.ttsToggleBtn.setAttribute('aria-pressed', String(!voiceIO.ttsMuted));
  els.ttsToggleBtn.textContent = voiceIO.ttsMuted ? '🔇 Audio Muted' : '🔊 Audio On';
});

els.noiseModeBtn.addEventListener('click', () => {
  simulateNoiseMode = !simulateNoiseMode;
  els.noiseModeBtn.setAttribute('aria-pressed', String(simulateNoiseMode));
  els.noiseModeBtn.textContent = simulateNoiseMode ? 'Noise: Loud 78dB' : 'Noise: Calm';
});

els.replayVoiceBtn.addEventListener('click', () => {
  voiceIO.speak(getSpokenText(engine.lastVerdict), langMode);
});

els.textForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = els.voiceTextInput.value.trim();
  if (!val) return;
  els.voiceTextInput.value = '';
  handleCommand(val, { conf: 0.96 });
});

els.resetBtn.addEventListener('click', () => {
  engine.reset();
  simulateNoiseMode = false;
  els.noiseModeBtn.setAttribute('aria-pressed', 'false');
  els.noiseModeBtn.textContent = 'Noise: Calm';
  els.transcriptText.textContent = '"Namaste — waiting for your voice command..."';
  els.asrMeta.textContent = 'Confidence: 96% · SNR: 36 dB';
  renderAll(engine.lastVerdict, engine.getSnapshot());
});

window.addEventListener('resize', () => drawChart(engine.dryRun));

// Initial render
renderAll(engine.lastVerdict, engine.getSnapshot());
