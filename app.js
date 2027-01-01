/* =========================================================
   2027 청년도약계좌·청년미래적금 만기 수령액 10초 계산기 — app.js
   순수 브라우저 계산. 서버 전송·개인정보 수집 없음.
   계산 로직은 calc.js(window.YouthCalc)에 분리.
   기준(2027-01-01 확인):
   · 조세특례제한법 제91조의25(법률 제22152호, 2027.1.1. 시행) · 제91조의22
   · 금융위원회 보도참고자료(2026.12.3.) · 보도자료(2026.9.16.·9.30., 2026.5.29., 2024.12.26.)
   · 보건복지부고시 제2026-157호(2027년 기준 중위소득)
   ========================================================= */
(function () {
  'use strict';

  var CALC = window.YouthCalc;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var SITE_URL = 'https://ss08089787-netizen.github.io/youth-savings-check-2027/';
  var STORE_KEY = 'youth2027-theme';
  var ATTR_KEY = 'youth2027-attr-v1';

  /* ---------- formatting ---------- */
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function won(n) { return fmt(n) + '원'; }
  /* 500,000 → 50만 원, 18,000,000 → 1,800만 원, 21,139,050 → 2,114만 원(반올림) */
  function manwon(n) {
    n = Math.round(Number(n) || 0);
    if (n === 0) return '0원';
    var eok = Math.floor(n / 100000000);
    var man = Math.floor((n % 100000000) / 10000);
    var rest = n % 10000;
    if (rest !== 0) return won(n);
    var parts = [];
    if (eok > 0) parts.push(eok + '억');
    if (man > 0) parts.push(fmt(man) + '만');
    return parts.join(' ') + ' 원';
  }
  function manwonRound(n) { return manwon(Math.round((Number(n) || 0) / 10000) * 10000); }
  function pct1(x) { return (Math.round((Number(x) || 0) * 10) / 10).toFixed(1); }
  function ageText(x) {
    var v = Math.round((Number(x) || 0) * 100) / 100;
    return (Math.round(v * 10) / 10).toString();
  }

  /* ---------- inputs ---------- */
  function setupAmount(input, maxDigits) {
    if (!input) return;
    maxDigits = maxDigits || 12;
    input.dataset.value = '';
    function format() {
      var raw = input.value;
      var caret = input.selectionStart;
      if (caret === null || caret === undefined) caret = raw.length;
      var digitsBefore = raw.slice(0, caret).replace(/[^\d]/g, '').length;
      var digits = raw.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, maxDigits);
      input.dataset.value = digits;
      var formatted = digits ? Number(digits).toLocaleString('ko-KR') : '';
      input.value = formatted;
      if (document.activeElement === input) {
        var seen = 0, pos = formatted.length;
        if (digitsBefore === 0) pos = 0;
        else {
          for (var i = 0; i < formatted.length; i++) {
            if (formatted.charCodeAt(i) >= 48 && formatted.charCodeAt(i) <= 57) seen++;
            if (seen >= digitsBefore) { pos = i + 1; break; }
          }
        }
        try { input.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
      }
    }
    input.addEventListener('input', format);
    input.addEventListener('blur', format);
    input.setAmount = function (n) {
      var v = Math.max(0, Math.round(Number(n) || 0));
      var digits = v ? String(v).slice(0, maxDigits) : '';
      input.dataset.value = digits;
      input.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
    };
    input.getAmount = function () { return Number(input.dataset.value || 0); };
  }

  /* 금리 입력: 숫자와 소수점 하나, 정수 2자리·소수 2자리까지 */
  function setupRate(input) {
    if (!input) return;
    input.dataset.value = '';
    function clean() {
      var s = input.value.replace(/[^\d.]/g, '');
      var first = s.indexOf('.');
      if (first !== -1) s = s.slice(0, first + 1) + s.slice(first + 1).replace(/\./g, '');
      var parts = s.split('.');
      var intPart = (parts[0] || '').replace(/^0+(?=\d)/, '').slice(0, 2);
      var out = intPart;
      if (parts.length > 1) out = (intPart || '0') + '.' + parts[1].slice(0, 2);
      if (out === '.') out = '0.';
      input.dataset.value = out;
      input.value = out;
    }
    input.addEventListener('input', clean);
    input.addEventListener('blur', function () {
      if (input.dataset.value === '0.' || input.dataset.value === '.') { input.dataset.value = '0'; input.value = '0'; }
      if ((input.dataset.value || '').slice(-1) === '.') { input.dataset.value = input.dataset.value.slice(0, -1); input.value = input.dataset.value; }
    });
    input.setRate = function (n) { var v = String(n); input.dataset.value = v; input.value = v; };
    input.getRate = function () {
      var v = input.dataset.value;
      if (v === '' || v === undefined || v === null || v === '.') return null;
      var num = Number(v);
      return isFinite(num) ? num : null;
    };
  }

  /* 정수 입력 (만 나이·병역 개월) */
  function setupInt(input, maxDigits) {
    if (!input) return;
    maxDigits = maxDigits || 3;
    input.dataset.value = '';
    function clean() {
      var digits = input.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, maxDigits);
      input.dataset.value = digits;
      input.value = digits;
    }
    input.addEventListener('input', clean);
    input.addEventListener('blur', clean);
    input.setInt = function (n) {
      var v = Math.max(0, Math.floor(Number(n) || 0));
      input.dataset.value = v ? String(v) : '';
      input.value = v ? String(v) : '';
    };
    input.getInt = function () {
      var v = input.dataset.value;
      if (v === '' || v === undefined || v === null) return null;
      return Number(v);
    };
  }

  /* ---------- 유입 경로 구분(개인정보 수집 0 · 서버 전송 없음) ----------
     ?ref=thread_0101 같은 값이 붙은 링크로 들어오면 data-cta가 붙은 외부 CTA 링크에
     utm_source / utm_medium / utm_campaign / utm_content 를 자동으로 붙인다.
     (현재 7호는 맞춤 매칭된 외부 CTA가 없어 data-cta 앵커는 0개다.)
     값은 이 브라우저의 sessionStorage에만 임시로 남고 어디로도 보내지 않는다. */
  function loadAttr() {
    var saved = null;
    try { saved = sessionStorage.getItem(ATTR_KEY); } catch (e) { saved = null; }
    var attr = CALC.resolveAttribution(window.location.search, saved);
    if (window.location.search) {
      try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr)); } catch (e) { /* noop */ }
    }
    return attr;
  }

  function applyCtaAttribution() {
    var attr = loadAttr();
    $$('a[data-cta]').forEach(function (a) {
      var id = a.getAttribute('data-cta');
      var place = a.getAttribute('data-cta-place') || 'cta';
      a.href = CALC.buildCtaUrl(a.getAttribute('href'), id, place, attr);
      a.setAttribute('data-cta-ref', attr.ref || 'direct');
    });
    document.documentElement.setAttribute('data-cta-ref', attr.ref || 'direct');
    document.documentElement.setAttribute('data-cta-source', attr.source);
  }

  /* ---------- theme ---------- */
  var themeToggle = $('#themeToggle');
  function updateThemeBtn() {
    if (!themeToggle) return;
    var dark = document.documentElement.dataset.theme === 'dark';
    themeToggle.setAttribute('aria-label', dark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
    themeToggle.setAttribute('title', dark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(STORE_KEY); } catch (e) { saved = null; }
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = (saved === 'dark' || saved === 'light') ? saved : (prefersDark ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    updateThemeBtn();
    if (themeToggle) {
      themeToggle.addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(STORE_KEY, next); } catch (e) { /* noop */ }
        updateThemeBtn();
      });
    }
  }

  /* ---------- tabs ---------- */
  var tabCalc = $('#tab-calc');
  var tabElig = $('#tab-elig');
  var panelCalc = $('#panel-calc');
  var panelElig = $('#panel-elig');
  function selectTab(index) {
    var tabs = [tabCalc, tabElig];
    var panels = [panelCalc, panelElig];
    tabs.forEach(function (t, i) {
      if (!t) return;
      var on = i === index;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (panels[i]) panels[i].hidden = !on;
    });
  }
  function initTabs() {
    var tabs = [tabCalc, tabElig];
    tabs.forEach(function (t, i) {
      if (!t) return;
      t.addEventListener('click', function () { selectTab(i); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
          selectTab(next);
          tabs[next].focus();
        }
      });
    });
  }

  function checkedValue(radios) {
    var c = radios.filter(function (x) { return x.checked; })[0];
    return c ? c.value : '';
  }

  /* =========================================================
     TAB 1 — 만기 수령액·정부기여금 계산
     ========================================================= */
  var cEls = {
    products: $$('input[name="product"]'),
    futureTypes: $$('input[name="futureType"]'),
    monthly: $('#cMonthly'), rate: $('#cRate'),
    futureField: $('#fieldFutureType'), leapField: $('#fieldLeapBracket'), leapBracket: $('#cLeapBracket'),
    badge: $('#calcBadge'), amount: $('#calcAmount'), sub: $('#calcSub'), pills: $('#calcPills'),
    comp: $('#calcComp'), compBar: $('#calcCompBar'),
    segPrincipal: $('#compPrincipal'), segContrib: $('#compContrib'), segInterest: $('#compInterest'), legend: $('#calcLegend'),
    hint: $('#calcHint'), copyBtn: $('#calcCopyBtn'), copyMsg: $('#calcCopyMsg'),
    b1Product: $('#b1Product'), b1Term: $('#b1Term'), b1Monthly: $('#b1Monthly'), b1MonthlyNote: $('#b1MonthlyNote'),
    b1Rate: $('#b1Rate'), b1Principal: $('#b1Principal'), b1ContribRate: $('#b1ContribRate'),
    b1MonthlyContrib: $('#b1MonthlyContrib'), b1Contrib: $('#b1Contrib'),
    b1InterestPrincipal: $('#b1InterestPrincipal'), b1InterestContrib: $('#b1InterestContrib'), b1Interest: $('#b1Interest'),
    b1Total: $('#b1Total'), b1Tax: $('#b1Tax'), b1GeneralAfter: $('#b1GeneralAfter'), b1Extra: $('#b1Extra')
  };
  var lastCalc = null;

  function calcInput() {
    var product = checkedValue(cEls.products) || 'future';
    var option = product === 'leap' ? cEls.leapBracket.value : (checkedValue(cEls.futureTypes) || 'general');
    return { product: product, monthly: cEls.monthly.getAmount(), ratePct: cEls.rate.getRate(), option: option };
  }

  function setCalcHint(tone, text) {
    if (!cEls.hint) return;
    if (!tone && !text) { cEls.hint.hidden = true; return; }
    cEls.hint.hidden = false;
    cEls.hint.className = 'hintbox' + (tone ? ' ' + tone : '');
    cEls.hint.textContent = text;
  }

  function resetCalc() {
    if (!cEls.badge) return;
    cEls.badge.textContent = '입력 대기';
    cEls.badge.className = 'badge badge-idle';
    cEls.amount.textContent = '—';
    cEls.amount.className = 'result-amount is-idle';
    cEls.sub.textContent = '월 납입액과 연 금리를 넣으면 만기 수령액과 정부기여금을 계산해요.';
    cEls.pills.hidden = true;
    cEls.pills.innerHTML = '';
    cEls.comp.hidden = true;
    ['b1Product', 'b1Term', 'b1Monthly', 'b1Rate', 'b1Principal', 'b1MonthlyContrib', 'b1Contrib',
      'b1InterestPrincipal', 'b1InterestContrib', 'b1Interest', 'b1Total', 'b1Tax', 'b1GeneralAfter', 'b1Extra'].forEach(function (k) {
      if (cEls[k]) cEls[k].textContent = '—';
    });
    cEls.b1MonthlyNote.textContent = '';
    cEls.b1ContribRate.textContent = '';
    cEls.hint.hidden = true;
    lastCalc = null;
  }

  function recalcCalc() {
    if (!cEls.monthly || !CALC) return;
    var input = calcInput();
    cEls.futureField.hidden = input.product !== 'future';
    cEls.leapField.hidden = input.product !== 'leap';

    var r = CALC.calculateMaturity(input);
    if (!r) { resetCalc(); return; }
    lastCalc = r;

    var isFuture = r.product === 'future';
    var rateTxt = r.ratePct + '%';

    /* --- badge / amount / sub --- */
    cEls.badge.textContent = r.productName + ' · ' + r.optionLabel;
    cEls.badge.className = 'badge badge-normal';
    cEls.amount.className = 'result-amount is-good';
    cEls.amount.textContent = won(r.maturity);
    cEls.sub.innerHTML = '원금 <strong>' + manwonRound(r.principal) + '</strong> + 정부기여금 <strong>' + manwonRound(r.contribution) +
      '</strong> + 비과세 이자 <strong>' + won(r.totalInterest) + '</strong> → ' + r.years + '년 수익률 <strong>' + pct1(r.totalReturnPct) + '%</strong>';

    /* --- pills --- */
    var pills = [];
    pills.push({ text: r.productName, cls: '' });
    pills.push({ text: '만기 ' + r.years + '년', cls: '' });
    pills.push({ text: '기여금 ' + manwonRound(r.contribution), cls: '' });
    pills.push({ text: '비과세 이자 ' + manwonRound(r.totalInterest), cls: '' });
    pills.push({ text: '일반 적금 대비 +' + manwonRound(r.extraGain), cls: 'is-good' });
    if (r.capped) pills.push({ text: '월 한도 ' + manwon(r.cap) + ' 적용', cls: 'is-warn' });
    cEls.pills.hidden = false;
    cEls.pills.innerHTML = pills.map(function (p) {
      return '<span class="pill ' + p.cls + '">' + p.text + '</span>';
    }).join('');

    /* --- 구성 바 --- */
    var pp = r.principal / r.maturity * 100;
    var pc = r.contribution / r.maturity * 100;
    var pi = r.totalInterest / r.maturity * 100;
    cEls.segPrincipal.style.width = pp.toFixed(2) + '%';
    cEls.segContrib.style.width = pc.toFixed(2) + '%';
    cEls.segInterest.style.width = pi.toFixed(2) + '%';
    cEls.legend.innerHTML = '<b>원금</b> ' + manwonRound(r.principal) + ' (' + pct1(pp) + '%) · <b>정부기여금</b> ' +
      manwonRound(r.contribution) + ' (' + pct1(pc) + '%) · <b>이자</b> ' + won(r.totalInterest) + ' (' + pct1(pi) + '%)';
    cEls.comp.hidden = false;

    /* --- breakdown --- */
    cEls.b1Product.textContent = r.productName + (isFuture ? ' (2027년 3차 기준)' : ' (기존 가입자)');
    cEls.b1Term.textContent = r.years + '년 (' + r.months + '개월)';
    cEls.b1Monthly.textContent = won(r.monthly);
    cEls.b1MonthlyNote.textContent = r.capped ? '한도 적용 · 입력 ' + won(r.monthlyInput) : '한도 이내';
    cEls.b1Rate.textContent = rateTxt;
    cEls.b1Principal.textContent = won(r.principal);
    if (isFuture) {
      cEls.b1ContribRate.textContent = '납입액의 ' + r.optionRatePct + '%';
    } else if (r.monthlyContribution > 0) {
      cEls.b1ContribRate.textContent = '실효 ' + (Math.round(r.monthlyContribution / r.monthly * 10000) / 100) + '%';
    } else {
      cEls.b1ContribRate.textContent = '기여금 없음 (비과세만)';
    }
    cEls.b1MonthlyContrib.textContent = won(r.monthlyContribution);
    cEls.b1Contrib.textContent = won(r.contribution);
    cEls.b1InterestPrincipal.textContent = won(r.interestPrincipal);
    cEls.b1InterestContrib.textContent = won(r.interestContribution);
    cEls.b1Interest.textContent = won(r.totalInterest);
    cEls.b1Total.textContent = won(r.maturity);
    cEls.b1Tax.textContent = won(r.generalTax);
    cEls.b1GeneralAfter.textContent = won(r.generalAfterTax);
    cEls.b1Extra.textContent = won(r.extraGain);

    /* --- hint --- */
    var text = '';
    var tone = 'good';
    if (r.capped) {
      text += '월 납입 한도(' + won(r.cap) + ')를 넘어 한도까지만 계산했어요. ';
      tone = 'warn';
    }
    if (isFuture) {
      text += '청년미래적금 2027년 3차 모집 기준이에요. 일반형은 소득요건 없이 6%, 우대형 15%·지방 중소기업 25%는 2026년 우대형 요건을 갖춘 경우예요(세부 요건은 3차 공고 전). 3차 금리도 공고에서 확정돼요.';
    } else {
      text += '청년도약계좌는 2025년 12월 31일 신규 가입이 끝났어요. 기존 가입자는 5년 만기까지 정부기여금과 비과세를 유지하고, 가입 후 3년 고정금리 뒤 2년은 변동금리예요.';
      if (r.monthlyContribution === 0) {
        text += ' 이 소득구간(총급여 6,000만 원 초과~7,500만 원 이하)은 정부기여금 없이 이자소득 비과세만 적용돼요.';
        tone = 'warn';
      }
    }
    text += ' 같은 금리·같은 납입의 일반 과세 적금(이자소득세 15.4%)보다 ' + won(r.extraGain) + ' 더 받아요.';
    setCalcHint(tone, text);
  }

  function buildCalcCopy() {
    if (!lastCalc) return null;
    var r = lastCalc;
    var isFuture = r.product === 'future';
    var lines = [
      '[2027 청년도약계좌·청년미래적금 만기 수령액 10초 계산기 — 만기 수령액·정부기여금]',
      '· 기준: 2027년 1월 · ' + (isFuture ? '청년미래적금 3차 모집 예정(2027년 1분기)' : '청년도약계좌 기존 가입자'),
      '· 제도: ' + r.productName + ' · ' + r.optionLabel + (isFuture ? ' (기여금 ' + r.optionRatePct + '%)' : '') + ' · ' + r.years + '년(' + r.months + '개월)',
      '· 월 납입액: ' + won(r.monthly) + (r.capped ? ' (한도 적용, 입력 ' + won(r.monthlyInput) + ')' : '') + ' / 적용 연 금리: ' + r.ratePct + '% (단리·만기 일시 가정)',
      '· 본인 납입 원금: ' + won(r.principal),
      '· 정부기여금: 월 ' + won(r.monthlyContribution) + ' × ' + r.months + '개월 = ' + won(r.contribution),
      '· 비과세 이자: ' + won(r.totalInterest) + ' (원금 이자 ' + won(r.interestPrincipal) + ' + 기여금 이자 ' + won(r.interestContribution) + ')',
      '· 만기 예상 수령액: ' + won(r.maturity) + ' (' + r.years + '년 수익률 ' + pct1(r.totalReturnPct) + '%)',
      '· 일반 과세 적금(이자소득세 15.4%) 세후 ' + won(r.generalAfterTax) + ' → 추가 이득 ' + won(r.extraGain) + ' (절세 ' + won(r.taxSaved) + ' 포함)',
      '· 참고용 추정 · 실제 금액은 가입 기관 약정·유지심사·우대조건에 따라 달라짐',
      SITE_URL
    ];
    return lines.join('\n');
  }

  /* =========================================================
     TAB 2 — 가입 자격·조건 간이 체크
     ========================================================= */
  var eEls = {
    age: $('#eAge'), military: $('#eMilitary'),
    financials: $$('input[name="eFinancial"]'), leaps: $$('input[name="eLeap"]'),
    employment: $('#eEmployment'), income: $('#eIncome'),
    incomeLabelText: $('#eIncomeLabelText'), incomeUnit: $('#eIncomeUnit'),
    workerAreaWrap: $('#eWorkerAreaWrap'), nonCapital: $('#eNonCapital'),
    householdSize: $('#eHouseholdSize'), householdIncome: $('#eHouseholdIncome'),
    badge: $('#eligBadge'), value: $('#eligValue'), sub: $('#eligSub'), pills: $('#eligPills'),
    hint: $('#eligHint'), copyBtn: $('#eligCopyBtn'), copyMsg: $('#eligCopyMsg'),
    b2Age: $('#b2Age'), b2Military: $('#b2Military'), b2Financial: $('#b2Financial'), b2Leap: $('#b2Leap'),
    b2Employment: $('#b2Employment'), b2Income: $('#b2Income'), b2IncomeNote: $('#b2IncomeNote'),
    b2Household: $('#b2Household'), b2Ratio: $('#b2Ratio'), b2RatioNote: $('#b2RatioNote'),
    b2Threshold: $('#b2Threshold'), b2Type: $('#b2Type'), b2Total: $('#b2Total')
  };
  var lastElig = null;

  function eligInput() {
    return {
      ageYears: eEls.age.getInt(),
      militaryMonths: eEls.military.getInt() || 0,
      financialIncomeSubject: (checkedValue(eEls.financials) || 'no') === 'yes',
      hasLeapAccount: (checkedValue(eEls.leaps) || 'no') === 'yes',
      employment: eEls.employment.value,
      annualIncome: eEls.income.getAmount(),
      householdSize: Number(eEls.householdSize.value),
      householdMonthlyIncome: eEls.householdIncome.getAmount(),
      nonCapitalArea: eEls.nonCapital.checked
    };
  }

  function setEligHint(tone, text) {
    if (!eEls.hint) return;
    if (!tone && !text) { eEls.hint.hidden = true; return; }
    eEls.hint.hidden = false;
    eEls.hint.className = 'hintbox' + (tone ? ' ' + tone : '');
    eEls.hint.textContent = text;
  }

  function resetElig() {
    if (!eEls.badge) return;
    eEls.badge.textContent = '입력 대기';
    eEls.badge.className = 'badge badge-idle';
    eEls.value.textContent = '—';
    eEls.value.className = 'result-amount is-idle';
    eEls.sub.textContent = '만 나이를 넣으면 가입 가능 여부와 예상 기여금 유형을 바로 확인해요.';
    eEls.pills.hidden = true;
    eEls.pills.innerHTML = '';
    ['b2Age', 'b2Military', 'b2Financial', 'b2Leap', 'b2Employment', 'b2Income', 'b2Household', 'b2Ratio', 'b2Threshold', 'b2Type', 'b2Total'].forEach(function (k) {
      if (eEls[k]) eEls[k].textContent = '—';
    });
    eEls.b2IncomeNote.textContent = '';
    eEls.b2RatioNote.textContent = '';
    eEls.hint.hidden = true;
    lastElig = null;
  }

  function recalcElig() {
    if (!eEls.age || !CALC) return;
    var input = eligInput();

    /* 고용 형태에 따른 표시 전환 */
    var emp = input.employment;
    eEls.workerAreaWrap.hidden = emp !== 'sme_worker';
    if (emp === 'solo') { eEls.incomeLabelText.textContent = '연매출'; eEls.incomeUnit.textContent = '세전 · 원'; }
    else if (emp === 'none') { eEls.incomeLabelText.textContent = '연 총급여 (선택)'; eEls.incomeUnit.textContent = '세전 · 원'; }
    else { eEls.incomeLabelText.textContent = '연 총급여'; eEls.incomeUnit.textContent = '세전 · 원'; }

    var r = CALC.checkEligibility(input);
    if (!r) { resetElig(); return; }
    lastElig = r;

    var typeRate = r.typeRatePct;
    var typeName = r.typeLabel + ' ' + typeRate + '%';

    /* --- badge / value / sub --- */
    if (r.status === 'blocked') {
      var first = r.blockers[0];
      eEls.badge.textContent = '가입 불가';
      eEls.badge.className = 'badge badge-bad';
      eEls.value.className = 'result-amount is-bad';
      eEls.value.textContent = first === 'age' ? '나이 요건 미충족' : first === 'financial' ? '금융소득종합과세 대상' : '청년도약계좌 중복';
      var reasons = [];
      if (r.blockers.indexOf('age') !== -1) reasons.push('만 ' + r.ageYears + '세(병역 차감 후 ' + ageText(r.effectiveAge) + '세)는 만 19~34세 밖이에요');
      if (r.blockers.indexOf('financial') !== -1) reasons.push('직전 3개년도 중 1회 이상 금융소득종합과세 대상자(이자·배당 연 2,000만 원 초과)');
      if (r.blockers.indexOf('leap') !== -1) reasons.push('청년도약계좌와 중복 가입 불가');
      eEls.sub.innerHTML = '청년미래적금 가입 요건에 해당하지 않아요: ' + reasons.join(' · ');
    } else if (r.status === 'pending') {
      eEls.badge.textContent = '가입 가능 · 우대형 확인 필요';
      eEls.badge.className = 'badge badge-warn';
      eEls.value.className = 'result-amount is-warn';
      eEls.value.textContent = '일반형 6% ~ 우대형 15%';
      eEls.sub.innerHTML = '만 <strong>' + ageText(r.effectiveAge) + '세</strong>로 나이·가입 제한 요건은 충족했어요. 우대형 15% 해당 여부는 연 소득·가구소득을 넣어야 확인돼요.';
    } else {
      eEls.badge.textContent = r.typeKey === 'local' ? '가입 가능 · 지방 25% 예상' : r.typeKey === 'prefer' ? '가입 가능 · 우대형 예상' : '가입 가능 · 일반형';
      eEls.badge.className = 'badge badge-good';
      eEls.value.className = 'result-amount is-good';
      eEls.value.textContent = r.typeKey === 'local' ? '지방 중소기업 25%' : r.typeKey === 'prefer' ? '우대형 15%' : '일반형 6%';
      eEls.sub.innerHTML = '병역 차감 후 만 <strong>' + ageText(r.effectiveAge) + '세</strong>(요건 19~34세 충족) · 예상 유형 <strong>' + r.typeLabel + ' ' + typeRate +
        '%</strong> → 월 50만 원 납입 시 월 <strong>' + won(r.estMonthlyAtCap) + '</strong>, 3년 <strong>' + won(r.estTotalAtCap) + '</strong>';
    }

    /* --- pills --- */
    var pills = [];
    pills.push({ text: '유효 나이 ' + ageText(r.effectiveAge) + '세', cls: r.ageOk ? '' : 'is-bad' });
    if (r.militaryMonths > 0) pills.push({ text: '병역 ' + r.militaryMonths + '개월 차감', cls: '' });
    if (r.ratioPct !== null) pills.push({ text: '가구소득 중위 ' + pct1(r.ratioPct) + '%', cls: r.ratioPct <= 150 ? 'is-good' : r.ratioPct <= 200 ? '' : 'is-warn' });
    if (r.status === 'ok') pills.push({ text: r.typeLabel + ' ' + typeRate + '%', cls: 'is-good' });
    if (r.status === 'ok') pills.push({ text: '3년 기여금 ' + manwonRound(r.estTotalAtCap), cls: 'is-good' });
    if (r.status === 'blocked') pills.forEach(function (p) { if (p.cls === 'is-good') p.cls = ''; });
    eEls.pills.hidden = false;
    eEls.pills.innerHTML = pills.map(function (p) {
      return '<span class="pill ' + p.cls + '">' + p.text + '</span>';
    }).join('');

    /* --- breakdown --- */
    eEls.b2Age.textContent = r.ageOk ? '만 ' + r.ageYears + '세 → 충족' : '만 ' + r.ageYears + '세 → ' + (r.effectiveAge < 19 ? '19세 미만' : '34세 초과');
    eEls.b2Military.textContent = r.militaryMonths > 0
      ? r.militaryMonths + '개월 차감 → ' + ageText(r.effectiveAge) + '세'
      : '없음 (0개월)';
    eEls.b2Financial.textContent = r.financialSubject ? '해당 → 가입 불가' : '해당 없음';
    eEls.b2Leap.textContent = r.hasLeapAccount ? '보유 → 중복 가입 불가' : '없음';
    eEls.b2Employment.textContent = r.employmentLabel;
    eEls.b2IncomeNote.textContent = r.employment === 'solo' ? '연매출' : '연 총급여';
    eEls.b2Income.textContent = r.annualIncome > 0 ? won(r.annualIncome) : '—';
    eEls.b2Household.textContent = (r.householdSize && r.householdMonthlyIncome > 0) ? won(r.householdMonthlyIncome) + ' (' + r.householdSize + '인)' : '—';
    eEls.b2RatioNote.textContent = r.median ? r.householdSize + '인 중위 ' + won(r.median) : '';
    eEls.b2Ratio.textContent = r.ratioPct !== null ? pct1(r.ratioPct) + '%' : '—';
    eEls.b2Threshold.textContent = (r.threshold150 && r.threshold200) ? manwonRound(r.threshold150) + ' / ' + manwonRound(r.threshold200) : '—';
    if (r.status === 'pending') {
      eEls.b2Type.textContent = '일반형 6% (우대형 확인 필요)';
    } else if (r.status === 'blocked') {
      eEls.b2Type.textContent = '가입 불가';
    } else {
      eEls.b2Type.textContent = r.typeLabel + ' · 기여금 ' + typeRate + '%';
    }
    eEls.b2Total.textContent = '월 ' + fmt(r.estMonthlyAtCap) + '원 · 3년 ' + fmt(r.estTotalAtCap) + '원';

    /* --- hint --- */
    var text = '';
    var tone = 'good';
    if (r.status === 'blocked') {
      tone = 'bad';
      if (r.blockers.indexOf('age') !== -1) text += '가입 나이는 계좌 개설일 기준 만 19~34세(병역 이행 기간 최대 6년 미산입)예요. 청년도약계좌는 2025년 12월 31일 신규 가입이 끝났어요. ';
      if (r.blockers.indexOf('financial') !== -1) text += '직전 3개년도 중 1회 이상 금융소득종합과세 대상자(이자·배당 연 2,000만 원 초과)는 청년미래적금에 가입할 수 없어요. ';
      if (r.blockers.indexOf('leap') !== -1) text += '청년도약계좌와 청년미래적금은 중복 가입이 안 돼요. 2026년 1·2차에만 갈아타기가 운영됐고 2027년 3차 갈아타기 여부는 발표되지 않았으니, 공고 전에는 청년도약계좌를 해지하지 마세요. ';
    } else if (r.status === 'pending') {
      tone = 'warn';
      text = '나이·가입 제한 요건은 충족했어요. 우대형 15% 해당 여부는 연 소득과 가구소득을 입력해야 확인돼요. 지금은 일반형 6%로 가정했어요. ';
      text += '2027년 3차 모집은 2027년 1분기 예정이고 신청 일정·금리는 아직 공고 전이에요.';
    } else {
      text = '가입 가능 — 병역 차감 후 만 ' + ageText(r.effectiveAge) + '세로 만 19~34세 요건을 충족해요. 예상 유형은 ' + r.typeLabel + ' ' + typeRate +
        '% (월 50만 원 납입 시 월 ' + won(r.estMonthlyAtCap) + ' · 3년 ' + won(r.estTotalAtCap) + ')이에요. ';
      if (r.typeKey === 'local') {
        text += '비수도권 중소기업 재직자라 지방 중소기업 25% 우대트랙 대상이 될 수 있지만, 지역 범위·재직기간 등 세부 요건은 3차 공고에서 확정돼요. ';
        tone = 'warn';
      } else if (r.typeKey === 'prefer') {
        text += '중소기업 재직자 우대형은 만기 한 달 전까지 29개월 이상 재직(이직 2회까지)해야 유지되고, 못 채우면 만기에 일반형 6%로 바뀌어요. ';
      } else if (r.preferStatus === 'not_met') {
        text += '우대형 요건(중소기업 재직자 총급여 3,600만 원·가구 중위 150% 이하 등)에는 해당하지 않아 일반형 6%로 계산했어요. ';
      } else if (r.employment === 'none') {
        text += '일반형은 2027년부터 소득요건이 없어 소득과 관계없이 6% 기여금을 받아요. 우대형 15%·지방 25%는 중소기업 재직·취업 또는 소상공인 요건이 있어요. ';
      }
      text += '2027년 3차 모집은 2027년 1분기 예정이고 신청 일정·금리·우대형 세부 기준은 아직 공고 전이에요.';
    }
    setEligHint(tone, text);
  }

  function buildEligCopy() {
    if (!lastElig) return null;
    var r = lastElig;
    var verdict = r.status === 'blocked' ? '가입 불가' : r.status === 'pending' ? '가입 가능 · 우대형 확인 필요' : '가입 가능 · ' + r.typeLabel + ' ' + r.typeRatePct + '%';
    var lines = [
      '[2027 청년도약계좌·청년미래적금 만기 수령액 10초 계산기 — 가입 자격 간이 체크]',
      '· 기준: 2027년 청년미래적금 3차 모집(2027년 1분기 예정) · 금융위 보도참고자료(2026.12.3.) · 조세특례제한법 제91조의25(법률 제22152호, 2027.1.1. 시행)',
      '· 판정: ' + verdict,
      '· 나이: 만 ' + r.ageYears + '세' + (r.militaryMonths > 0 ? ' (병역 ' + r.militaryMonths + '개월 차감 → ' + ageText(r.effectiveAge) + '세)' : '') + ' → ' + (r.ageOk ? '만 19~34세 충족' : '만 19~34세 벗어남'),
      '· 금융소득종합과세: ' + (r.financialSubject ? '해당(가입 불가)' : '해당 없음') + ' / 청년도약계좌 중복: ' + (r.hasLeapAccount ? '보유(가입 불가)' : '없음'),
      '· 고용 형태: ' + r.employmentLabel,
      '· 연 소득: ' + (r.annualIncome > 0 ? won(r.annualIncome) : '입력 안 함'),
      '· 가구소득: ' + (r.householdMonthlyIncome > 0 && r.householdSize ? won(r.householdMonthlyIncome) + ' (' + r.householdSize + '인 중위소득 대비 ' + pct1(r.ratioPct) + '%)' : '입력 안 함'),
      '· 예상 유형: ' + (r.status === 'blocked' ? '가입 불가' : r.typeLabel + ' · 기여금 ' + r.typeRatePct + '% → 월 50만 원 납입 시 3년 ' + won(r.estTotalAtCap)),
      '· 참고용 간이 체크 · 실제 자격은 3차 모집 공고와 심사 결과가 기준',
      SITE_URL
    ];
    return lines.join('\n');
  }

  /* ---------- copy ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function wireCopy(btn, msgEl, builder, emptyMsg) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = builder();
      if (!text) {
        msgEl.style.color = 'var(--muted)';
        msgEl.textContent = emptyMsg;
        return;
      }
      copyText(text).then(function (ok) {
        if (ok) {
          msgEl.style.color = 'var(--good)';
          msgEl.textContent = '복사됐어요. 카카오톡·메모장에 붙여넣기 하세요.';
          var prev = btn.textContent;
          btn.textContent = '복사됨 ✓';
          setTimeout(function () { btn.textContent = prev; }, 1800);
        } else {
          msgEl.style.color = 'var(--bad)';
          msgEl.textContent = '복사가 안 됐어요. 결과를 길게 눌러 직접 복사해 주세요.';
        }
      });
    });
  }

  /* ---------- deep link ---------- */
  function applyQuery() {
    if (!window.URLSearchParams) return;
    var q = new URLSearchParams(window.location.search);
    var digits = function (v) { return String(v === null || v === undefined ? '' : v).replace(/[^\d]/g, '').slice(0, 12); };

    if (q.get('product') === 'leap' || q.get('product') === 'future') {
      cEls.products.forEach(function (x) { x.checked = x.value === q.get('product'); });
    }
    if (q.get('monthly') !== null) cEls.monthly.setAmount(Number(digits(q.get('monthly')) || 0));
    if (q.get('rate') !== null) { var rt = Number(String(q.get('rate')).replace(/[^\d.]/g, '')); if (isFinite(rt)) cEls.rate.setRate(rt); }
    if (q.get('ftype') === 'general' || q.get('ftype') === 'prefer' || q.get('ftype') === 'local') {
      cEls.futureTypes.forEach(function (x) { x.checked = x.value === q.get('ftype'); });
    }
    if (q.get('bracket') && cEls.leapBracket.querySelector('option[value="' + q.get('bracket').replace(/[^a-z0-9_]/gi, '') + '"]')) {
      cEls.leapBracket.value = q.get('bracket');
    }

    if (q.get('age') !== null) { var ag = Number(digits(q.get('age'))); if (isFinite(ag)) eEls.age.setInt(ag); }
    if (q.get('mil') !== null) { var ml = Number(digits(q.get('mil'))); if (isFinite(ml)) eEls.military.setInt(ml); }
    if (q.get('fin') === 'yes' || q.get('fin') === 'no') eEls.financials.forEach(function (x) { x.checked = x.value === q.get('fin'); });
    if (q.get('leap') === 'yes' || q.get('leap') === 'no') eEls.leaps.forEach(function (x) { x.checked = x.value === q.get('leap'); });
    if (q.get('emp') && eEls.employment.querySelector('option[value="' + q.get('emp').replace(/[^a-z0-9_]/gi, '') + '"]')) eEls.employment.value = q.get('emp');
    if (q.get('income') !== null) eEls.income.setAmount(Number(digits(q.get('income')) || 0));
    if (q.get('hhsize') !== null && eEls.householdSize.querySelector('option[value="' + digits(q.get('hhsize')) + '"]')) eEls.householdSize.value = digits(q.get('hhsize'));
    if (q.get('hhincome') !== null) eEls.householdIncome.setAmount(Number(digits(q.get('hhincome')) || 0));
    if (q.get('area') === 'yes') eEls.nonCapital.checked = true;
    if (q.get('tab') === 'elig') selectTab(1);

    recalcCalc();
    recalcElig();
  }

  /* ---------- init ---------- */
  function init() {
    if (!CALC) return;
    initTheme();
    initTabs();
    applyCtaAttribution();

    setupAmount(cEls.monthly, 9);
    setupRate(cEls.rate);
    setupInt(eEls.age, 3);
    setupInt(eEls.military, 2);
    setupAmount(eEls.income, 12);
    setupAmount(eEls.householdIncome, 12);

    /* chips */
    $$('.chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.dataset.target);
        if (!target) return;
        var val = btn.dataset.value;
        if (target.setAmount) target.setAmount(Number(val));
        else if (target.setRate) target.setRate(Number(val));
        else if (target.setInt) target.setInt(Number(val));
        recalcCalc();
        recalcElig();
      });
    });

    /* tab 1 listeners */
    [cEls.monthly, cEls.rate].forEach(function (el) { el.addEventListener('input', recalcCalc); });
    cEls.products.forEach(function (x) { x.addEventListener('change', recalcCalc); });
    cEls.futureTypes.forEach(function (x) { x.addEventListener('change', recalcCalc); });
    cEls.leapBracket.addEventListener('change', recalcCalc);

    /* tab 2 listeners */
    [eEls.age, eEls.military, eEls.income, eEls.householdIncome].forEach(function (el) { el.addEventListener('input', recalcElig); });
    eEls.financials.forEach(function (x) { x.addEventListener('change', recalcElig); });
    eEls.leaps.forEach(function (x) { x.addEventListener('change', recalcElig); });
    eEls.employment.addEventListener('change', recalcElig);
    eEls.nonCapital.addEventListener('change', recalcElig);
    eEls.householdSize.addEventListener('change', recalcElig);

    wireCopy(cEls.copyBtn, cEls.copyMsg, buildCalcCopy, '먼저 월 납입액과 연 금리를 입력해 주세요.');
    wireCopy(eEls.copyBtn, eEls.copyMsg, buildEligCopy, '먼저 만 나이를 입력해 주세요.');

    resetCalc();
    resetElig();
    applyQuery();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
