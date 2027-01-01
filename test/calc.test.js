/* =========================================================
   2027 청년도약계좌·청년미래적금 만기 수령액 10초 계산기 — calc.js 단위 테스트 (Node.js, 의존성 0)
   실행:  node test/calc.test.js
   ========================================================= */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const C = require(path.join(__dirname, '..', 'calc.js'));

let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    results.push({ ok: true, name });
  } catch (err) {
    failed++;
    results.push({ ok: false, name, err });
  }
}

/* ---------- 상수 검증 ---------- */
test('상수: 2027 기준 · 청년미래적금 3년/50만 · 청년도약계좌 5년/70만 · 이자소득세 15.4%', () => {
  assert.equal(C.YEAR, 2027);
  assert.equal(C.ASOF, '2027-01-01');
  assert.equal(C.TAX_RATE, 0.154);
  assert.equal(C.PRODUCTS.future.months, 36);
  assert.equal(C.PRODUCTS.future.years, 3);
  assert.equal(C.PRODUCTS.future.cap, 500000);
  assert.equal(C.PRODUCTS.future.annualCap, 6000000);
  assert.equal(C.PRODUCTS.leap.months, 60);
  assert.equal(C.PRODUCTS.leap.years, 5);
  assert.equal(C.PRODUCTS.leap.cap, 700000);
  assert.equal(C.PRODUCTS.leap.annualCap, 8400000);
  assert.equal(C.AGE_MIN, 19);
  assert.equal(C.AGE_MAX_EXCLUSIVE, 35);
  assert.equal(C.MILITARY_MAX_MONTHS, 72);
  assert.equal(C.FIN_INCOME_LIMIT, 20000000);
  assert.equal(C.LEAP_EXTRA_RATE, 0.03);
});

test('상수: 청년미래적금 2027년 기여금 6%·15%·25% (월 3만·7.5만·12.5만)', () => {
  const t = C.FUTURE_TYPES;
  assert.deepEqual(t.map(x => x.key), ['general', 'prefer', 'local']);
  assert.deepEqual(t.map(x => x.ratePct), [6, 15, 25]);
  assert.deepEqual(t.map(x => x.monthlyMax), [30000, 75000, 125000]);
  assert.deepEqual(t.map(x => x.totalMax), [1080000, 2700000, 4500000]);
});

test('상수: 청년도약계좌 소득구간별 기여금 (월 최대 33,000/29,000/25,200/21,000/0)', () => {
  assert.deepEqual(C.LEAP_BRACKETS.map(x => x.key), ['b2400', 'b3600', 'b4800', 'b6000', 'b7500']);
  assert.deepEqual(C.LEAP_BRACKETS.map(x => x.monthlyMax), [33000, 29000, 25200, 21000, 0]);
  assert.deepEqual(C.LEAP_BRACKETS.map(x => x.totalMax), [1980000, 1740000, 1512000, 1260000, 0]);
  assert.deepEqual(C.LEAP_BRACKETS.map(x => x.baseCap), [400000, 500000, 600000, 700000, 0]);
  assert.deepEqual(C.LEAP_BRACKETS.map(x => x.baseRate), [0.06, 0.046, 0.037, 0.03, 0]);
});

test('상수: 2027년 기준 중위소득 (보건복지부고시 제2026-157호)', () => {
  assert.equal(C.MEDIAN_2027[1], 2736042);
  assert.equal(C.MEDIAN_2027[2], 4480645);
  assert.equal(C.MEDIAN_2027[3], 5718091);
  assert.equal(C.MEDIAN_2027[4], 6929885);
  assert.equal(C.MEDIAN_2027[5], 8063019);
  assert.equal(C.MEDIAN_2027[6], 9129201);
  assert.equal(C.MEDIAN_2027[7], 10152665);
  assert.equal(C.MEDIAN_8PLUS_STEP, 1023464);
});

