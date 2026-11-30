import { FinGateVoiceEngine } from './risk-engine.js';
import { formatINR } from './asr-parser.js';
import { INSTRUMENTS } from './nse-tape.js';
import { VoiceIO } from './voice-io.js';

const engine = new FinGateVoiceEngine();
const voiceIO = new VoiceIO();

let langMode = 'hinglish'; // 'hinglish' | 'hindi' | 'english'
let simulateNoiseMode = false;

// Animated stock chart state
let animProgress = 1.0; // 0..1 reveal
let animRafId = null;
let pulsePhase = 0;
let liveTickerState = {
  NIFTY50: { price: INSTRUMENTS.NIFTY50.price, base: 24610, dir: 'down' },
  BANKNIFTY: { price: INSTRUMENTS.BANKNIFTY.price, base: 52470, dir: 'down' },
  NIFTYBEES: { price: INSTRUMENTS.NIFTYBEES.price, base: 264, dir: 'up' },
  HDFCBANK: { price: INSTRUMENTS.HDFCBANK.price, base: 1706, dir: 'up' },
};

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
  waveBars: Array.from(document.querySelectorAll('#waveform span')),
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
  replayChartBtn: document.getElementById('replayChartBtn'),
  tickerStrip: document.getElementById('tickerStrip'),
  statusBadge: document.getElementById('statusBadge'),
  capPill: document.getElementById('capPill'),
  clockPill: document.getElementById('clockPill'),
  vpinStatusText: document.getElementById('vpinStatusText'),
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
  autoRunToggle: document.getElementById('autoRunToggle'),
};

let autoRunDictation = true;
let wisprInputTimer = null;
let prevInputLen = 0;

function getSpokenText(verdict) {
  if (langMode === 'english') return verdict.spokenEn || verdict.spokenHi;
  return verdict.spokenHi || verdict.spokenEn;
}

function setWaveLevels(level0to1) {
  els.waveBars.forEach((bar, i) => {
    const spread = 0.55 + 0.45 * Math.sin(Date.now() * 0.015 + i * 0.9);
    const px = Math.round(5 + Math.min(1, level0to1) * 19 * spread);
    bar.style.blockSize = `${px}px`;
    bar.style.backgroundColor = level0to1 > 0.12 ? '#38bdf8' : '#334155';
  });
}

function resetWaveBars() {
  els.waveform.setAttribute('data-active', 'false');
  els.waveBars.forEach((bar) => {
    bar.style.blockSize = '';
    bar.style.backgroundColor = '';
  });
}

function animateWaveformBriefly(ms = 1400) {
  els.waveform.setAttribute('data-active', 'true');
  setTimeout(() => {
    if (!voiceIO.isListening) resetWaveBars();
  }, ms);
}

function triggerCrashAnimation() {
  if (animRafId) cancelAnimationFrame(animRafId);
  animProgress = 0.05;
  const start = performance.now();
  const duration = 1200;

  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    animProgress = 0.08 + 0.92 * (1 - Math.pow(1 - t, 2.2));
    drawChart(engine.dryRun);
    if (t < 1) {
      animRafId = requestAnimationFrame(step);
    } else {
      animProgress = 1.0;
      animRafId = null;
      drawChart(engine.dryRun);
    }
  };
  animRafId = requestAnimationFrame(step);
}

function handleCommand(text, opts = {}) {
  if (voiceIO.isListening) {
    voiceIO.stopListening();
  }
  els.micBtn.setAttribute('data-listening', 'false');
  resetWaveBars();

  const confidence = typeof opts.conf === 'number' ? opts.conf : 0.95;
  const noiseDb = simulateNoiseMode ? 78 : (opts.noiseDb || 36);
  const forceNoise = Boolean(simulateNoiseMode || opts.forceNoise);

  els.micStatus.style.color = '';
  els.micStatus.textContent = 'Hinglish, Devanagari Hindi & Indian English supported cleanly with zero keys.';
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

  if (verdict.cardType === 'RULE_DRY_RUN' || verdict.cardType === 'TRADE_BLOCKED') {
    triggerCrashAnimation();
  }

  const spoken = getSpokenText(verdict);
  animateWaveformBriefly(1800);
  voiceIO.speak(spoken, langMode, () => {
    els.waveform.setAttribute('data-active', 'true');
  }, () => {
    if (!voiceIO.isListening) resetWaveBars();
  });
}

