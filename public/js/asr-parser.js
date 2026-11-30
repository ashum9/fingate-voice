const DEVANAGARI_DIGITS = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const PHONETIC_AND_SCRIPT_MAP = [
  [/मेरा|मेरी|मेरे/g, 'mera'],
  [/डेली|रोजाना|रोज़ाना|रोज/g, 'daily'],
  [/नुकसान|लॉस|घाटा/g, 'loss'],
  [/लिमिट|सीमा|कैप/g, 'limit'],
  [/रखो|रखें|सेट करो|लगाओ|रख दो/g, 'rakho'],
  [/और|एंड/g, 'aur'],
  [/से ज्यादा|से बड़ा|से बड़ी|से ऊपर|से अधिक/g, 'se bada'],
  [/ट्रेड|ऑर्डर|सौदा/g, 'trade'],
  [/रोको|रोक दो|मत होने दो|रोकें/g, 'roko'],
  [/अभी|तुरंत|फौरन/g, 'abhi'],
  [/सब|सारी|सभी|सारा/g, 'sab'],
  [/ट्रेडिंग/g, 'trading'],
  [/बंद करो|बन्द करो|बंद कर दो/g, 'band karo'],
  [/चालू करो|खोलो|शुरू करो/g, 'chalu karo'],
  [/निफ्टी/g, 'nifty'],
  [/बैंक निफ्टी/g, 'banknifty'],
  [/ईटीएफ|बीज/g, 'niftybees'],
  [/एचडीएफसी/g, 'hdfcbank'],
  [/कॉल/g, 'call'],
  [/पुट/g, 'put'],
  [/खरीदो|खरीदें|खरीदना|ले लो|लें/g, 'kharido'],
  [/बेचो|बेचें|बेच दो/g, 'becho'],
  [/सेफ है|सुरक्षित है|ठीक है|सही है/g, 'safe hai'],
  [/क्या/g, 'kya'],
  [/हाँ|हां|जी/g, 'haan'],
  [/नहीं|ना/g, 'nahi'],
  [/टैक्स|कर|चार्ज|खर्चा/g, 'tax'],
  [/हज़ार|हजार/g, 'hazaar'],
  [/लाख/g, 'lakh'],
  [/करोड़/g, 'crore'],
  [/पचास/g, 'pachas'],
  [/पंद्रह|पन्द्रह/g, 'pandra'],
  [/पांच|पाँच/g, 'paanch'],
  [/दस/g, 'das'],
  [/बीस/g, 'bees'],
  [/एक/g, 'ek'],
  [/दो/g, 'do'],
  [/रुपये|रुपए|रुपया/g, 'rupees'],

  // Real-world Chrome Web Speech & Whisper-tiny phonetic variants
  [/\bnif[\s-]?t[ey]+\b|\bniffty\b|\bnifty\s*50\b/gi, 'nifty'],
  [/\bnifty\s*(?:coal|cool|col)\b/gi, 'nifty call'],
  [/\bbeng\s*nifty\b|\bbank\s+nifty\b|\bbank\s+niffty\b/gi, 'banknifty'],
  [/\bnifty\s*(?:bees|beas|beast|bee|piece|etf)\b|\betv\b|\beat\s*f\b/gi, 'niftybees'],
  [/\bhdfc(?:\s+bank)?\b/gi, 'hdfcbank'],
  [/\blac(s)?\b|\blakhs?\b|\blacks?\b/gi, 'lakh'],
  [/\bhazar\b|\bthousand\b|\bthousands\b/gi, 'hazaar'],
  [/\bcr(?:ores?)?\b/gi, 'crore'],
  [/\bnuksan\b|\blosses\b|\blost\b/gi, 'loss'],
  [/\brocko\b|\brock\s*o\b|\brok\s*do\b|\broko\b|\bblock\b|\bstop\b/gi, 'roko'],
  [/\brakhna\b|\brakh\s*do\b|\brako\b|\bracco\b|\braku\b|\brack\s*ho\b|\bset\b|\bkeep\b/gi, 'rakho'],
  [/\b(?:bund|ban|van|burn|bandh)\s*(?:karo|caro)\b|\bband\s*(?:kar\s*do|caro)\b|\bstop\s*(?:all\s*)?(?:trading|trades)\b|\bhalt\s*(?:all|everything|trading)?\b|\bfreeze\b/gi, 'band karo'],
  [/\bkhareedo\b|\bkharidna\b|\blay\s*low\b|\blelo\b|\ble\s*lo\b/gi, 'kharido'],
  [/\bbech\s*do\b|\bbechna\b/gi, 'becho'],
  [/\bsay\s*hi\b|\bsafe\s*hey\b|\bshould\s+i\s+buy\b|\bcan\s+i\s+buy\b|\bcheck\b/gi, 'safe hai'],
  [/\bon\s+save\b/gi, 'haan save'],
  [/\bhan\s*ji\b|\bhaan\s*ji\b|\bhaanji\b|\byeah\b|\byep\b|\bokay\b/gi, 'haan'],
  [/\bnahin\b|\bnope\b|\bmat\s*karo\b|\brehne\s*do\b|\babort\b/gi, 'nahi'],
  [/\brs\.?\b|\binr\b|\brupees?\b|\brupay\b/gi, 'rs'],
];

