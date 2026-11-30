const DEVANAGARI_DIGITS = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const PHONETIC_AND_SCRIPT_MAP = [
  [/मेरा|मेरी/g, 'mera'],
  [/डेली/g, 'daily'],
  [/नुकसान|लॉस/g, 'loss'],
  [/लिमिट|सीमा/g, 'limit'],
  [/रखो|सेट करो|लगाओ/g, 'rakho'],
  [/और/g, 'aur'],
  [/से ज्यादा|से बड़ा|से अधिक/g, 'se bada'],
  [/ट्रेड|ऑर्डर/g, 'trade'],
  [/रोको|रोक दो/g, 'roko'],
  [/अभी/g, 'abhi'],
  [/सब|सारी|सभी/g, 'sab'],
  [/ट्रेडिंग/g, 'trading'],
  [/बंद करो|बन्द करो/g, 'band karo'],
  [/चालू करो|खोलो/g, 'chalu karo'],
  [/निफ्टी/g, 'nifty'],
  [/बैंक निफ्टी/g, 'banknifty'],
  [/ईटीएफ|बीज/g, 'niftybees'],
  [/एचडीएफसी/g, 'hdfcbank'],
  [/कॉल/g, 'call'],
  [/पुट/g, 'put'],
  [/खरीदो|ले लो/g, 'kharido'],
  [/बेचो/g, 'becho'],
  [/सेफ है|सुरक्षित है|ठीक है/g, 'safe hai'],
  [/क्या/g, 'kya'],
  [/हाँ|हां/g, 'haan'],
  [/नहीं/g, 'nahi'],
  [/टैक्स/g, 'tax'],
  [/हज़ार|हजार/g, 'hazaar'],
  [/लाख/g, 'lakh'],
  [/करोड़/g, 'crore'],
  [/पचास/g, 'pachas'],
  [/पंद्रह|पन्द्रह/g, 'pandra'],
  [/पांच|पाँच/g, 'paanch'],
  [/दस/g, 'das'],
  [/एक/g, 'ek'],
  [/दो/g, 'do'],
  [/रुपये|रुपए|रुपया/g, 'rupees'],
  // Accent & phonetic English normalizations
  [/\bnif[\s-]?t[ey]+\b/gi, 'nifty'],
  [/\bbeng\s*nifty\b|\bbank\s+nifty\b/gi, 'banknifty'],
  [/\bnifty\s*bees\b|\bnifty\s*etf\b/gi, 'niftybees'],
  [/\bhdfc(\s+bank)?\b/gi, 'hdfcbank'],
  [/\blac(s)?\b|\blakhs?\b/gi, 'lakh'],
  [/\bhazar\b|\bthousand\b/gi, 'hazaar'],
  [/\bcr(ores?)?\b/gi, 'crore'],
  [/\bnuksan\b|\blosses\b/gi, 'loss'],
];

const HINDI_UNITS = {
  ek: 1, one: 1,
  do: 2, two: 2,
  teen: 3, three: 3,
  chaar: 4, char: 4, four: 4,
  paanch: 5, panch: 5, five: 5,
  chhe: 6, six: 6,
  saat: 7, seven: 7,
  aath: 8, eight: 8,
  nau: 9, nine: 9,
  das: 10, ten: 10,
  pandra: 15, pandrah: 15, fifteen: 15,
  bees: 20, twenty: 20,
  pachees: 25, pachis: 25,
  tees: 30, thirty: 30,
  chalis: 40, forty: 40,
  pachas: 50, fifty: 50,
  saath: 60, sixty: 60,
  sau: 100, hundred: 100,
};

export function formatINR(num) {
  const rounded = Math.round(Number(num) || 0);
  const absStr = Math.abs(rounded).toLocaleString('en-IN');
  return `${rounded < 0 ? '-' : ''}₹${absStr}`;
}

export function normalizeInput(rawText) {
  let s = String(rawText || '').trim();
  const notes = [];

  // Devanagari digits -> ASCII
  let digitReplaced = false;
  s = s.replace(/[०-९]/g, (ch) => {
    digitReplaced = true;
    return DEVANAGARI_DIGITS[ch] || ch;
  });
  if (digitReplaced) notes.push('Devanagari digits normalized');

  const before = s.toLowerCase();
  let norm = before;
  for (const [pattern, repl] of PHONETIC_AND_SCRIPT_MAP) {
    norm = norm.replace(pattern, repl);
  }
  norm = norm.replace(/[₹]/g, ' rs ').replace(/\s+/g, ' ').trim();

  if (norm !== before) {
    notes.push('Normalized Hinglish / accent terms');
  }
  return { normalized: norm, notes };
}