/* ---------- 월 정부기여금 ---------- */
test('청년미래적금 월 기여금: 일반형 6% · 50만→30,000 / 30만→18,000 / 70만 입력은 50만 한도', () => {
  assert.equal(C.monthlyContribution('future', 'general', 500000), 30000);
  assert.equal(C.monthlyContribution('future', 'general', 300000), 18000);
  assert.equal(C.monthlyContribution('future', 'general', 700000), 30000);
  assert.equal(C.monthlyContribution('future', 'general', 1000), 60);
  assert.equal(C.monthlyContribution('future', 'general', 0), 0);
});

test('청년미래적금 월 기여금: 우대형 15% → 75,000 · 지방 중소기업 25% → 125,000', () => {
  assert.equal(C.monthlyContribution('future', 'prefer', 500000), 75000);
  assert.equal(C.monthlyContribution('future', 'local', 500000), 125000);
  assert.equal(C.monthlyContribution('future', 'prefer', 200000), 30000);
  assert.equal(C.monthlyContribution('future', 'local', 200000), 50000);
});

test('청년도약계좌 월 기여금: 2,400만 이하 70만→33,000 · 40만→24,000 · 50만→27,000', () => {
  assert.equal(C.monthlyContribution('leap', 'b2400', 700000), 33000);
  assert.equal(C.monthlyContribution('leap', 'b2400', 400000), 24000);
  assert.equal(C.monthlyContribution('leap', 'b2400', 500000), 27000);
  assert.equal(C.monthlyContribution('leap', 'b2400', 300000), 18000);
});

test('청년도약계좌 월 기여금: 3,600만 이하 29,000 · 4,800만 이하 25,200 · 6,000만 이하 21,000 · 7,500만 이하 0', () => {
  assert.equal(C.monthlyContribution('leap', 'b3600', 700000), 29000);
  assert.equal(C.monthlyContribution('leap', 'b3600', 500000), 23000);
  assert.equal(C.monthlyContribution('leap', 'b4800', 700000), 25200);
  assert.equal(C.monthlyContribution('leap', 'b4800', 600000), 22200);
  assert.equal(C.monthlyContribution('leap', 'b6000', 700000), 21000);
  assert.equal(C.monthlyContribution('leap', 'b6000', 500000), 15000);
  assert.equal(C.monthlyContribution('leap', 'b7500', 700000), 0);
  assert.equal(C.monthlyContribution('leap', 'b7500', 500000), 0);
  assert.equal(C.monthlyContribution('leap', 'b2400', 800000), 33000);
});

/* ---------- 만기 수령액 ---------- */
test('1) 청년미래적금 일반형 50만·7%·3년 → 만기 21,139,050원 · 기여금 1,080,000원 · 이자 2,059,050원', () => {
  const r = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 7, option: 'general' });
  assert.equal(r.months, 36);
  assert.equal(r.principal, 18000000);
  assert.equal(r.monthlyContribution, 30000);
  assert.equal(r.contribution, 1080000);
  assert.equal(r.interestPrincipal, 1942500);
  assert.equal(r.interestContribution, 116550);
  assert.equal(r.totalInterest, 2059050);
  assert.equal(r.maturity, 21139050);
  assert.equal(r.generalInterest, 1942500);
  assert.equal(r.generalTax, 299145);
  assert.equal(r.generalAfterTax, 19643355);
  assert.equal(r.extraGain, 1495695);
  assert.equal(r.taxSaved, 299145);
  assert.equal(r.totalReturnPct, 17.44);
  assert.equal(r.capped, false);
});

test('2) 청년미래적금 우대형 15%·50만·7% → 만기 22,933,875원 · 기여금 2,700,000원 · 추가 이득 3,290,520원', () => {
  const r = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 7, option: 'prefer' });
  assert.equal(r.contribution, 2700000);
  assert.equal(r.interestContribution, 291375);
  assert.equal(r.totalInterest, 2233875);
  assert.equal(r.maturity, 22933875);
  assert.equal(r.extraGain, 3290520);
  assert.equal(r.optionRatePct, 15);
});

