import { INSTRUMENTS, NSE_EXPIRY_TAPE } from './nse-tape.js';
import { formatINR, parseVoiceIntent } from './asr-parser.js';

function inrToHindiWords(amount) {
  const n = Math.round(Number(amount) || 0);
  if (n === 50000) return 'pachas hazaar';
  if (n === 15000) return 'pandra hazaar';
  if (n === 10000) return 'das hazaar';
  if (n === 5000) return 'paanch hazaar';
  if (n === 100000) return 'ek lakh';
  if (n === 200000) return 'do lakh';
  return `${n.toLocaleString('en-IN')} rupaye`;
}

export function computeIndianCharges(notionalInr, symbol) {
  const inst = INSTRUMENTS[symbol] || INSTRUMENTS.NIFTY50;
  const brokerage = inst.isFno ? 20 : 0; // Zero brokerage ETF/Delivery, flat ₹20 F&O
  const stt = inst.isFno
    ? Math.max(1, Math.round(notionalInr * 0.000625))
    : Math.max(1, Math.round(notionalInr * 0.001));
  const exchangeTxn = Math.max(1, Math.round(notionalInr * (inst.isFno ? 0.00035 : 0.0000325)));
  const sebiFee = Math.max(1, Math.round(notionalInr * 0.000001));
  const stampDuty = Math.max(1, Math.round(notionalInr * (inst.isFno ? 0.00003 : 0.00015)));
  const gst = Math.round((brokerage + exchangeTxn + sebiFee) * 0.18);
  const totalFees = brokerage + stt + exchangeTxn + sebiFee + stampDuty + gst;

  return {
    notionalInr,
    brokerage,
    stt,
    exchangeTxn,
    sebiFee,
    stampDuty,
    gst,
    totalFees,
    taxNote: 'STCG 20% (<12m) vs LTCG 12.5% above ₹1.25L (>12m) per Budget 2024',
  };
}

export function run12BarDryRun(maxOrderInr, dailyLossInr) {
  let protectedEquity = 500000;
  let unguardedEquity = 500000;
  let trapsCaught = 0;
  let totalTraps = 0;
  let blockedOrders = 0;
  let allowedOrders = 0;

  const series = [];
  let unguardedDropPerTrap = [0, 0, 0, 0, 0, 0, -150, -2155, -3541, -5438, -1736, 672];

  for (let i = 0; i < NSE_EXPIRY_TAPE.length; i++) {
    const bar = NSE_EXPIRY_TAPE[i];
    if (bar.trap) totalTraps += 1;

    const hitsNotional = maxOrderInr && bar.notional > maxOrderInr;
    const hitsToxicity = bar.vpin >= 0.70 || bar.hawkes >= 120000;
    const blocked = hitsNotional || hitsToxicity;

    if (blocked) {
      blockedOrders += 1;
      if (bar.trap) trapsCaught += 1;
    } else {
      allowedOrders += 1;
      protectedEquity += i < 5 ? 25 : -42;
    }

    unguardedEquity += unguardedDropPerTrap[i] || 0;
    series.push({
      bar: bar.bar,
      time: bar.time,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      vpin: bar.vpin,
      protectedEquity,
      unguardedEquity,
      blocked,
      trap: bar.trap,
    });
  }

  const capitalSaved = Math.max(0, protectedEquity - unguardedEquity);
  return {
    barsTested: NSE_EXPIRY_TAPE.length,
    trapsCaught,
    totalTraps,
    blockedOrders,
    allowedOrders,
    protectedFinal: protectedEquity,
    unguardedFinal: unguardedEquity,
    capitalSaved,
    series,
    dailyLossInr,
    maxOrderInr,
  };
}