const NUMBER_WORDS = {
  ek: 1, one: 1,
  dedh: 1.5,
  do: 2, two: 2,
  dhai: 2.5,
  teen: 3, three: 3,
  chaar: 4, char: 4, four: 4,
  paanch: 5, panch: 5, five: 5,
  chhe: 6, six: 6,
  saat: 7, seven: 7,
  aath: 8, eight: 8,
  nau: 9, nine: 9,
  das: 10, ten: 10,
  gyarah: 11, eleven: 11,
  barah: 12, twelve: 12,
  pandra: 15, pandrah: 15, fifteen: 15,
  bees: 20, twenty: 20,
  pachees: 25, pachis: 25,
  tees: 30, thirty: 30,
  paintees: 35,
  chalis: 40, forty: 40,
  pachas: 50, fifty: 50,
  saath: 60, sixty: 60,
  sattar: 70, seventy: 70,
  pachhattar: 75,
  assi: 80, eighty: 80,
  nabbe: 90, ninety: 90,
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
  let working = normalizedText;

  working = working
    .replace(/\btwenty[\s-]+five\b/gi, '25')
    .replace(/\bthirty[\s-]+five\b/gi, '35')
    .replace(/\bforty[\s-]+five\b/gi, '45')
    .replace(/\bseventy[\s-]+five\b/gi, '75');

  const unitKeys = Object.keys(NUMBER_WORDS).join('|');
  const wordMultRegex = new RegExp(`\\b(${unitKeys})\\s+(hazaar|lakh|crore)\\b`, 'gi');
  working = working.replace(wordMultRegex, (_, u, m) => {
    const base = NUMBER_WORDS[u.toLowerCase()] || 1;
    const mult = m === 'crore' ? 10000000 : m === 'lakh' ? 100000 : 1000;
    return String(Math.round(base * mult));
  });

  const standaloneWordRegex = new RegExp(`\\b(${unitKeys})\\b(?=\\s*(?:rs|ka|ki|ke|cap|limit|loss|rakho|roko))`, 'gi');
  working = working.replace(standaloneWordRegex, (u) => String(NUMBER_WORDS[u.toLowerCase()] || u));

  working = working.replace(/(\d+)\s+lakh\s+(\d+)\s*(hazaar|k)?/gi, (_, l, rest, rk) => {
    const base = parseInt(l, 10) * 100000;
    const extra = rk ? parseInt(rest, 10) * 1000 : parseInt(rest, 10);
    return String(base + extra);
  });

  // Also merge spoken "one lakh fifty hazaar" ("100000 50000") & space-grouped thousands ("50 000") cleanly
  working = working
    .replace(/\b(\d{1,3})\s+(000)\b/g, '$1$2')
    .replace(/\b(\d+00000)\s+(\d{1,5})\b/g, (_, big, small) => String(Number(big) + Number(small)));

  const numRegex = /(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|l|hazaar|crore)\b|(\d[\d,]*(?:\.\d+)?)/gi;
  let m;
  while ((m = numRegex.exec(working)) !== null) {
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

  // 1. Acoustic noise floor check
  if (forceNoise || noiseDb > 72 || trimmed.length < 2) {
    return {
      ok: false,
      intent: 'NOISE_REJECTED',
      confidence: Math.min(confidence, 0.35),
      normalizedText: normalized,
      notes: [...notes, `Ambient noise ${noiseDb}dB exceeded safe threshold`],
      entities: {},
    };
  }

  // 2. Ambiguity / Low-confidence disambiguation check
  const hasRealLowConfNumber = confidence < 0.60 && /\d|hazaar|lakh|pachas|pandra|fifty|fifteen/.test(normalized);
  if (forceAmbiguity || hasRealLowConfNumber) {
    const { matches } = extractAmounts(normalized);
    const primary = matches.length > 0 ? matches[0].value : 50000;
    const alt = primary === 50000 ? 15000 : primary === 15000 ? 50000 : Math.round(primary * 0.3);
    const symbol = detectInstrument(normalized);
    return {
      ok: false,
      intent: 'AMBIGUOUS_INPUT',
      confidence: Math.min(confidence, 0.68),
      normalizedText: normalized,
      notes: [...notes, `Low confidence (${Math.round(Math.min(confidence, 0.68) * 100)}%) — requiring explicit word+digit check`],
      entities: { suspectedAmount: primary, alternativeAmount: alt, symbol, side: /becho|sell/.test(normalized) ? 'SELL' : 'BUY' },
    };
  }

  // 3. Emergency Kill Switch
  if (/band karo|emergency|kill switch|sab band/.test(normalized)) {
    return { ok: true, intent: 'EMERGENCY_HALT', confidence, normalizedText: normalized, notes, entities: {} };
  }

  // 4. Resume / Unlock (accept explicit unlock phrase OR bare 3-digit PIN "108" while halted)
  const isHalted = Boolean(contextState && contextState.killSwitchActive);
  if (/chalu karo|resume|unlock|kholo|restart trading/.test(normalized) || (isHalted && /^(?:pin\s*)?\d{3}$/.test(normalized))) {
    const pinMatch = normalized.match(/\b(\d{3,4})\b/);
    return { ok: true, intent: 'UNLOCK_RESUME', confidence, normalizedText: normalized, notes, entities: { pin: pinMatch ? pinMatch[1] : null } };
  }

  // 5. Pending Confirmation / Cancel (unless clearly a fresh command)
  const looksLikeNewCommand = /nifty|banknifty|hdfc|etf|daily|limit|loss|tax|stt|charges/.test(normalized);
  if (contextState && contextState.pendingAction && !looksLikeNewCommand) {
    if (/^(haan|yes|confirm|save|theek|ok|karo)\b|\b(haan save|save karo|confirm karo|yes confirm)\b/.test(normalized)) {
      return { ok: true, intent: 'CONFIRM_YES', confidence, normalizedText: normalized, notes, entities: {} };
    }
    if (/^(nahi|no|cancel|mat|ruko)\b|\b(cancel karo|mat karo)\b/.test(normalized)) {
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
  if (/limit|cap|loss|daily|har trade|se bada|bada trade|roko|rakho|max/.test(normalized) && !/kya|safe hai|kharido|buy|becho|sell/.test(normalized)) {
    let dailyLossInr = null;
    let maxOrderInr = null;

    for (const item of matches) {
      const ctx = `${item.windowBefore} ${item.windowAfter}`;
      if (/daily|loss|roz/.test(ctx) && dailyLossInr === null) {
        dailyLossInr = item.value;
      } else if (/trade|order|bada|har|per|single|max/.test(ctx) && maxOrderInr === null) {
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
      notes: [...notes, `Rule parsed: Cap ${formatINR(maxOrderInr || 15000)}, Daily Loss ${formatINR(dailyLossInr || 5000)}`],
      entities: {
        dailyLossInr: dailyLossInr || 5000,
        maxOrderInr: maxOrderInr || 15000,
      },
    };
  }

  // 8. Pre-Trade Voice Screening or Paper Order
  if (/buy|sell|kharido|becho|lena|safe hai|call|put|nifty|banknifty|hdfc|etf/.test(normalized) || matches.length > 0) {
    const symbol = detectInstrument(normalized);
    const side = /sell|becho/.test(normalized) ? 'SELL' : 'BUY';
    const amountInr = matches.length > 0 ? matches[0].value : 15000;
    const isInquiryOnly = /kya|safe hai/.test(normalized) && !/kharido|becho|daal do/.test(normalized);
    return {
      ok: true,
      intent: 'SCREEN_TRADE',
      confidence,
      normalizedText: normalized,
      notes: [...notes, `Trade parsed: ${side} ${formatINR(amountInr)} ${symbol}`],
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