test('3) 청년미래적금 지방 중소기업 25%·50만·7% → 만기 24,928,125원 · 기여금 4,500,000원', () => {
  const r = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 7, option: 'local' });
  assert.equal(r.contribution, 4500000);
  assert.equal(r.interestContribution, 485625);
  assert.equal(r.maturity, 24928125);
  assert.equal(r.extraGain, 5284770);
  assert.equal(r.optionRatePct, 25);
});

test('4) 청년미래적금 일반형 8% → 만기 21,433,200원 · 5% → 20,550,750원 · 30만·7% → 12,683,430원', () => {
  const a = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 8, option: 'general' });
  assert.equal(a.maturity, 21433200);
  assert.equal(a.extraGain, 1555080);
  const b = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 5, option: 'general' });
  assert.equal(b.maturity, 20550750);
  assert.equal(b.totalInterest, 1470750);
  const c = C.calculateMaturity({ product: 'future', monthly: 300000, ratePct: 7, option: 'general' });
  assert.equal(c.principal, 10800000);
  assert.equal(c.monthlyContribution, 18000);
  assert.equal(c.contribution, 648000);
  assert.equal(c.maturity, 12683430);
});

test('5) 청년도약계좌 2,400만 이하·70만·6%·5년 → 만기 50,686,950원 · 기여금 1,980,000원', () => {
  const r = C.calculateMaturity({ product: 'leap', monthly: 700000, ratePct: 6, option: 'b2400' });
  assert.equal(r.months, 60);
  assert.equal(r.principal, 42000000);
  assert.equal(r.monthlyContribution, 33000);
  assert.equal(r.contribution, 1980000);
  assert.equal(r.interestPrincipal, 6405000);
  assert.equal(r.interestContribution, 301950);
  assert.equal(r.totalInterest, 6706950);
  assert.equal(r.maturity, 50686950);
  assert.equal(r.generalTax, 986370);
  assert.equal(r.extraGain, 3268320);
});

test('6) 청년도약계좌 3,600만 이하·70만·6% → 만기 50,410,350원 (국내 계산기 안내값과 동일)', () => {
  const r = C.calculateMaturity({ product: 'leap', monthly: 700000, ratePct: 6, option: 'b3600' });
  assert.equal(r.monthlyContribution, 29000);
  assert.equal(r.contribution, 1740000);
  assert.equal(r.totalInterest, 6670350);
  assert.equal(r.maturity, 50410350);
  assert.equal(r.generalTax, 986370);
  assert.equal(r.generalAfterTax, 47418630);
  assert.equal(r.extraGain, 2991720);
});

test('7) 청년도약계좌 4,800만 이하·70만·6% → 50,147,580원 · 6,000만 이하·50만·6% → 35,612,250원', () => {
  const a = C.calculateMaturity({ product: 'leap', monthly: 700000, ratePct: 6, option: 'b4800' });
  assert.equal(a.monthlyContribution, 25200);
  assert.equal(a.maturity, 50147580);
  const b = C.calculateMaturity({ product: 'leap', monthly: 500000, ratePct: 6, option: 'b6000' });
  assert.equal(b.monthlyContribution, 15000);
  assert.equal(b.contribution, 900000);
  assert.equal(b.maturity, 35612250);
});

test('8) 청년도약계좌 7,500만 이하(기여금 0)·70만·6% → 만기 48,405,000원 · 추가 이득은 절세액만', () => {
  const r = C.calculateMaturity({ product: 'leap', monthly: 700000, ratePct: 6, option: 'b7500' });
  assert.equal(r.monthlyContribution, 0);
  assert.equal(r.contribution, 0);
  assert.equal(r.interestContribution, 0);
  assert.equal(r.totalInterest, 6405000);
  assert.equal(r.maturity, 48405000);
  assert.equal(r.extraGain, 986370);
  assert.equal(r.extraGain, r.taxSaved);
});

