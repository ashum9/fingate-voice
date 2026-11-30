import assert from 'node:assert/strict';
import { parseVoiceIntent, normalizeInput } from '../public/js/asr-parser.js';
import { FinGateVoiceEngine, computeIndianCharges } from '../public/js/risk-engine.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('\nRunning FinGate Voice End-to-End Test Suite...\n');

test('1. Parses Hinglish rule setup with Indian words & rupee formatting', () => {
  const engine = new FinGateVoiceEngine();
  const res = engine.processVoice('Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko');
  assert.equal(res.verdict.cardType, 'RULE_DRY_RUN');
  assert.equal(res.verdict.dailyLossInr, 5000);
  assert.equal(res.verdict.maxOrderInr, 15000);
  assert.equal(res.verdict.dryRun.trapsCaught, 3);
});

test('2. Parses Devanagari Hindi input seamlessly without external keys', () => {
  const res = parseVoiceIntent('मेरा डेली नुकसान 5000 रखो और 15000 से बड़ा ट्रेड रोको');
  assert.equal(res.ok, true);
  assert.equal(res.intent, 'SET_RULE');
  assert.equal(res.entities.dailyLossInr, 5000);
  assert.equal(res.entities.maxOrderInr, 15000);
});

test('3. Parses Indian numbering words ("pachas hazaar", "do lakh") and accents', () => {
  const r1 = parseVoiceIntent('Kya abhi pachas hazaar ka nif-tee call lena safe hai?');
  assert.equal(r1.intent, 'SCREEN_TRADE');
  assert.equal(r1.entities.amountInr, 50000);
  assert.equal(r1.entities.symbol, 'NIFTY50');

  const r2 = parseVoiceIntent('do lakh beng nifty kharido');
  assert.equal(r2.entities.amountInr, 200000);
  assert.equal(r2.entities.symbol, 'BANKNIFTY');
});

test('4. Activates spoken guardrail after explicit "Haan save karo" confirmation', () => {
  const engine = new FinGateVoiceEngine();
  engine.processVoice('Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko');
  const confirm = engine.processVoice('Haan save karo');
  assert.equal(confirm.verdict.cardType, 'RULE_ACTIVE');
  assert.equal(confirm.state.maxOrderNotionalInr, 15000);
  assert.equal(confirm.state.dailyLossLimitInr, 5000);
});

test('5. Blocks ₹50,000 toxic expiry Nifty call and preserves capital', () => {
  const engine = new FinGateVoiceEngine();
  engine.processVoice('Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko');
  engine.processVoice('Haan save karo');
  const blocked = engine.processVoice('Kya abhi ₹50,000 ka Nifty call lena safe hai?');
  assert.equal(blocked.verdict.cardType, 'TRADE_BLOCKED');
  assert.equal(blocked.state.capitalSavedInr, 50000);
  assert.equal(blocked.state.equityInr, 500000);
});

test('6. Screens safe ₹10,000 NIFTYBEES ETF trade, computes Indian fees, settles only after confirm', () => {
  const engine = new FinGateVoiceEngine();
  engine.processVoice('Mera daily loss ₹5,000 rakho aur ₹15,000 se bada trade roko');
  engine.processVoice('Haan save karo');

  const screen = engine.processVoice('₹10,000 ka Nifty ETF kharido');
  assert.equal(screen.verdict.cardType, 'TRADE_SAFE_CONFIRM');
  assert.equal(screen.state.cashInr, 500000); // Still unchanged before confirm

  const fill = engine.processVoice('Haan confirm');
  assert.equal(fill.verdict.cardType, 'ORDER_EXECUTED');
  assert.ok(fill.state.cashInr < 490000);
  assert.ok(fill.state.feesPaidInr > 0);
  assert.equal(fill.state.positions.length, 1);
  assert.equal(fill.state.positions[0].symbol, 'NIFTYBEES');
});