function renderAll(verdict, state) {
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
    p.textContent = `ASR Intent: ${verdict.notes.join(' · ')}`;
    els.verdictExtra.appendChild(p);
  }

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
    pBtn.onclick = () => handleCommand('Haan confirm');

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
    pinInput.style.cssText = 'width:82px;padding:7px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:#090e18;color:#f8fafc;font-family:var(--mono);font-weight:700;';

    const unlockBtn = document.createElement('button');
    unlockBtn.type = 'button';
    unlockBtn.className = 'btn btn--primary';
    unlockBtn.textContent = 'Unlock Firewall (PIN)';
    unlockBtn.onclick = () => handleCommand(`Resume trading PIN ${pinInput.value.trim()}`);

    els.verdictActions.append(pinLabel, pinInput, unlockBtn);
  }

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

  els.chartSavedBadge.textContent = `+${formatINR(state.dryRun.capitalSaved)} ALPHA`;
  drawChart(state.dryRun);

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
  const w = Math.max(340, rect.width || 680);
  const h = 320;
  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const series = dryRun.series;
  const visibleFloat = Math.max(1, animProgress * (series.length - 1));
  const visibleCount = Math.min(series.length, Math.floor(visibleFloat) + 1);

  const allVals = series.flatMap((s) => [s.protectedEquity, s.unguardedEquity]);
  const minVal = Math.min(...allVals) - 900;
  const maxVal = Math.max(...allVals) + 900;
  const range = Math.max(1000, maxVal - minVal);

  const padL = 62;
  const padR = 54;
  const padT = 22;
  const padB = 30;
  const volH = 44; // bottom microstructure volume/toxicity strip
  const plotW = w - padL - padR;
  const plotH = h - padT - padB - volH * 0.45;

  const xOf = (i) => padL + (i / (series.length - 1)) * plotW;
  const yOf = (val) => padT + ((maxVal - val) / range) * plotH;

  // 1. Dark Institutional Quant Grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
  ctx.fillStyle = '#64748b';
  ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
  ctx.lineWidth = 1;
  for (let t = 0; t <= 4; t++) {
    const val = minVal + (t / 4) * range;
    const y = Math.round(yOf(val)) + 0.5;
    ctx.beginPath();
    ctx.setLineDash(t === 2 ? [] : [3, 4]);
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillText(`₹${(val / 100000).toFixed(2)}L`, 6, y + 3.5);
  }
  for (let i = 0; i < series.length; i += 2) {
    const x = Math.round(xOf(i)) + 0.5;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, h - padB);
    ctx.stroke();
  }

  // 2. Microstructure Toxicity / Volume Bars along bottom floor
  const baseBottom = h - padB;
  const barSlot = plotW / series.length;
  for (let i = 0; i < visibleCount; i++) {
    const s = series[i];
    const x = xOf(i);
    const vpin = s.vpin || 0.2;
    const bh = Math.max(6, vpin * 42);
    ctx.fillStyle = s.trap
      ? 'rgba(239, 68, 68, 0.45)'
      : vpin > 0.3
        ? 'rgba(245, 158, 11, 0.30)'
        : 'rgba(56, 189, 248, 0.22)';
    ctx.fillRect(x - barSlot * 0.28, baseBottom - bh, barSlot * 0.56, bh);
  }

  // 3. Large Glowing OHLC Price Candlesticks
  const candlePrices = series.flatMap((s) => [s.high || 24500, s.low || 23750]);
  const cMin = Math.min(...candlePrices) - 70;
  const cMax = Math.max(...candlePrices) + 70;
  const cyOf = (p) => padT + 12 + ((cMax - p) / Math.max(100, cMax - cMin)) * (plotH - 20);
  const candleW = Math.max(10, Math.min(20, (plotW / series.length) * 0.46));

  for (let i = 0; i < visibleCount; i++) {
    const b = series[i];
    if (!b.open || !b.close) continue;
    const x = xOf(i);
    const jitter = i === visibleCount - 1 && !engine.killSwitchActive
      ? Math.sin(pulsePhase * 1.4) * 14
      : 0;
    const closePx = b.close + jitter;
    const isUp = closePx >= b.open;

    ctx.strokeStyle = isUp ? 'rgba(16, 185, 129, 0.65)' : 'rgba(239, 68, 68, 0.70)';
    ctx.fillStyle = isUp ? 'rgba(16, 185, 129, 0.34)' : 'rgba(239, 68, 68, 0.38)';
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(x, cyOf(b.high));
    ctx.lineTo(x, cyOf(b.low));
    ctx.stroke();

    const topY = cyOf(Math.max(b.open, closePx));
    const botY = cyOf(Math.min(b.open, closePx));
    ctx.fillRect(x - candleW / 2, topY, candleW, Math.max(4, botY - topY));
    ctx.strokeRect(x - candleW / 2, topY, candleW, Math.max(4, botY - topY));
  }

  // 4. Shaded Alpha-Preserved Wash Between Protected vs Unguarded Equity
  const grad = ctx.createLinearGradient(0, padT, 0, baseBottom);
  grad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
  grad.addColorStop(1, 'rgba(16, 185, 129, 0.03)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < visibleCount; i++) {
    const p = series[i];
    if (i === 0) ctx.moveTo(xOf(i), yOf(p.protectedEquity));
    else ctx.lineTo(xOf(i), yOf(p.protectedEquity));
  }
  for (let i = visibleCount - 1; i >= 0; i--) {
    ctx.lineTo(xOf(i), yOf(series[i].unguardedEquity));
  }
  ctx.closePath();
  ctx.fill();

  // 5. Unguarded Trader Waterfall Curve (dashed crimson with soft glow)
  ctx.save();
  ctx.shadowColor = 'rgba(239, 68, 68, 0.5)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  for (let i = 0; i < visibleCount; i++) {
    if (i === 0) ctx.moveTo(xOf(i), yOf(series[i].unguardedEquity));
    else ctx.lineTo(xOf(i), yOf(series[i].unguardedEquity));
  }
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);

  // 6. FinGate Protected Curve (bright neon emerald with glow)
  ctx.save();
  ctx.shadowColor = 'rgba(16, 185, 129, 0.65)';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < visibleCount; i++) {
    if (i === 0) ctx.moveTo(xOf(i), yOf(series[i].protectedEquity));
    else ctx.lineTo(xOf(i), yOf(series[i].protectedEquity));
  }
  ctx.stroke();
  ctx.restore();

  // 7. Animated Expanding Radar Intercepts on Toxic Trap Spikes
  let trapNum = 0;
  for (let i = 0; i < visibleCount; i++) {
    const p = series[i];
    if (p.trap && p.blocked) {
      trapNum += 1;
      const sx = xOf(i);
      const sy = yOf(p.protectedEquity);
      const ringRadius = 7 + 8 * ((pulsePhase * 0.45 + i * 0.3) % 1);
      const alpha = 0.75 * (1 - ((pulsePhase * 0.45 + i * 0.3) % 1));

      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#070b13';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // 8. Live Head Beacon + Floating Institutional Price/Alpha Callouts
  const headIdx = visibleCount - 1;
  const headPt = series[headIdx];
  const hx = xOf(headIdx);
  const hy = yOf(headPt.protectedEquity);
  const uy = yOf(headPt.unguardedEquity);

  const pulseR = 6 + 6 * (0.5 + 0.5 * Math.sin(pulsePhase * 1.3));
  ctx.fillStyle = engine.killSwitchActive ? 'rgba(239, 68, 68, 0.25)' : 'rgba(16, 185, 129, 0.25)';
  ctx.beginPath();
  ctx.arc(hx, hy, pulseR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = engine.killSwitchActive ? '#ef4444' : '#10b981';
  ctx.beginPath();
  ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Live right-margin badges
  ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = '#10b981';
  ctx.fillText(`₹${(headPt.protectedEquity / 1000).toFixed(1)}k`, w - padR + 6, hy + 4);
  if (Math.abs(uy - hy) > 16) {
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`₹${(headPt.unguardedEquity / 1000).toFixed(1)}k`, w - padR + 6, uy + 4);
  }

  if (visibleCount >= 10) {
    const gapX = xOf(9);
    const gapY = (yOf(series[9].protectedEquity) + yOf(series[9].unguardedEquity)) / 2;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(gapX - 52, gapY - 12, 108, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34d399';
    ctx.fillText(`+${formatINR(dryRun.capitalSaved)}`, gapX - 42, gapY + 3);
  }

  // X timestamps
  ctx.fillStyle = '#64748b';
  ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
  [0, 3, 6, 9, series.length - 1].forEach((idx) => {
    ctx.fillText(series[idx].time, xOf(idx) - 14, h - 8);
  });
}

function tickLiveMarketStrip() {
  const chips = els.tickerStrip ? els.tickerStrip.querySelectorAll('.ticker-chip') : [];
  chips.forEach((chip) => {
    const sym = chip.dataset.sym;
    const item = liveTickerState[sym];
    if (!item) return;

    if (!engine.killSwitchActive) {
      const stepScale = sym === 'BANKNIFTY' ? 24 : sym === 'NIFTY50' ? 12 : sym === 'HDFCBANK' ? 3 : 0.6;
      const jitter = (Math.random() - 0.52) * stepScale;
      const prev = item.price;
      item.price = Math.max(10, Math.round(prev + jitter));
      item.dir = item.price >= prev ? 'up' : 'down';
    }

    const pct = (((item.price - item.base) / item.base) * 100).toFixed(1);
    const up = Number(pct) >= 0;
    const chgEl = chip.querySelector('.ticker-chg');
    const pxEl = chip.querySelector('.ticker-px');
    if (pxEl) pxEl.textContent = formatINR(item.price);
    if (chgEl) {
      chgEl.className = `ticker-chg ${up ? 'ticker-chg--up' : 'ticker-chg--down'}`;
      chgEl.textContent = `${up ? '▲ +' : '▼ '}${pct}%`;
    }
    chip.setAttribute('data-tick', engine.killSwitchActive ? '' : item.dir);
    setTimeout(() => chip.removeAttribute('data-tick'), 380);
  });

  if (els.clockPill) {
    const ist = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
    els.clockPill.textContent = `NSE IST ${ist}`;
  }
  if (els.vpinStatusText) {
    if (engine.killSwitchActive) {
      els.vpinStatusText.style.color = '#f87171';
      els.vpinStatusText.textContent = 'EXECUTION LOCKED // KILL SWITCH ARMED';
    } else {
      const simVpin = Math.round(20 + 6 * Math.sin(pulsePhase * 0.7));
      els.vpinStatusText.style.color = simVpin > 24 ? '#fbbf24' : '#34d399';
      els.vpinStatusText.textContent = `VPIN TOXICITY: ${simVpin}% LIVE STREAMING`;
    }
  }

  // Smooth continuous radar & live tick animation
  pulsePhase += 0.22;
  if (!animRafId) drawChart(engine.dryRun);
}

// Smooth 20fps ambient animation loop for radar rings & candlestick head breathing
setInterval(() => {
  pulsePhase += 0.14;
  if (!animRafId) drawChart(engine.dryRun);
}, 60);

// Mic Button Click Handler (Native Speech OR Instant Wispr Flow Dictation Mode)
els.micBtn.addEventListener('click', () => {
  if (voiceIO.isListening) {
    const val = els.voiceTextInput.value.trim();
    voiceIO.stopListening();
    els.micBtn.setAttribute('data-listening', 'false');
    resetWaveBars();
    if (val) {
      els.voiceTextInput.value = '';
      prevInputLen = 0;
      handleCommand(val, { conf: 0.96 });
    } else {
      els.micStatus.style.color = '';
      els.micStatus.textContent = 'Tap Mic for native voice OR dictate directly into the Wispr Flow box above.';
    }
    return;
  }

  let hadMicError = false;
  const speechLang = langMode === 'hindi' ? 'hi-IN' : 'en-IN';
  els.micBtn.setAttribute('data-listening', 'true');
  els.waveform.setAttribute('data-active', 'true');
  els.micStatus.style.color = '#38bdf8';
  els.micStatus.textContent = `Listening (${speechLang}) — or hold your Wispr Flow hotkey & speak!`;
  els.voiceTextInput.focus();

  voiceIO.startListening({
    lang: speechLang,
    onVolume: (lvl, db) => {
      setWaveLevels(lvl);
      if (!simulateNoiseMode) {
        els.asrMeta.textContent = `Mic Live (${speechLang}) · Ambient: ${db} dB`;
      }
    },
    onWisprReady: (msg) => {
      els.micStatus.style.color = '#38bdf8';
      els.micStatus.textContent = msg;
      els.voiceTextInput.focus();
    },
    onInterim: (txt) => {
      els.transcriptText.textContent = `"${txt}..."`;
    },
    onResult: (finalTxt, conf) => {
      els.micBtn.setAttribute('data-listening', 'false');
      resetWaveBars();
      handleCommand(finalTxt, { conf, noiseDb: simulateNoiseMode ? 78 : 38 });
    },
    onError: (msg) => {
      hadMicError = true;
      els.micBtn.setAttribute('data-listening', 'false');
      resetWaveBars();
      els.micStatus.textContent = msg;
      els.micStatus.style.color = '#f87171';
      els.voiceTextInput.focus();
    },
    onEnd: () => {
      els.micBtn.setAttribute('data-listening', 'false');
      resetWaveBars();
      if (!hadMicError) {
        els.micStatus.style.color = '';
        els.micStatus.textContent = 'Tap Mic or hold Wispr Flow inside the dictation box above.';
      }
    },
  });
});

// Wispr Flow / OS Dictation Auto-Submit Listener!
if (els.autoRunToggle) {
  els.autoRunToggle.addEventListener('click', () => {
    autoRunDictation = !autoRunDictation;
    els.autoRunToggle.setAttribute('aria-pressed', String(autoRunDictation));
    els.autoRunToggle.textContent = autoRunDictation ? '⚡ Auto-Run Dictation: ON' : '⚡ Auto-Run Dictation: OFF';
  });
}

els.voiceTextInput.addEventListener('input', () => {
  const val = els.voiceTextInput.value;
  const delta = val.length - prevInputLen;
  prevInputLen = val.length;
  els.transcriptText.textContent = val ? `"${val}..."` : '"Namaste — waiting for voice..."';

  if (wisprInputTimer) clearTimeout(wisprInputTimer);
  if (!autoRunDictation || val.trim().length < 4) return;

  // Wispr Flow typically pastes/injects >= 6 chars cleanly in a single burst!
  const delayMs = delta >= 6 ? 550 : 1450;
  wisprInputTimer = setTimeout(() => {
    const finalVal = els.voiceTextInput.value.trim();
    if (finalVal.length >= 4) {
      els.voiceTextInput.value = '';
      prevInputLen = 0;
      handleCommand(finalVal, { conf: 0.96 });
    }
  }, delayMs);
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
    els.spokenPreview.textContent = getSpokenText(engine.lastVerdict);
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

els.replayChartBtn.addEventListener('click', () => {
  triggerCrashAnimation();
});

els.textForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (wisprInputTimer) clearTimeout(wisprInputTimer);
  const val = els.voiceTextInput.value.trim();
  if (!val) return;
  els.voiceTextInput.value = '';
  prevInputLen = 0;
  handleCommand(val, { conf: 0.96 });
});

els.resetBtn.addEventListener('click', () => {
  engine.reset();
  simulateNoiseMode = false;
  els.noiseModeBtn.setAttribute('aria-pressed', 'false');
  els.noiseModeBtn.textContent = 'Noise: Calm';
  els.micStatus.style.color = '';
  els.micStatus.textContent = 'Hinglish, Devanagari Hindi & Indian English supported cleanly with zero keys.';
  els.transcriptText.textContent = '"Namaste — tap mic or click a Hinglish scenario below..."';
  els.asrMeta.textContent = 'Confidence: 96% · SNR: 36 dB';
  renderAll(engine.lastVerdict, engine.getSnapshot());
  triggerCrashAnimation();
});

window.addEventListener('resize', () => drawChart(engine.dryRun));

// Initial render + kick off smooth live stock animation & crash curve reveal
renderAll(engine.lastVerdict, engine.getSnapshot());
triggerCrashAnimation();
setInterval(tickLiveMarketStrip, 850);