test('9) 청년도약계좌 3,600만 이하·70만·5% → 49,298,625원', () => {
  const r = C.calculateMaturity({ product: 'leap', monthly: 700000, ratePct: 5, option: 'b3600' });
  assert.equal(r.interestPrincipal, 5337500);
  assert.equal(r.interestContribution, 221125);
  assert.equal(r.maturity, 49298625);
});

test('10) 월 한도 초과 입력: 청년미래적금 70만 → 50만으로 계산(capped) · 청년도약계좌 80만 → 70만', () => {
  const a = C.calculateMaturity({ product: 'future', monthly: 700000, ratePct: 7, option: 'general' });
  assert.equal(a.capped, true);
  assert.equal(a.monthly, 500000);
  assert.equal(a.monthlyInput, 700000);
  assert.equal(a.cap, 500000);
  assert.equal(a.maturity, 21139050);
  const b = C.calculateMaturity({ product: 'leap', monthly: 800000, ratePct: 6, option: 'b3600' });
  assert.equal(b.capped, true);
  assert.equal(b.monthly, 700000);
  assert.equal(b.maturity, 50410350);
});

test('11) 금리 0% → 이자 0원, 만기 = 원금 + 기여금, 세금 0원', () => {
  const r = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 0, option: 'general' });
  assert.equal(r.totalInterest, 0);
  assert.equal(r.maturity, 19080000);
  assert.equal(r.generalTax, 0);
  assert.equal(r.extraGain, 1080000);
  assert.equal(r.totalReturnPct, 6);
});

test('12) 잘못된 입력 방어: 월 납입액 0·음수, 금리 없음/30 초과 → null', () => {
  assert.equal(C.calculateMaturity({ product: 'future', monthly: 0, ratePct: 7, option: 'general' }), null);
  assert.equal(C.calculateMaturity({ product: 'future', monthly: -500000, ratePct: 7, option: 'general' }), null);
  assert.equal(C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: null, option: 'general' }), null);
  assert.equal(C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 31, option: 'general' }), null);
  assert.equal(C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: -1, option: 'general' }), null);
  assert.equal(C.calculateMaturity({}), null);
});

test('13) 알 수 없는 option은 기본값으로 보정 · product 미지정은 future', () => {
  const a = C.calculateMaturity({ product: 'future', monthly: 500000, ratePct: 7, option: 'nope' });
  assert.equal(a.optionKey, 'general');
  const b = C.calculateMaturity({ product: 'unknown', monthly: 500000, ratePct: 7, option: 'general' });
  assert.equal(b.product, 'future');
  const c = C.calculateMaturity({ product: 'leap', monthly: 700000, ratePct: 6, option: 'nope' });
  assert.equal(c.optionKey, 'b2400');
});

test('14) 세후 일반 적금 비교 항등식: 만기 − 일반 세후 = 기여금 + 기여금 이자 + 절세액', () => {
  [
    { product: 'future', monthly: 500000, ratePct: 7, option: 'prefer' },
    { product: 'leap', monthly: 700000, ratePct: 6, option: 'b4800' },
    { product: 'leap', monthly: 250000, ratePct: 4.2, option: 'b6000' }
  ].forEach(o => {
    const r = C.calculateMaturity(o);
    assert.equal(r.maturity - r.generalAfterTax, r.extraGain);
    assert.equal(r.extraGain, r.contribution + r.interestContribution + r.taxSaved);
    assert.equal(r.generalAfterTax, r.principal + r.interestPrincipal - r.generalTax);
    assert.equal(r.maturity, r.principal + r.contribution + r.totalInterest);
    assert.equal(r.totalInterest, r.interestPrincipal + r.interestContribution);
  });
});

