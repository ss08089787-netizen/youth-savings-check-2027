/* =========================================================
   2027 청년도약계좌·청년미래적금 만기 수령액 10초 계산기 — calc.js
   순수 계산 로직 (브라우저 + Node.js 공용, 의존성 0)
   기준일: 2027-01-01 확인 · 2027년 1월 시행 제도

   근거:
   · 조세특례제한법 제91조의25 (청년미래적금 비과세)
     — 법률 제22152호(2026.12.22. 공포, 2027.1.1. 시행): 소득요건 삭제,
       1명당 1계좌 · 납입한도 연 600만 원 이하 · 계약기간 3년,
       2028.12.31.까지 가입하는 경우 이자소득 비과세
     — 같은 법 시행령 제93조의11: 특별중도해지 사유
   · 조세특례제한법 제91조의22 (청년도약계좌 비과세)
     — 2025.12.31.까지 가입분 → 신규 가입 종료, 기존 가입자만 유지
   · 금융위원회 보도참고자료(2026.12.3.) 「청년미래적금 2차 가입기간 운영 결과」
     — 3차 모집 2027년 1분기 예정, 일반형 소득요건 폐지,
       우대형 기여금 15%, 지방 중소기업 25% 우대트랙 신설(세부 요건 공고 전)
   · 금융위원회 보도자료(2026.9.16. · 2026.9.30.) 청년미래적금 모집 안내
     — 만 19~34세(병역 최대 6년 미산입), 월 1,000원~50만 원, 3년,
       일반형 6% · 우대형 12%(2026년) → 2027년 15% · 지방 25%
   · 금융위원회 보도자료(2026.5.29.) 청년미래적금 금리
     — 3년 고정, 기본 5% + 기관별 우대 최대 2~3%p (최고 연 7~8%)
   · 금융위원회 보도자료(2024.12.26.) 「'25년 1월부터 청년도약계좌 기여금 확대」
     — 모든 소득구간 매칭한도 월 70만 원 확대, 확대구간 3.0%
   · 금융위원회 보도자료(2023.6.14. · 2023.3.8.) 청년도약계좌
     — 5년, 월 70만 원, 3년 고정 + 2년 변동, 이자소득 비과세
   · 보건복지부고시 제2026-157호(2026.7.29., 시행 2027.1.1.)
     — 2027년 기준 중위소득
   · 소득세법 · 지방세법 — 이자소득세 15.4%(소득세 14% + 지방소득세 1.4%)
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YouthCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var YEAR = 2027;
  var ASOF = '2027-01-01';
  var TAX_RATE = 0.154;                 // 일반 과세 이자소득세 15.4% (소득세 14% + 지방소득세 1.4%)

  /* ---------- 제도 기본 구조 ---------- */
  var PRODUCTS = {
    future: {
      key: 'future',
      name: '청년미래적금',
      shortName: '청년미래적금',
      months: 36,
      years: 3,
      cap: 500000,                     // 월 최대 50만 원
      annualCap: 6000000,              // 연 600만 원 이하 (조특법 §91의25)
      maxPrincipal: 18000000,
      stage: '2027년 3차 모집 예정 (2027년 1분기)'
    },
    leap: {
      key: 'leap',
      name: '청년도약계좌',
      shortName: '청년도약계좌',
      months: 60,
      years: 5,
      cap: 700000,                     // 월 최대 70만 원
      annualCap: 8400000,
      maxPrincipal: 42000000,
      stage: '신규 가입 종료(2025.12.31.) · 기존 가입자 유지'
    }
  };

  /* ---------- 청년미래적금 2027년 정부기여금 유형 ---------- */
  var FUTURE_TYPES = [
    { key: 'general', label: '일반형', ratePct: 6,  rate: 0.06, monthlyMax: 30000,  totalMax: 1080000,
      desc: '2027년부터 소득요건 없이 만 19~34세 청년 누구나' },
    { key: 'prefer',  label: '우대형', ratePct: 15, rate: 0.15, monthlyMax: 75000,  totalMax: 2700000,
      desc: '중소기업 재직·신규 취업자, 소상공인 (2026년 기준 요건 충족 시)' },
    { key: 'local',   label: '지방 중소기업 우대', ratePct: 25, rate: 0.25, monthlyMax: 125000, totalMax: 4500000,
      desc: '비수도권 중소기업 재직자 (세부 요건은 3차 공고 전)' }
  ];

  /* ---------- 청년도약계좌 정부기여금 소득구간 (2025.1. 납입분~) ---------- */
  var LEAP_BRACKETS = [
    { key: 'b2400', label: '총급여 2,400만 원 이하', short: '2,400만 이하', incomeLimit: 24000000,
      baseCap: 400000, baseRate: 0.060, monthlyMax: 33000, totalMax: 1980000 },
    { key: 'b3600', label: '총급여 2,400만 초과 ~ 3,600만 원 이하', short: '3,600만 이하', incomeLimit: 36000000,
      baseCap: 500000, baseRate: 0.046, monthlyMax: 29000, totalMax: 1740000 },
    { key: 'b4800', label: '총급여 3,600만 초과 ~ 4,800만 원 이하', short: '4,800만 이하', incomeLimit: 48000000,
      baseCap: 600000, baseRate: 0.037, monthlyMax: 25200, totalMax: 1512000 },
    { key: 'b6000', label: '총급여 4,800만 초과 ~ 6,000만 원 이하', short: '6,000만 이하', incomeLimit: 60000000,
      baseCap: 700000, baseRate: 0.030, monthlyMax: 21000, totalMax: 1260000 },
    { key: 'b7500', label: '총급여 6,000만 초과 ~ 7,500만 원 이하 (기여금 없음 · 비과세만)', short: '7,500만 이하', incomeLimit: 75000000,
      baseCap: 0, baseRate: 0, monthlyMax: 0, totalMax: 0, noContrib: true }
  ];
  var LEAP_EXTRA_RATE = 0.03;          // 매칭한도 초과 ~ 월 70만 원 구간 3.0%

  /* ---------- 2027년 기준 중위소득 (보건복지부고시 제2026-157호, 2027.1.1. 시행) ---------- */
  var MEDIAN_2027 = {
    1: 2736042, 2: 4480645, 3: 5718091, 4: 6929885,
    5: 8063019, 6: 9129201, 7: 10152665
  };
  var MEDIAN_8PLUS_STEP = 1023464;     // 8인 이상: 7인 + (7인 − 6인) × 추가 인원

  /* ---------- 청년미래적금 가입 자격 (2027년) ---------- */
  var AGE_MIN = 19;
  var AGE_MAX_EXCLUSIVE = 35;          // 만 19세 ~ 만 34세
  var MILITARY_MAX_MONTHS = 72;        // 병역 이행 기간 최대 6년 미산입
  var FIN_INCOME_LIMIT = 20000000;     // 금융소득종합과세 기준: 이자·배당 연 2,000만 원 초과
  var PREFER_RULES = {
    sme_worker: { incomeLimit: 36000000,  ratioLimit: 150, incomeLabel: '총급여 3,600만 원 이하', ratioLabel: '가구 중위소득 150% 이하' },
    sme_new:    { incomeLimit: 60000000,  ratioLimit: 200, incomeLabel: '총급여 6,000만 원 이하', ratioLabel: '가구 중위소득 200% 이하' },
    solo:       { incomeLimit: 100000000, ratioLimit: 150, incomeLabel: '연매출 1억 원 이하',     ratioLabel: '가구 중위소득 150% 이하' }
  };
  var EMPLOYMENT_LABELS = {
    none: '해당 없음 (대학생·무직·일반기업 등)',
    sme_new: '중소기업 신규 취업자',
    sme_worker: '중소기업 재직자',
    solo: '소상공인'
  };

  /* ---------- 공통 유틸 ---------- */
  function floorWon(x) { return Math.floor(x + 1e-6); }
  function roundWon(x) { return Math.round(x + 1e-6); }

  function toAmount(v) {
    var n = typeof v === 'number' ? v : Number(String(v === null || v === undefined ? '' : v).replace(/[^\d.\-]/g, ''));
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
  }

  /* 금리(%): 0 이상 30 이하. 빈 값·잘못된 값은 null */
  function toRate(v) {
    if (v === null || v === undefined) return null;
    var s = typeof v === 'number' ? String(v) : String(v).replace(/[^\d.\-]/g, '');
    if (String(s).trim() === '') return null;
    var n = Number(s);
    if (!isFinite(n) || n < 0 || n > 30) return null;
    return Math.round(n * 10000) / 10000;
  }

  function toAge(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(String(v).replace(/[^\d]/g, ''));
    if (!isFinite(n)) return null;
    n = Math.floor(n);
    if (n < 0 || n > 120) return null;
    return n;
  }

  function clampInt(v, min, max) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    n = Math.floor(n);
    if (n < min) n = min;
    if (n > max) n = max;
    return n;
  }

  function toHouseholdSize(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(String(v).replace(/[^\d]/g, ''));
    if (!isFinite(n)) return null;
    n = Math.floor(n);
    if (n < 1 || n > 12) return null;
    return n;
  }

  function findFutureType(key) {
    for (var i = 0; i < FUTURE_TYPES.length; i++) if (FUTURE_TYPES[i].key === key) return FUTURE_TYPES[i];
    return FUTURE_TYPES[0];
  }
  function findLeapBracket(key) {
    for (var i = 0; i < LEAP_BRACKETS.length; i++) if (LEAP_BRACKETS[i].key === key) return LEAP_BRACKETS[i];
    return LEAP_BRACKETS[0];
  }

  /* 월 정부기여금 (원, 원 미만 버림) */
  function monthlyContribution(product, optionKey, monthlyWon) {
    var monthly = Math.max(0, toAmount(monthlyWon));
    if (product === 'leap') {
      var br = findLeapBracket(optionKey);
      var eff = Math.min(monthly, PRODUCTS.leap.cap);
      if (br.noContrib || eff <= 0) return 0;
      var base = Math.min(eff, br.baseCap) * br.baseRate;
      var extra = Math.max(0, eff - br.baseCap) * LEAP_EXTRA_RATE;
      return floorWon(base + extra);
    }
    var ty = findFutureType(optionKey);
    var effF = Math.min(monthly, PRODUCTS.future.cap);
    return floorWon(effF * ty.rate);
  }

  /**
   * 만기 수령액·정부기여금 계산 (단리 적금, 매월 같은 금액 납입, 만기 일시 지급)
   *   이자 = 월 적립액 × 연이율 × n(n+1) ÷ 2 ÷ 12   (첫 달 납입분 n개월, 마지막 달 1개월)
   *   정부기여금에도 같은 금리의 이자가 붙고, 이자소득은 전액 비과세.
   * @param {object} o  { product: 'future'|'leap', monthly, ratePct, option }
   * @returns {object|null}
   */
  function calculateMaturity(o) {
    o = o || {};
    var product = o.product === 'leap' ? 'leap' : 'future';
    var P = PRODUCTS[product];
    var monthlyInput = toAmount(o.monthly);
    if (monthlyInput <= 0) return null;
    var ratePct = toRate(o.ratePct);
    if (ratePct === null) return null;

    var optionKey, optionLabel, optionRatePct;
    if (product === 'leap') {
      var br = findLeapBracket(o.option);
      optionKey = br.key; optionLabel = br.short;
      optionRatePct = null;
    } else {
      var ty = findFutureType(o.option);
      optionKey = ty.key; optionLabel = ty.label;
      optionRatePct = ty.ratePct;
    }

    var eff = Math.min(monthlyInput, P.cap);
    var capped = monthlyInput > P.cap;
    var n = P.months;
    var r = ratePct / 100;
    var interestFactor = n * (n + 1) / 2;          // 36개월 666 · 60개월 1,830

    var principal = eff * n;
    var monthlyContrib = monthlyContribution(product, optionKey, eff);
    var contribution = monthlyContrib * n;

    var interestPrincipal = floorWon(eff * r * interestFactor / 12);
    var interestContribution = floorWon(monthlyContrib * r * interestFactor / 12);
    var totalInterest = interestPrincipal + interestContribution;

    var maturity = principal + contribution + totalInterest;

    /* 같은 금리·같은 납입으로 일반 과세 적금(이자소득세 15.4%)에 넣었을 때와 비교 */
    var generalInterest = interestPrincipal;
    var generalTax = floorWon(generalInterest * TAX_RATE);
    var generalAfterTax = principal + generalInterest - generalTax;
    var extraGain = maturity - generalAfterTax;   // = 기여금 + 기여금 이자 + 절세액
    var taxSaved = generalTax;

    var totalReturnPct = principal > 0 ? Math.round((maturity - principal) / principal * 10000) / 100 : 0;

    return {
      product: product,
      productName: P.name,
      stage: P.stage,
      optionKey: optionKey,
      optionLabel: optionLabel,
      optionRatePct: optionRatePct,
      months: n,
      years: P.years,
      cap: P.cap,
      monthlyInput: monthlyInput,
      monthly: eff,
      capped: capped,
      ratePct: ratePct,
      principal: principal,
      monthlyContribution: monthlyContrib,
      contribution: contribution,
      interestPrincipal: interestPrincipal,
      interestContribution: interestContribution,
      totalInterest: totalInterest,
      maturity: maturity,
      taxRatePct: Math.round(TAX_RATE * 1000) / 10,
      generalInterest: generalInterest,
      generalTax: generalTax,
      generalAfterTax: generalAfterTax,
      extraGain: extraGain,
      taxSaved: taxSaved,
      totalReturnPct: totalReturnPct
    };
  }

  /* ---------- 2027년 기준 중위소득 ---------- */
  function medianIncome(size) {
    var n = toHouseholdSize(size);
    if (n === null) return null;
    if (n <= 7) return MEDIAN_2027[n];
    return MEDIAN_2027[7] + (n - 7) * MEDIAN_8PLUS_STEP;
  }
  /* 기준 중위소득 × pct% 금액 (원 미만 반올림) */
  function medianThreshold(size, pct) {
    var m = medianIncome(size);
    if (m === null) return null;
    return Math.round(m * pct / 100);
  }

  /**
   * 청년미래적금 2027년 3차 모집 가입 자격·유형 간이 체크
   * @param {object} o {
   *   ageYears, militaryMonths, financialIncomeSubject, hasLeapAccount,
   *   employment: 'none'|'sme_new'|'sme_worker'|'solo',
   *   annualIncome, householdSize, householdMonthlyIncome, nonCapitalArea
   * }
   * @returns {object|null}  ageYears 가 없으면 null
   */
  function checkEligibility(o) {
    o = o || {};
    var ageYears = toAge(o.ageYears);
    if (ageYears === null) return null;

    var mil = clampInt(o.militaryMonths, 0, MILITARY_MAX_MONTHS);
    var effectiveAge = Math.round((ageYears - mil / 12) * 100) / 100;
    var ageOk = effectiveAge >= AGE_MIN && effectiveAge < AGE_MAX_EXCLUSIVE;

    var financialSubject = o.financialIncomeSubject === true;
    var financialOk = !financialSubject;
    var hasLeapAccount = o.hasLeapAccount === true;
    var leapOk = !hasLeapAccount;

    var emp = Object.prototype.hasOwnProperty.call(EMPLOYMENT_LABELS, o.employment) ? o.employment : 'none';
    var annualIncome = toAmount(o.annualIncome);
    var hhSize = toHouseholdSize(o.householdSize);
    var hhIncome = toAmount(o.householdMonthlyIncome);
    var median = hhSize === null ? null : medianIncome(hhSize);
    var ratioPct = (median && hhIncome > 0) ? Math.round(hhIncome / median * 1000) / 10 : null;
    var threshold150 = hhSize === null ? null : medianThreshold(hhSize, 150);
    var threshold200 = hhSize === null ? null : medianThreshold(hhSize, 200);

    var preferRule = PREFER_RULES[emp] || null;
    var preferStatus = 'not_applicable';   // eligible | not_met | unknown | not_applicable
    var typeKey = 'general';
    if (preferRule) {
      if (annualIncome <= 0 || ratioPct === null) {
        preferStatus = 'unknown';
      } else if (annualIncome <= preferRule.incomeLimit && ratioPct <= preferRule.ratioLimit) {
        preferStatus = 'eligible';
        if (emp === 'sme_worker' && o.nonCapitalArea === true) typeKey = 'local';
        else typeKey = 'prefer';
      } else {
        preferStatus = 'not_met';
      }
    }
    var ty = findFutureType(typeKey);

    var blockers = [];
    if (!ageOk) blockers.push('age');
    if (!financialOk) blockers.push('financial');
    if (!leapOk) blockers.push('leap');

    var status;
    if (blockers.length) status = 'blocked';
    else if (preferStatus === 'unknown') status = 'pending';
    else status = 'ok';

    return {
      status: status,
      blockers: blockers,
      ageYears: ageYears,
      militaryMonths: mil,
      effectiveAge: effectiveAge,
      ageOk: ageOk,
      financialSubject: financialSubject,
      financialOk: financialOk,
      hasLeapAccount: hasLeapAccount,
      leapOk: leapOk,
      employment: emp,
      employmentLabel: EMPLOYMENT_LABELS[emp],
      annualIncome: annualIncome,
      householdSize: hhSize,
      householdMonthlyIncome: hhIncome,
      median: median,
      ratioPct: ratioPct,
      threshold150: threshold150,
      threshold200: threshold200,
      preferRule: preferRule,
      preferStatus: preferStatus,
      nonCapitalArea: o.nonCapitalArea === true,
      typeKey: typeKey,
      typeLabel: ty.label,
      typeRatePct: ty.ratePct,
      typeMonthlyMax: ty.monthlyMax,
      typeTotalMax: ty.totalMax,
      /* 월 50만 원 × 36개월 납입 시 예상 정부기여금 */
      estMonthlyAtCap: monthlyContribution('future', typeKey, PRODUCTS.future.cap),
      estTotalAtCap: monthlyContribution('future', typeKey, PRODUCTS.future.cap) * PRODUCTS.future.months
    };
  }

  /* =========================================================
     유입 경로(?ref=·utm_*) → CTA 링크 UTM 자동 부착
     개인정보 수집 0 · 서버 전송 없음 · sessionStorage에만 임시 저장
     (현재 7호는 맞춤 매칭된 외부 CTA가 없어 data-cta 앵커는 0개다.)
     ========================================================= */
  var ATTR_CAMPAIGN = 'youth_savings_2027';
  var REF_MAP = {
    thread_0101:  { source: 'threads', medium: 'thread_0101' },
    thread_youth: { source: 'threads', medium: 'thread_youth' },
    threads:      { source: 'threads', medium: 'organic' },
    threads_bio:  { source: 'threads', medium: 'bio' },
    kin:          { source: 'naver_kin', medium: 'answer' },
    kin_0102:     { source: 'naver_kin', medium: 'answer_0102' },
    slack:        { source: 'slack', medium: 'internal' }
  };

  function cleanParam(v, max) {
    if (!v) return '';
    v = String(v).trim().toLowerCase().replace(/[^a-z0-9_\-]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
    return v.slice(0, max || 40);
  }

  function parseSearch(search) {
    var out = {};
    var s = String(search || '');
    if (s.charAt(0) === '?') s = s.slice(1);
    if (!s) return out;
    s.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i === -1 ? kv : kv.slice(0, i);
      var v = i === -1 ? '' : kv.slice(i + 1);
      try { k = decodeURIComponent(k.replace(/\+/g, ' ')); v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { /* noop */ }
      out[k] = v;
    });
    return out;
  }

  /* URL 검색어·저장값(JSON)에서 유입 속성 결정 (순수 함수) */
  function resolveAttribution(search, savedJson) {
    var q = parseSearch(search);
    var ref = cleanParam(q.ref, 40);
    var us = cleanParam(q.utm_source, 40);
    var um = cleanParam(q.utm_medium, 40);
    var uc = cleanParam(q.utm_campaign, 40);
    if (ref || us || um || uc) {
      var mapped = ref && REF_MAP[ref] ? REF_MAP[ref] : null;
      return {
        ref: ref,
        source: us || (mapped ? mapped.source : (ref || 'direct')),
        medium: um || (mapped ? mapped.medium : (ref ? 'referral' : 'organic')),
        campaign: uc || ATTR_CAMPAIGN
      };
    }
    if (savedJson) {
      try {
        var saved = typeof savedJson === 'string' ? JSON.parse(savedJson) : savedJson;
        if (saved && (saved.ref || saved.source)) {
          return {
            ref: cleanParam(saved.ref, 40),
            source: cleanParam(saved.source, 40) || 'direct',
            medium: cleanParam(saved.medium, 40) || 'organic',
            campaign: cleanParam(saved.campaign, 40) || ATTR_CAMPAIGN
          };
        }
      } catch (e) { /* noop */ }
    }
    return { ref: '', source: 'direct', medium: 'organic', campaign: ATTR_CAMPAIGN };
  }

  function buildCtaUrl(href, id, place, attr) {
    var cid = cleanParam(id, 20);
    var plc = cleanParam(place, 20) || 'cta';
    var a = attr || { source: 'direct', medium: 'organic', campaign: ATTR_CAMPAIGN };
    var raw = String(href || '');
    var hashIdx = raw.indexOf('#');
    var hash = hashIdx === -1 ? '' : raw.slice(hashIdx);
    var base = hashIdx === -1 ? raw : raw.slice(0, hashIdx);
    var sep = base.indexOf('?') === -1 ? '?' : '&';
    return base + sep +
      'utm_source=' + encodeURIComponent(a.source) +
      '&utm_medium=' + encodeURIComponent(a.medium) +
      '&utm_campaign=' + encodeURIComponent(a.campaign) +
      '&utm_content=' + encodeURIComponent(cid + '_' + plc) + hash;
  }

  return {
    YEAR: YEAR,
    ASOF: ASOF,
    TAX_RATE: TAX_RATE,
    PRODUCTS: PRODUCTS,
    FUTURE_TYPES: FUTURE_TYPES,
    LEAP_BRACKETS: LEAP_BRACKETS,
    LEAP_EXTRA_RATE: LEAP_EXTRA_RATE,
    MEDIAN_2027: MEDIAN_2027,
    MEDIAN_8PLUS_STEP: MEDIAN_8PLUS_STEP,
    AGE_MIN: AGE_MIN,
    AGE_MAX_EXCLUSIVE: AGE_MAX_EXCLUSIVE,
    MILITARY_MAX_MONTHS: MILITARY_MAX_MONTHS,
    FIN_INCOME_LIMIT: FIN_INCOME_LIMIT,
    PREFER_RULES: PREFER_RULES,
    EMPLOYMENT_LABELS: EMPLOYMENT_LABELS,
    ATTR_CAMPAIGN: ATTR_CAMPAIGN,
    floorWon: floorWon,
    roundWon: roundWon,
    toAmount: toAmount,
    toRate: toRate,
    toAge: toAge,
    toHouseholdSize: toHouseholdSize,
    findFutureType: findFutureType,
    findLeapBracket: findLeapBracket,
    monthlyContribution: monthlyContribution,
    calculateMaturity: calculateMaturity,
    medianIncome: medianIncome,
    medianThreshold: medianThreshold,
    checkEligibility: checkEligibility,
    cleanParam: cleanParam,
    parseSearch: parseSearch,
    resolveAttribution: resolveAttribution,
    buildCtaUrl: buildCtaUrl
  };
});