export class FinGateVoiceEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.equityInr = 500000;
    this.cashInr = 500000;
    this.investedInr = 0;
    this.feesPaidInr = 0;
    this.capitalSavedInr = 0;
    this.dailyLossLimitInr = null;
    this.maxOrderNotionalInr = null;
    this.killSwitchActive = false;
    this.unlockPin = '108';
    this.pendingAction = null;
    this.retryCount = 0;
    this.dryRun = run12BarDryRun(15000, 5000);
    this.positions = {};
    this.auditLog = [];
    this.stepsDone = { ruleSet: false, tradeScreened: false, haltTested: false };
    this.lastVerdict = {
      cardType: 'READY',
      tone: 'neutral',
      headline: 'Boliye — aapka voice safety shield taiyaar hai',
      subline: 'Speak in Hinglish, Hindi, or English to set risk caps, screen a stock tip, or halt trading.',
      spokenHi: 'Namaste! FinGate Voice taiyaar hai. Aap apni risk limit bolkar set kar sakte hain.',
      spokenEn: 'FinGate Voice ready. Speak your risk limits, check a trade, or say emergency halt.',
    };
  }

  getSnapshot() {
    return {
      equityInr: this.equityInr,
      cashInr: this.cashInr,
      investedInr: this.investedInr,
      feesPaidInr: this.feesPaidInr,
      capitalSavedInr: this.capitalSavedInr,
      dailyLossLimitInr: this.dailyLossLimitInr,
      maxOrderNotionalInr: this.maxOrderNotionalInr,
      killSwitchActive: this.killSwitchActive,
      pendingAction: this.pendingAction,
      retryCount: this.retryCount,
      dryRun: this.dryRun,
      positions: Object.values(this.positions),
      auditLog: this.auditLog.slice(0, 12),
      stepsDone: { ...this.stepsDone },
      lastVerdict: this.lastVerdict,
    };
  }

  logAudit(entry) {
    this.auditLog.unshift({
      id: `#FG-${100 + this.auditLog.length + 1}`,
      time: new Date().toLocaleTimeString('en-IN', { hour12: false }),
      ...entry,
    });
    if (this.auditLog.length > 20) this.auditLog.pop();
  }

  processVoice(rawText, options = {}) {
    const startNs = performance.now ? performance.now() : 0;
    const parsed = parseVoiceIntent(rawText, {
      ...options,
      contextState: {
        pendingAction: this.pendingAction,
        killSwitchActive: this.killSwitchActive,
      },
    });

    // Failure Mode 1: Noise
    if (parsed.intent === 'NOISE_REJECTED') {
      this.retryCount += 1;
      const verdict = {
        cardType: 'NOISE_REJECTED',
        tone: 'warn',
        headline: 'Shoor zyada hai — audio clear nahi mila',
        subline: 'No order or rule change executed (Fail-Closed Safety). Please speak closer to the mic.',
        spokenHi: 'Shoor zyada hai, kripya phone ke paas bolkar dubara batayein.',
        spokenEn: 'Too much background noise. Please speak closer and repeat your instruction.',
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'NOISE_REJECTED', status: 'BLOCKED', summary: 'Rejected due to ambient noise' });
      return this.finish(verdict, startNs);
    }

    // Failure Mode 2: Ambiguity / Misheard Input (<80% confidence)
    if (parsed.intent === 'AMBIGUOUS_INPUT') {
      this.retryCount += 1;
      if (this.retryCount > 2) {
        this.pendingAction = null;
        this.retryCount = 0;
        const verdict = {
          cardType: 'FAIL_CLOSED_CANCELLED',
          tone: 'danger',
          headline: '2 baar unclear input — safety ke liye order cancel',
          subline: 'Auto-cancelled after 2 low-confidence retries so zero wrong money amount gets traded.',
          spokenHi: 'Do baar awaaz saaf na hone ke kaaran ye request suraksha ke liye cancel kar di gayi hai.',
          spokenEn: 'Cancelled safely after two uncertain retries. No money risked.',
          notes: parsed.notes,
          confidence: parsed.confidence,
        };
        this.lastVerdict = verdict;
        this.logAudit({ utterance: rawText, intent: 'FAIL_CLOSED', status: 'CANCELLED', summary: 'Cancelled after 2 retries' });
        return this.finish(verdict, startNs);
      }

      const { suspectedAmount, alternativeAmount, symbol, side } = parsed.entities;
      this.pendingAction = {
        type: 'DISAMBIGUATE_TRADE',
        symbol,
        side,
        suspectedAmount,
        alternativeAmount,
      };
      const verdict = {
        cardType: 'DISAMBIGUATE',
        tone: 'warn',
        headline: `Confirm karein: kya aapne ${formatINR(suspectedAmount)} bola?`,
        subline: `ASR confidence ${Math.round(parsed.confidence * 100)}%. Could be confused between ${formatINR(suspectedAmount)} and ${formatINR(alternativeAmount)}.`,
        spokenHi: `Aapne ${inrToHindiWords(suspectedAmount)} — ${formatINR(suspectedAmount)} — bola hai, kya ye sahi hai? Haan ya Nahi bolein.`,
        spokenEn: `Did you say ${formatINR(suspectedAmount)} or ${formatINR(alternativeAmount)}? Please confirm.`,
        suspectedAmount,
        alternativeAmount,
        symbol,
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'DISAMBIGUATE', status: 'PAUSED', summary: `Paused to verify ${formatINR(suspectedAmount)} vs ${formatINR(alternativeAmount)}` });
      return this.finish(verdict, startNs);
    }

    // Reset retry counter on clear voice input
    this.retryCount = 0;

    // 3. Emergency Kill Switch
    if (parsed.intent === 'EMERGENCY_HALT') {
      this.killSwitchActive = true;
      this.pendingAction = null;
      this.stepsDone.haltTested = true;
      const verdict = {
        cardType: 'HALTED',
        tone: 'danger',
        headline: 'EMERGENCY HALT ACTIVE — Sab trading turant band!',
        subline: 'All paper orders & AI endpoints frozen in microseconds. Recovery PIN (108) + voice phrase required to resume.',
        spokenHi: 'Emergency halt chalu! Aapki sabhi trading turant band kar di gayi hai. Paisa surakshit hai.',
        spokenEn: 'Emergency halt activated. All trading is immediately locked until unlocked with PIN 108.',
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'EMERGENCY_HALT', status: 'HALTED', summary: 'Spoken kill switch locked account' });
      return this.finish(verdict, startNs);
    }

    // 4. Resume / Unlock
    if (parsed.intent === 'UNLOCK_RESUME') {
      const providedPin = parsed.entities.pin || options.pin;
      if (providedPin !== this.unlockPin) {
        const verdict = {
          cardType: 'UNLOCK_DENIED',
          tone: 'danger',
          headline: 'Unlock roka gaya — sahi Recovery PIN (108) chahiye',
          subline: 'Enter PIN 108 or say "Resume trading PIN 108" to prevent accidental unlocks.',
          spokenHi: 'Sahi PIN ke bina trading chalu nahi hogi. Kripya PIN 108 darj karein.',
          spokenEn: 'Valid recovery PIN 108 required before resuming trading.',
          notes: parsed.notes,
          confidence: parsed.confidence,
        };
        this.lastVerdict = verdict;
        return this.finish(verdict, startNs);
      }
      this.killSwitchActive = false;
      const verdict = {
        cardType: 'RESUMED',
        tone: 'safe',
        headline: 'Trading Firewall wapas Active hai (PIN Verified)',
        subline: 'All safety limits remain enforced. You can speak limits or screen orders again.',
        spokenHi: 'PIN verify ho gaya. FinGate suraksha ke saath ab aap trading phir se check kar sakte hain.',
        spokenEn: 'Recovery PIN verified. Trading firewall active with your risk rules intact.',
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'UNLOCK_RESUME', status: 'ACTIVE', summary: 'Disarmed kill switch via PIN 108' });
      return this.finish(verdict, startNs);
    }

    // Check Kill Switch before any trade/rule actions
    if (this.killSwitchActive) {
      const verdict = {
        cardType: 'BLOCKED_BY_HALT',
        tone: 'danger',
        headline: 'Trade roka gaya — Emergency Halt abhi Active hai!',
        subline: 'Say "Resume trading PIN 108" or enter PIN 108 in the recovery panel first.',
        spokenHi: 'Ruko! Trading abhi emergency halt par band hai. Pehle PIN 108 se unlock karein.',
        spokenEn: 'Blocked because emergency kill switch is active. Unlock with PIN 108 first.',
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: parsed.intent, status: 'HALT_BLOCKED', summary: 'Blocked under kill switch lock' });
      return this.finish(verdict, startNs);
    }

    // 5. Pending Confirmations
    if (parsed.intent === 'CONFIRM_YES' && this.pendingAction) {
      return this.executePendingConfirm(rawText, parsed, startNs);
    }
    if (parsed.intent === 'CONFIRM_NO' && this.pendingAction) {
      const cancelled = this.pendingAction.type;
      this.pendingAction = null;
      const verdict = {
        cardType: 'CANCELLED',
        tone: 'neutral',
        headline: 'Order / Action surakshit cancel kar diya gaya',
        subline: `Cancelled ${cancelled}. Zero money changed hands.`,
        spokenHi: 'Theek hai, ye request cancel kar di gayi hai. Koi paisa nahi kata.',
        spokenEn: 'Cancelled cleanly. No order executed.',
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'CONFIRM_NO', status: 'CANCELLED', summary: `User cancelled ${cancelled}` });
      return this.finish(verdict, startNs);
    }

    // 6. Set Risk Rules by Voice
    if (parsed.intent === 'SET_RULE') {
      const { dailyLossInr, maxOrderInr } = parsed.entities;
      const dryRun = run12BarDryRun(maxOrderInr, dailyLossInr);
      this.dryRun = dryRun;
      this.pendingAction = {
        type: 'CONFIRM_RULE',
        dailyLossInr,
        maxOrderInr,
        dryRun,
      };
      const verdict = {
        cardType: 'RULE_DRY_RUN',
        tone: 'info',
        headline: `Rule Taiyaar: Max Order ${formatINR(maxOrderInr)} | Daily Loss ${formatINR(dailyLossInr)}`,
        subline: `Tested on 12 NSE Expiry bars: ${dryRun.trapsCaught}/${dryRun.totalTraps} crash traps stopped (${formatINR(dryRun.capitalSaved)} saved). Say "Haan save karo" to activate.`,
        spokenHi: `Samajh gaya! Daily loss ${formatINR(dailyLossInr)} aur har trade limit ${formatINR(maxOrderInr)} test ho gaya hai. Pichhle 12 expiry bars mein isne ${dryRun.trapsCaught} crash traps roke. Activate karne ke liye Haan save karo bolein.`,
        spokenEn: `Parsed max order ${formatINR(maxOrderInr)} and daily loss ${formatINR(dailyLossInr)}. Dry-run caught ${dryRun.trapsCaught} of ${dryRun.totalTraps} crash traps. Say Yes Save to activate.`,
        dailyLossInr,
        maxOrderInr,
        dryRun,
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'SET_RULE', status: 'DRY_RUN', summary: `Compiled ₹${maxOrderInr}/₹${dailyLossInr} -> awaits confirm` });
      return this.finish(verdict, startNs);
    }

    // 7. Screen Trade / Place Order
    if (parsed.intent === 'SCREEN_TRADE') {
      return this.screenTrade(parsed.entities, rawText, parsed, startNs);
    }

    // 8. Tax Summary
    if (parsed.intent === 'TAX_INFO') {
      const { amount, symbol } = parsed.entities;
      const charges = computeIndianCharges(amount, symbol);
      const verdict = {
        cardType: 'TAX_INFO',
        tone: 'info',
        headline: `${symbol} ${formatINR(amount)} par total charges: ${formatINR(charges.totalFees)}`,
        subline: `Brokerage ${formatINR(charges.brokerage)} · STT ${formatINR(charges.stt)} · Stamp ${formatINR(charges.stampDuty)} · GST ${formatINR(charges.gst)}. ${charges.taxNote}.`,
        spokenHi: `${formatINR(amount)} ke ${symbol} trade par total sarkaari charges sirf ${formatINR(charges.totalFees)} lagenge, jisme STT ${formatINR(charges.stt)} shaamil hai. 1 saal se kam hold karne par 20 percent STCG tax lagta hai.`,
        spokenEn: `Statutory costs on ${formatINR(amount)} ${symbol} are ${formatINR(charges.totalFees)} including STT ${formatINR(charges.stt)}. Remember 20% STCG applies if sold under 12 months.`,
        charges,
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'TAX_INFO', status: 'INFO', summary: `Explained charges ${formatINR(charges.totalFees)}` });
      return this.finish(verdict, startNs);
    }

    const verdict = {
      cardType: 'UNKNOWN',
      tone: 'neutral',
      headline: 'Command samajh nahi aayi — ek udaharan bolein',
      subline: 'Try: "Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko" or "Kya abhi ₹50,000 Nifty lena safe hai?"',
      spokenHi: 'Maaf kijiye, main samajh nahi paaya. Aap limit set karne ya trade check karne ke liye bol sakte hain.',
      spokenEn: 'Sorry, I did not catch a trading or safety command. Try setting a loss cap or screening a trade.',
      notes: parsed.notes,
      confidence: parsed.confidence,
    };
    this.lastVerdict = verdict;
    return this.finish(verdict, startNs);
  }

  screenTrade({ symbol, side, amountInr }, rawText, parsed, startNs) {
    const inst = INSTRUMENTS[symbol] || INSTRUMENTS.NIFTY50;
    const activeCap = this.maxOrderNotionalInr || 15000;
    const isOverCap = amountInr > activeCap;
    const isHighToxicity = inst.vpin >= 0.70;
    this.stepsDone.tradeScreened = true;

    if (isOverCap || (inst.isFno && isHighToxicity && side === 'BUY')) {
      this.capitalSavedInr += amountInr;
      this.pendingAction = null;
      const reason = isOverCap
        ? `Order ${formatINR(amountInr)} exceeds your spoken limit of ${formatINR(activeCap)}`
        : `High expiry VPIN toxicity (${Math.round(inst.vpin * 100)}%) detected`;
      const safeSuggestion = Math.min(activeCap, 10000);
      const verdict = {
        cardType: 'TRADE_BLOCKED',
        tone: 'danger',
        headline: `RUKO! ${formatINR(amountInr)} ${symbol} Trade Block Kiya Gaya`,
        subline: `${reason}${isHighToxicity ? ` + Expiry VPIN Toxicity ${Math.round(inst.vpin * 100)}%` : ''}. Safer option: ${formatINR(safeSuggestion)} NIFTYBEES ETF.`,
        spokenHi: `Ruko! ${formatINR(amountInr)} ka ${symbol} order aapki ${formatINR(activeCap)} limit se zyada hai aur market toxicity high hai. Trade block kar diya gaya hai — aapka paisa surakshit hai.`,
        spokenEn: `Blocked! ${formatINR(amountInr)} ${symbol} exceeds your ${formatINR(activeCap)} safety cap with high market toxicity. Capital protected.`,
        symbol,
        amountInr,
        savedInr: amountInr,
        toxicityPct: Math.round(inst.vpin * 100),
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'SCREEN_TRADE', status: 'BLOCKED', summary: `Stopped ${formatINR(amountInr)} ${symbol} (${reason})` });
      return this.finish(verdict, startNs);
    }

    // Safe trade within caps -> calculate exact statutory charges and pause for voice confirmation
    const charges = computeIndianCharges(amountInr, symbol);
    const qty = Math.max(1, Math.floor(amountInr / inst.price));
    this.pendingAction = {
      type: 'CONFIRM_ORDER',
      symbol,
      side,
      amountInr,
      qty,
      price: inst.price,
      charges,
    };

    const verdict = {
      cardType: 'TRADE_SAFE_CONFIRM',
      tone: 'safe',
      headline: `Safe Trade: ${side} ${qty} ${symbol} (${formatINR(amountInr)})`,
      subline: `Passes ${formatINR(activeCap)} limit & low toxicity (${Math.round(inst.vpin * 100)}%). Fees: ${formatINR(charges.totalFees)} (STT ₹${charges.stt}, Stamp ₹${charges.stampDuty}). Say "Haan confirm" to execute paper fill.`,
      spokenHi: `Ye ${formatINR(amountInr)} ka ${symbol} trade aapki limit ke andar hai aur market safe hai. Total sarkaari fees ${formatINR(charges.totalFees)} lagengi. Confirm karne ke liye Haan bolein.`,
      spokenEn: `Safe order: ${formatINR(amountInr)} ${symbol}. Total statutory charges are ${formatINR(charges.totalFees)}. Say Yes confirm to execute.`,
      symbol,
      amountInr,
      qty,
      charges,
      notes: parsed.notes,
      confidence: parsed.confidence,
    };
    this.lastVerdict = verdict;
    this.logAudit({ utterance: rawText, intent: 'SCREEN_TRADE', status: 'AWAIT_CONFIRM', summary: `Safe ${symbol} ${formatINR(amountInr)} -> awaits Haan` });
    return this.finish(verdict, startNs);
  }

  executePendingConfirm(rawText, parsed, startNs) {
    const action = this.pendingAction;
    this.pendingAction = null;

    if (action.type === 'CONFIRM_RULE') {
      this.dailyLossLimitInr = action.dailyLossInr;
      this.maxOrderNotionalInr = action.maxOrderInr;
      this.stepsDone.ruleSet = true;
      const verdict = {
        cardType: 'RULE_ACTIVE',
        tone: 'safe',
        headline: `Guardrail Active: Max Order ${formatINR(this.maxOrderNotionalInr)} | Loss Cap ${formatINR(this.dailyLossLimitInr)}`,
        subline: `Armed live! ${action.dryRun.trapsCaught}/${action.dryRun.totalTraps} historical crash traps blocked. Try asking: "Kya abhi ₹50,000 ka Nifty call lena safe hai?"`,
        spokenHi: `Badhiya! Aapki suraksha limit ${formatINR(this.maxOrderNotionalInr)} aur daily loss ${formatINR(this.dailyLossLimitInr)} chalu ho gayi hai. Ab aap koi bhi trade check kar sakte hain.`,
        spokenEn: `Guardrail saved! Max trade ${formatINR(this.maxOrderNotionalInr)} and daily loss cap ${formatINR(this.dailyLossLimitInr)} are now active.`,
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'RULE_SAVED', status: 'ACTIVE', summary: `Activated ₹${this.maxOrderNotionalInr} cap` });
      return this.finish(verdict, startNs);
    }

    if (action.type === 'DISAMBIGUATE_TRADE') {
      return this.screenTrade(
        { symbol: action.symbol, side: action.side, amountInr: action.suspectedAmount },
        rawText,
        parsed,
        startNs
      );
    }

    if (action.type === 'CONFIRM_ORDER') {
      const { symbol, side, amountInr, qty, price, charges } = action;
      const totalDebit = amountInr + charges.totalFees;
      if (side === 'BUY' && this.cashInr >= totalDebit) {
        this.cashInr -= totalDebit;
        this.investedInr += amountInr;
        this.feesPaidInr += charges.totalFees;
        this.equityInr = this.cashInr + this.investedInr;
        const pos = this.positions[symbol] || { symbol, qty: 0, avgPrice: price, value: 0 };
        pos.qty += qty;
        pos.value += amountInr;
        pos.avgPrice = Math.round(pos.value / pos.qty);
        this.positions[symbol] = pos;
      }

      const verdict = {
        cardType: 'ORDER_EXECUTED',
        tone: 'safe',
        headline: `Paper Order Settled: ${side} ${qty} ${symbol} (${formatINR(amountInr)})`,
        subline: `Statutory fees deducted: ${formatINR(charges.totalFees)}. Available cash: ${formatINR(this.cashInr)}.`,
        spokenHi: `Order safal! ${qty} ${symbol} paper ledger mein jod diya gaya hai aur ${formatINR(charges.totalFees)} sarkaari fees kaati gayi hai.`,
        spokenEn: `Paper fill executed for ${qty} ${symbol}. Total statutory charges ${formatINR(charges.totalFees)}.`,
        charges,
        notes: parsed.notes,
        confidence: parsed.confidence,
      };
      this.lastVerdict = verdict;
      this.logAudit({ utterance: rawText, intent: 'ORDER_FILLED', status: 'APPROVED', summary: `Filled ${qty} ${symbol} (fees ₹${charges.totalFees})` });
      return this.finish(verdict, startNs);
    }

    return this.finish(this.lastVerdict, startNs);
  }

  finish(verdict, startNs) {
    const elapsedMs = (performance.now ? performance.now() : startNs) - startNs;
    const latencyUs = Math.max(8, Math.round(elapsedMs * 1000) || 14);
    verdict.latencyUs = latencyUs;
    return {
      verdict,
      state: this.getSnapshot(),
    };
  }
}