/* ---------- 기준 중위소득 ---------- */
test('15) 2027년 기준 중위소득 1~7인 · 8인 이상(7인 + 1,023,464원 × 추가 인원)', () => {
  assert.equal(C.medianIncome(1), 2736042);
  assert.equal(C.medianIncome(4), 6929885);
  assert.equal(C.medianIncome(7), 10152665);
  assert.equal(C.medianIncome(8), 11176129);
  assert.equal(C.medianIncome(9), 12199593);
  assert.equal(C.medianIncome(0), null);
  assert.equal(C.medianIncome(13), null);
});

test('16) 중위소득 150%·200% 기준금액 (원 미만 반올림)', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => C.medianThreshold(n, 150)),
    [4104063, 6720968, 8577137, 10394828, 12094529, 13693802, 15228998]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => C.medianThreshold(n, 200)),
    [5472084, 8961290, 11436182, 13859770, 16126038, 18258402, 20305330]);
});

/* ---------- 가입 자격 체크 ---------- */
test('17) 만 나이 없음 → null(입력 대기)', () => {
  assert.equal(C.checkEligibility({}), null);
  assert.equal(C.checkEligibility({ ageYears: '' }), null);
});

test('18) 나이 요건: 만 19·34세 가능, 만 18·35세 불가', () => {
  assert.equal(C.checkEligibility({ ageYears: 18 }).status, 'blocked');
  assert.equal(C.checkEligibility({ ageYears: 19 }).status, 'ok');
  assert.equal(C.checkEligibility({ ageYears: 34 }).status, 'ok');
  const r = C.checkEligibility({ ageYears: 35 });
  assert.equal(r.status, 'blocked');
  assert.deepEqual(r.blockers, ['age']);
});

test('19) 병역 이행 기간: 최대 6년(72개월)까지 차감 — 만 35세·12개월 → 34세 가능, 만 36세·24개월 → 34세 가능', () => {
  assert.equal(C.checkEligibility({ ageYears: 35, militaryMonths: 12 }).effectiveAge, 34);
  assert.equal(C.checkEligibility({ ageYears: 35, militaryMonths: 12 }).status, 'ok');
  assert.equal(C.checkEligibility({ ageYears: 36, militaryMonths: 24 }).effectiveAge, 34);
  assert.equal(C.checkEligibility({ ageYears: 36, militaryMonths: 24 }).status, 'ok');
  const cap = C.checkEligibility({ ageYears: 40, militaryMonths: 100 });
  assert.equal(cap.militaryMonths, 72);
  assert.equal(cap.effectiveAge, 34);
  assert.equal(cap.status, 'ok');
  assert.equal(C.checkEligibility({ ageYears: 36, militaryMonths: 0 }).status, 'blocked');
});

test('20) 금융소득종합과세·청년도약계좌 중복 → 가입 불가, 사유 누적', () => {
  const f = C.checkEligibility({ ageYears: 25, financialIncomeSubject: true });
  assert.equal(f.status, 'blocked');
  assert.deepEqual(f.blockers, ['financial']);
  const l = C.checkEligibility({ ageYears: 25, hasLeapAccount: true });
  assert.equal(l.status, 'blocked');
  assert.deepEqual(l.blockers, ['leap']);
  const all = C.checkEligibility({ ageYears: 17, financialIncomeSubject: true, hasLeapAccount: true });
  assert.deepEqual(all.blockers, ['age', 'financial', 'leap']);
});

test('21) 일반형: 고용 형태 해당 없음 → 소득·가구소득 없이도 만 19~34세면 가입 가능·6%(108만 원)', () => {
  const r = C.checkEligibility({ ageYears: 25, employment: 'none' });
  assert.equal(r.status, 'ok');
  assert.equal(r.typeKey, 'general');
  assert.equal(r.typeRatePct, 6);
  assert.equal(r.estMonthlyAtCap, 30000);
  assert.equal(r.estTotalAtCap, 1080000);
  assert.equal(r.preferStatus, 'not_applicable');
});