export function extractAmounts(normalizedText) {
  const matches = [];
  // Convert word numbers like "pachas hazaar" or "do lakh" into numeric expressions temporarily
  let working = normalizedText;

  // Replace word + multiplier patterns: e.g. "pachas hazaar", "paanch hazaar", "do lakh"
  const unitKeys = Object.keys(HINDI_UNITS).join('|');
  const wordMultRegex = new RegExp(`\\b(${unitKeys})\\s+(hazaar|lakh|crore)\\b`, 'gi');
  working = working.replace(wordMultRegex, (_, u, m) => {
    const base = HINDI_UNITS[u.toLowerCase()] || 1;
    const mult = m === 'crore' ? 10000000 : m === 'lakh' ? 100000 : 1000;
    return String(base * mult);
  });

  // Replace standalone hindi number words preceded/followed by financial cues
  const standaloneWordRegex = new RegExp(`\\b(${unitKeys})\\b(?=\\s*(?:rs|rupees|ka|ki|ke|cap|limit|loss|rakho|roko))`, 'gi');
  working = working.replace(standaloneWordRegex, (u) => String(HINDI_UNITS[u.toLowerCase()] || u));

  // Match numeric values with optional commas + strict word-bounded unit suffix
  const numRegex = /(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|l|hazaar|crore)\b|(\d[\d,]*(?:\.\d+)?)/gi;
  let m;
  while ((m = numRegex.exec(working)) !== null) {
    // Ignore isolated index numbers like "50" inside "nifty50"
    const idx = m.index;
    const prefix = working.slice(Math.max(0, idx - 6), idx);
    if (/nifty$/i.test(prefix)) continue;

    const numToken = m[1] || m[3];
    const rawNum = parseFloat(numToken.replace(/,/g, ''));
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

    const suffix = (m[2] || '').toLowerCase();
    let mult = 1;
    if (suffix === 'k' || suffix === 'hazaar') mult = 1000;
    else if (suffix === 'lakh' || suffix === 'l') mult = 100000;
    else if (suffix === 'crore') mult = 10000000;

    const value = Math.round(rawNum * mult);
    const windowBefore = working.slice(Math.max(0, idx - 28), idx);
    const windowAfter = working.slice(idx + m[0].length, idx + m[0].length + 28);
    matches.push({ value, windowBefore, windowAfter, index: idx });
  }

  return { matches, workingText: working };
}

export function detectInstrument(normalized) {
  if (/banknifty/.test(normalized)) return 'BANKNIFTY';
  if (/niftybees|etf/.test(normalized)) return 'NIFTYBEES';
  if (/hdfcbank|hdfc/.test(normalized)) return 'HDFCBANK';
  if (/nifty/.test(normalized)) return 'NIFTY50';
  return 'NIFTY50';
}