test('7. Spoken Emergency Kill Switch halts account and requires PIN 108 to resume', () => {
  const engine = new FinGateVoiceEngine();
  const halt = engine.processVoice('Abhi sab trading band karo');
  assert.equal(halt.verdict.cardType, 'HALTED');
  assert.equal(halt.state.killSwitchActive, true);

  const blockedOrder = engine.processVoice('₹5,000 ka Nifty ETF kharido');
  assert.equal(blockedOrder.verdict.cardType, 'BLOCKED_BY_HALT');

  const badUnlock = engine.processVoice('Resume trading 999');
  assert.equal(badUnlock.verdict.cardType, 'UNLOCK_DENIED');
  assert.equal(badUnlock.state.killSwitchActive, true);

  const goodUnlock = engine.processVoice('Resume trading PIN 108');
  assert.equal(goodUnlock.verdict.cardType, 'RESUMED');
  assert.equal(goodUnlock.state.killSwitchActive, false);
});

test('8. Fail-closed Noise Guard rejects noisy street/shop input cleanly', () => {
  const engine = new FinGateVoiceEngine();
  const noisy = engine.processVoice('buy fifty', { noiseDb: 82, forceNoise: true });
  assert.equal(noisy.verdict.cardType, 'NOISE_REJECTED');
  assert.equal(noisy.state.cashInr, 500000);
});

test('9. Low-confidence Ambiguous speech pauses for confirmation and auto-cancels after 2 retries', () => {
  const engine = new FinGateVoiceEngine();
  const r1 = engine.processVoice('Fifty hazaar fifteen hazaar nifty call buy', { confidence: 0.62, forceAmbiguity: true });
  assert.equal(r1.verdict.cardType, 'DISAMBIGUATE');
  assert.equal(r1.verdict.suspectedAmount, 50000);
  assert.ok(r1.verdict.spokenHi.includes('pachas hazaar'));
  assert.ok(r1.verdict.spokenHi.includes('₹50,000'));
  const r2 = engine.processVoice('fifteen fifty nifty', { confidence: 0.60, forceAmbiguity: true });
  assert.equal(r2.verdict.cardType, 'DISAMBIGUATE');
  const r3 = engine.processVoice('still noisy fifty', { confidence: 0.58, forceAmbiguity: true });
  assert.equal(r3.verdict.cardType, 'FAIL_CLOSED_CANCELLED');
  assert.equal(r3.state.pendingAction, null);
});

test('10. Normalization handles Devanagari digits and Hinglish terms', () => {
  const { normalized } = normalizeInput('₹५०००० निफ्टी खरीदें');
  assert.ok(normalized.includes('50000'));
  assert.ok(normalized.includes('nifty'));
});

test('11. Statutory charges formula computes realistic NSE ETF & F&O fees', () => {
  const etf = computeIndianCharges(10000, 'NIFTYBEES');
  const fno = computeIndianCharges(50000, 'NIFTY50');
  assert.equal(etf.brokerage, 0);
  assert.equal(fno.brokerage, 20);
  assert.ok(fno.totalFees > etf.totalFees);
});

test('12. Fine-tuned ASR parser handles compound lakhs, phonetic ETF variants, and bare PIN unlock', () => {
  const compound = parseVoiceIntent('one lakh fifty hazaar bank nifty buy karo');
  assert.equal(compound.entities.symbol, 'BANKNIFTY');
  assert.equal(compound.entities.amountInr, 150000);

  const etf = parseVoiceIntent('twenty five thousand nifty beast khareedo');
  assert.equal(etf.entities.symbol, 'NIFTYBEES');
  assert.equal(etf.entities.amountInr, 25000);

  const engine = new FinGateVoiceEngine();
  engine.processVoice('Abhi sab trading band karo');
  const barePin = engine.processVoice('108');
  assert.equal(barePin.verdict.cardType, 'RESUMED');
  assert.equal(barePin.state.killSwitchActive, false);

  const whisperNum = parseVoiceIntent('50 000 nifty coal buy karo');
  assert.equal(whisperNum.intent, 'SCREEN_TRADE');
  assert.equal(whisperNum.entities.amountInr, 50000);
  assert.equal(whisperNum.entities.symbol, 'NIFTY50');

  const whisperBan = parseVoiceIntent('ban karo trading');
  assert.equal(whisperBan.intent, 'EMERGENCY_HALT');
});

console.log(`\nAll ${passed}/12 FinGate Voice tests passed.\n`);