test('22) 중소기업 재직자 우대형: 총급여 3,400만·3인 가구 월 600만(104.9%) → 우대형 15%(270만 원)', () => {
  const r = C.checkEligibility({
    ageYears: 30, employment: 'sme_worker', annualIncome: 34000000,
    householdSize: 3, householdMonthlyIncome: 6000000
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.preferStatus, 'eligible');
  assert.equal(r.typeKey, 'prefer');
  assert.equal(r.ratioPct, 104.9);
  assert.equal(r.median, 5718091);
  assert.equal(r.threshold150, 8577137);
  assert.equal(r.threshold200, 11436182);
  assert.equal(r.estMonthlyAtCap, 75000);
  assert.equal(r.estTotalAtCap, 2700000);
});

test('23) 비수도권 중소기업 재직자 → 지방 중소기업 25%(450만 원)', () => {
  const r = C.checkEligibility({
    ageYears: 30, employment: 'sme_worker', annualIncome: 34000000,
    householdSize: 3, householdMonthlyIncome: 6000000, nonCapitalArea: true
  });
  assert.equal(r.typeKey, 'local');
  assert.equal(r.typeRatePct, 25);
  assert.equal(r.estMonthlyAtCap, 125000);
  assert.equal(r.estTotalAtCap, 4500000);
});

test('24) 중소기업 재직자 우대형 요건 미충족(총급여 4,000만 또는 가구 157.4%) → 일반형 6%', () => {
  const a = C.checkEligibility({ ageYears: 30, employment: 'sme_worker', annualIncome: 40000000, householdSize: 3, householdMonthlyIncome: 6000000 });
  assert.equal(a.preferStatus, 'not_met');
  assert.equal(a.typeKey, 'general');
  const b = C.checkEligibility({ ageYears: 30, employment: 'sme_worker', annualIncome: 34000000, householdSize: 3, householdMonthlyIncome: 9000000 });
  assert.equal(b.ratioPct, 157.4);
  assert.equal(b.preferStatus, 'not_met');
  assert.equal(b.typeKey, 'general');
});

test('25) 우대형 판정에 소득·가구소득이 빠지면 pending(확인 필요), 유형은 일반형으로 가정', () => {
  const a = C.checkEligibility({ ageYears: 30, employment: 'sme_worker', householdSize: 3, householdMonthlyIncome: 6000000 });
  assert.equal(a.status, 'pending');
  assert.equal(a.preferStatus, 'unknown');
  assert.equal(a.typeKey, 'general');
  const b = C.checkEligibility({ ageYears: 30, employment: 'sme_worker', annualIncome: 34000000, householdSize: 3 });
  assert.equal(b.status, 'pending');
  assert.equal(b.ratioPct, null);
});

test('26) 중소기업 신규 취업자: 총급여 5,500만·4인 가구 187.6%(≤200%) → 우대형 / 202% → 일반형', () => {
  const a = C.checkEligibility({ ageYears: 27, employment: 'sme_new', annualIncome: 55000000, householdSize: 4, householdMonthlyIncome: 13000000 });
  assert.equal(a.ratioPct, 187.6);
  assert.equal(a.preferStatus, 'eligible');
  assert.equal(a.typeKey, 'prefer');
  const b = C.checkEligibility({ ageYears: 27, employment: 'sme_new', annualIncome: 55000000, householdSize: 4, householdMonthlyIncome: 14000000 });
  assert.equal(b.ratioPct, 202);
  assert.equal(b.preferStatus, 'not_met');
  assert.equal(b.typeKey, 'general');
});

test('27) 소상공인: 연매출 1억 원·2인 가구 133.9% → 우대형 / 1억 원 초과 → 일반형', () => {
  const a = C.checkEligibility({ ageYears: 33, employment: 'solo', annualIncome: 100000000, householdSize: 2, householdMonthlyIncome: 6000000 });
  assert.equal(a.ratioPct, 133.9);
  assert.equal(a.preferStatus, 'eligible');
  assert.equal(a.typeKey, 'prefer');
  const b = C.checkEligibility({ ageYears: 33, employment: 'solo', annualIncome: 100000001, householdSize: 2, householdMonthlyIncome: 6000000 });
  assert.equal(b.preferStatus, 'not_met');
  assert.equal(b.typeKey, 'general');
});

test('28) 가입 불가일 때도 예상 유형·기여금은 함께 돌려준다', () => {
  const r = C.checkEligibility({ ageYears: 25, financialIncomeSubject: true });
  assert.equal(r.status, 'blocked');
  assert.equal(r.typeKey, 'general');
  assert.equal(r.estTotalAtCap, 1080000);
});

/* ---------- 유입 경로 · CTA UTM ---------- */
test('29) ?ref=thread_0101 → threads/thread_0101 · 캠페인 youth_savings_2027', () => {
  const a = C.resolveAttribution('?ref=thread_0101', null);
  assert.equal(a.ref, 'thread_0101');
  assert.equal(a.source, 'threads');
  assert.equal(a.medium, 'thread_0101');
  assert.equal(a.campaign, 'youth_savings_2027');
});

test('30) utm_* 직접 지정이 있으면 그대로 사용 · 저장값 복원 · 없으면 direct/organic', () => {
  const a = C.resolveAttribution('?utm_source=insta&utm_medium=bio&utm_campaign=x', '{}');
  assert.equal(a.source, 'insta');
  assert.equal(a.medium, 'bio');
  assert.equal(a.campaign, 'x');
  const saved = JSON.stringify({ ref: 'kin', source: 'naver_kin', medium: 'answer', campaign: 'youth_savings_2027' });
  const b = C.resolveAttribution('', saved);
  assert.equal(b.ref, 'kin');
  assert.equal(b.source, 'naver_kin');
  assert.equal(b.medium, 'answer');
  const c = C.resolveAttribution('', 'not json');
  assert.equal(c.ref, '');
  assert.equal(c.source, 'direct');
  assert.equal(c.medium, 'organic');
  assert.equal(c.campaign, 'youth_savings_2027');
});

test('31) 알 수 없는 ref는 정제 후 source=ref · medium=referral', () => {
  const a = C.resolveAttribution('?ref=hello%20world!!', '{}');
  assert.equal(a.ref, 'hello_world');
  assert.equal(a.source, 'hello_world');
  assert.equal(a.medium, 'referral');
  assert.equal(C.cleanParam('<script>alert(1)</script>'), 'script_alert_1_script');
});

test('32) buildCtaUrl: 기존 링크에 utm 4종 자동 부착(utm_content={ID}_{위치})', () => {
  const url = C.buildCtaUrl('https://example.com/item', 't7', 'calc_result', { source: 'threads', medium: 'thread_0101', campaign: 'youth_savings_2027' });
  assert.equal(url, 'https://example.com/item?utm_source=threads&utm_medium=thread_0101&utm_campaign=youth_savings_2027&utm_content=t7_calc_result');
  const u2 = C.buildCtaUrl('https://example.com/item?x=1#top', 't7', '', null);
  assert.equal(u2, 'https://example.com/item?x=1&utm_source=direct&utm_medium=organic&utm_campaign=youth_savings_2027&utm_content=t7_cta#top');
});

/* ---------- 결과 ---------- */
for (const r of results) {
  if (r.ok) console.log('  ✓ ' + r.name);
  else console.log('  ✗ ' + r.name + '\n    ' + (r.err && r.err.message));
}
console.log('\n결과: ' + passed + '/' + (passed + failed) + ' 통과' + (failed ? ' · 실패 ' + failed : ''));
process.exit(failed ? 1 : 0);