export function parseVoiceIntent(rawText, options = {}) {
  const {
    confidence = 0.96,
    noiseDb = 36,
    forceNoise = false,
    forceAmbiguity = false,
    contextState = null,
  } = options;

  const trimmed = String(rawText || '').trim();
  const { normalized, notes } = normalizeInput(trimmed);

  // 1. Acoustic noise floor check (fail closed!)
  if (forceNoise || noiseDb > 72 || trimmed.length < 2) {
    return {
      ok: false,
      intent: 'NOISE_REJECTED',
      confidence: Math.min(confidence, 0.35),
      normalizedText: normalized,
      notes: [...notes, `Ambient noise ${noiseDb}dB exceeded safe ASR threshold`],
      entities: {},
    };
  }

  // 2. Ambiguity / Low-confidence disambiguation check
  const hasConfusableNumber = /(fifteen|fifty|pandra|pachas)/i.test(trimmed) && confidence < 0.85;
  if (forceAmbiguity || (confidence < 0.80 && /\d|hazaar|lakh|pachas|pandra|fifty|fifteen/.test(normalized)) || hasConfusableNumber) {
    const { matches } = extractAmounts(normalized);
    const primary = matches.length > 0 ? matches[0].value : 50000;
    const alt = primary === 50000 ? 15000 : primary === 15000 ? 50000 : Math.round(primary * 0.3);
    const symbol = detectInstrument(normalized);
    return {
      ok: false,
      intent: 'AMBIGUOUS_INPUT',
      confidence: Math.min(confidence, 0.68),
      normalizedText: normalized,
      notes: [...notes, `Low confidence (${Math.round(Math.min(confidence, 0.68) * 100)}%) — requiring explicit word+digit verification`],
      entities: { suspectedAmount: primary, alternativeAmount: alt, symbol, side: /becho|sell/.test(normalized) ? 'SELL' : 'BUY' },
    };
  }

  // 3. Emergency Kill Switch / Halt (highest operational priority)
  if (/band karo|rok do|emergency halt|halt all|kill switch|stop trading|sab band/.test(normalized)) {
    return {
      ok: true,
      intent: 'EMERGENCY_HALT',
      confidence,
      normalizedText: normalized,
      notes,
      entities: {},
    };
  }

  // 4. Resume / Unlock
  if (/chalu karo|resume|unlock|kholo|restart trading/.test(normalized)) {
    const pinMatch = normalized.match(/\b(\d{3,4})\b/);
    return {
      ok: true,
      intent: 'UNLOCK_RESUME',
      confidence,
      normalizedText: normalized,
      notes,
      entities: { pin: pinMatch ? pinMatch[1] : null },
    };
  }

  // 5. Confirmation / Cancellation (when awaiting confirmation)
  if (contextState && contextState.pendingAction) {
    if (/^(haan|han|yes|confirm|save|theek|ok|karo)\b|\b(haan save|save karo|confirm karo|yes confirm)\b/.test(normalized)) {
      return { ok: true, intent: 'CONFIRM_YES', confidence, normalizedText: normalized, notes, entities: {} };
    }
    if (/^(nahi|nahin|no|cancel|mat|ruko)\b|\b(cancel karo|mat karo)\b/.test(normalized)) {
      return { ok: true, intent: 'CONFIRM_NO', confidence, normalizedText: normalized, notes, entities: {} };
    }
  }

  const { matches } = extractAmounts(normalized);

  // 6. Tax / Charges Inquiry
  if (/tax|stt|charges|kharcha|gst|stcg|ltcg/.test(normalized) && !/kharido|buy|sell|becho|safe hai/.test(normalized)) {
    return {
      ok: true,
      intent: 'TAX_INFO',
      confidence,
      normalizedText: normalized,
      notes,
      entities: { amount: matches[0]?.value || 25000, symbol: detectInstrument(normalized) },
    };
  }

  // 7. Set Risk Rules by Voice
  if (/limit|cap|loss|daily|har trade|se bada|bada trade|roko|rakho|max/.test(normalized) && !/kya abhi|safe hai|kharido|buy/.test(normalized)) {
    let dailyLossInr = null;
    let maxOrderInr = null;

    for (const item of matches) {
      const ctx = `${item.windowBefore} ${item.windowAfter}`;
      if (/daily|loss|nuksaan|roz/.test(ctx) && dailyLossInr === null) {
        dailyLossInr = item.value;
      } else if (/trade|order|bada|har|per|single/.test(ctx) && maxOrderInr === null) {
        maxOrderInr = item.value;
      }
    }
    if (dailyLossInr === null && matches.length >= 2) {
      dailyLossInr = Math.min(matches[0].value, matches[1].value);
      maxOrderInr = Math.max(matches[0].value, matches[1].value);
    } else if (maxOrderInr === null && matches.length === 1) {
      maxOrderInr = matches[0].value;
      dailyLossInr = Math.max(1000, Math.round(maxOrderInr * 0.35));
    }

    return {
      ok: true,
      intent: 'SET_RULE',
      confidence,
      normalizedText: normalized,
      notes,
      entities: {
        dailyLossInr: dailyLossInr || 5000,
        maxOrderInr: maxOrderInr || 15000,
      },
    };
  }

  // 8. Pre-Trade Voice Screening or Direct Order
  if (/buy|sell|kharido|becho|le lo|lena|safe hai|call|put|nifty|banknifty|hdfc|etf/.test(normalized)) {
    const symbol = detectInstrument(normalized);
    const side = /sell|becho/.test(normalized) ? 'SELL' : 'BUY';
    const amountInr = matches.length > 0 ? matches[0].value : 15000;
    const isInquiryOnly = /kya|safe hai|check/.test(normalized) && !/kharido|becho|le lo|daal do/.test(normalized);
    return {
      ok: true,
      intent: 'SCREEN_TRADE',
      confidence,
      normalizedText: normalized,
      notes,
      entities: { symbol, side, amountInr, isInquiryOnly },
    };
  }

  return {
    ok: false,
    intent: 'UNKNOWN_COMMAND',
    confidence,
    normalizedText: normalized,
    notes,
    entities: {},
  };
}
