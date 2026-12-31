/*!
 * SmartCalcs UI layer — wires the calculator forms to CalcCore and renders results.
 * Everything runs locally in the browser; no data leaves the page.
 */
(function () {
  'use strict';

  var C = window.CalcCore;
  if (!C) return;

  var DASH = '\u2013';

  function $(id) { return document.getElementById(id); }
  function val(id) {
    var el = $(id);
    return el ? C.num(el.value) : 0;
  }
  function rawVal(id) {
    var el = $(id);
    return el ? el.value : '';
  }
  function money(v, decimals) {
    if (!isFinite(v)) return DASH;
    var d = decimals || 0;
    var neg = v < 0;
    var s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (neg ? '\u2212$' : '$') + s;
  }
  function signedMoney(v, decimals) {
    if (!isFinite(v)) return DASH;
    var d = decimals || 0;
    var s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 ? '\u2212$' : '+$') + s;
  }
  function krw(v) {
    if (!isFinite(v)) return DASH;
    var neg = v < 0;
    return (neg ? '\u2212\u20A9' : '\u20A9') + Math.round(Math.abs(v)).toLocaleString('ko-KR');
  }
  function pct(v, decimals) {
    if (!isFinite(v)) return DASH;
    var d = decimals == null ? 1 : decimals;
    return (v * 100).toFixed(d) + '%';
  }
  function num(v, decimals) {
    if (!isFinite(v)) return DASH;
    var d = decimals == null ? 0 : decimals;
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function setOut(name, text, isNegative) {
    var nodes = document.querySelectorAll('[data-out="' + name + '"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text;
      if (isNegative === true) nodes[i].classList.add('is-negative');
      else if (isNegative === false) nodes[i].classList.remove('is-negative');
    }
  }
  function setBar(name, fraction) {
    var f = isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
    var nodes = document.querySelectorAll('[data-bar="' + name + '"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].style.width = (f * 100).toFixed(1) + '%';
    }
  }
  function setNotice(text) {
    var nodes = document.querySelectorAll('[data-out="notice"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text || '';
      if (text) nodes[i].removeAttribute('hidden');
      else nodes[i].setAttribute('hidden', '');
    }
  }
  function toggle(selector, show) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      if (show) nodes[i].removeAttribute('hidden');
      else nodes[i].setAttribute('hidden', '');
    }
  }

  function updateSliderOutputs() {
    var outs = document.querySelectorAll('output[for]');
    for (var i = 0; i < outs.length; i++) {
      var out = outs[i];
      var input = $(out.getAttribute('for'));
      if (!input) continue;
      var suffix = input.getAttribute('data-suffix') || '';
      var v = C.num(input.value);
      out.textContent = (suffix === '%' ? v.toFixed(1) + '%' : num(v, 0) + suffix);
    }
  }

  /* ---------- 1. Freelancer tax ---------- */
  function updateFreelancer() {
    var r = C.freelancerTax({
      grossIncome: rawVal('grossIncome'),
      incomePeriod: rawVal('incomePeriod') || 'annual',
      expenses: rawVal('expenses'),
      feePct: rawVal('feePct'),
      stateRatePct: rawVal('stateRate'),
      hoursPerWeek: rawVal('hoursPerWeek'),
      targetTakeHome: rawVal('targetTakeHome')
    });

    setOut('monthlyAfterTax', money(r.afterTax / 12));
    setOut('afterTax', money(r.afterTax), r.afterTax < 0 ? true : false);
    setOut('quarterlyTax', money(r.quarterlyTax));
    setOut('totalTax', money(r.totalTax));
    setOut('effectiveTaxRate', r.netProfit > 0 ? pct(r.effectiveTaxRate, 1) : DASH);
    setOut('netProfit', money(r.netProfit), r.netProfit < 0 ? true : false);
    setOut('gross', money(r.gross));
    setOut('platformFees', money(r.platformFees));
    setOut('expenses', money(r.expenses));
    setOut('seTax', money(r.seTax));
    setOut('seDetail', 'Social Security ' + money(r.socialSecurity) + ' + Medicare ' + money(r.medicare + r.additionalMedicare));
    setOut('federalTax', money(r.federalTax));
    setOut('federalTaxable', money(r.federalTaxable));
    setOut('stateTax', money(r.stateTax));
    setOut('effectiveHourly', money(r.effectiveHourly, 2), r.effectiveHourly < 0 ? true : false);
    setOut('breakEvenHourly', money(r.breakEvenHourly, 2));
    setOut('breakEvenGross', money(r.breakEvenGross));
    setOut('requiredHourly', money(r.requiredHourly, 2));
    setOut('requiredGross', money(r.requiredGross));
    setOut('totalHours', num(r.totalHours, 0));
    setOut('grossAnnualHint', r.incomePeriod === 'monthly'
      ? 'Monthly income \u00D7 12 = ' + money(r.gross) + ' per year'
      : 'Entered as annual gross revenue');

    var base = Math.max(r.netProfit, r.afterTax, r.totalTax, 1);
    setOut('barShareAfter', pct(Math.max(0, r.afterTax) / base, 0));
    setOut('barShareTax', pct(r.totalTax / base, 0));
    setBar('bar-after', Math.max(0, r.afterTax) / base);
    setBar('bar-fed', r.federalTax / base);
    setBar('bar-se', r.seTax / base);
    setBar('bar-state', r.stateTax / base);
  }

  /* ---------- 2. Trucking CPM ---------- */
  function updateTrucking() {
    var r = C.truckingCpm({
      loadPay: rawVal('loadPay'),
      loadedMiles: rawVal('loadedMiles'),
      deadheadMiles: rawVal('deadheadMiles'),
      mpg: rawVal('mpg'),
      dieselPrice: rawVal('dieselPrice'),
      monthlyFixed: rawVal('monthlyFixed'),
      monthlyTargetMiles: rawVal('monthlyTargetMiles'),
      maintPerMile: rawVal('maintPerMile'),
      factoringPct: rawVal('factoringPct')
    });

    var isLoss = r.netProfit < 0;
    setOut('netProfit', money(r.netProfit), isLoss);
    setOut('profitPerMile', money(r.profitPerMile, 2), isLoss);
    setOut('verdict', isLoss ? 'Below break-even' : 'Profitable load', isLoss);
    var verdict = document.querySelectorAll('[data-out="verdict"]');
    for (var i = 0; i < verdict.length; i++) {
      verdict[i].classList.toggle('pill-good', !isLoss);
      verdict[i].classList.toggle('pill-bad', isLoss);
    }
    setOut('totalMiles', num(r.totalMiles, 0));
    setOut('fuelCost', money(r.fuelCost, 0));
    setOut('maintenanceCost', money(r.maintenanceCost, 0));
    setOut('fixedCostPerMile', money(r.fixedCostPerMile, 2));
    setOut('fixedCostAllocated', money(r.fixedCostAllocated, 0));
    setOut('factoringFee', money(r.factoringFee, 0));
    setOut('totalCost', money(r.totalCost, 0));
    setOut('loadPay', money(r.loadPay, 0));
    setOut('operatingCost', money(r.operatingCost, 0));
    setOut('costPerMile', money(r.costPerMile, 2));
    setOut('allInCostPerMile', money(r.allInCostPerMile, 2));
    setOut('effectiveRatePerMile', money(r.effectiveRatePerMile, 2));
    setOut('effectiveRatePerLoadedMile', money(r.effectiveRatePerLoadedMile, 2));
    setOut('breakEvenLoadPay', money(r.breakEvenLoadPay, 0));
    setOut('breakEvenRatePerMile', money(r.breakEvenRatePerMile, 2));
    setOut('marginPct', r.loadPay > 0 ? pct(r.marginPct, 1) : DASH);
    setOut('deadheadShare', r.totalMiles > 0 ? pct(r.deadheadMiles / r.totalMiles, 0) : DASH);

    var denom = Math.max(r.totalCost, 1);
    setBar('bar-fuel', r.fuelCost / denom);
    setBar('bar-maint', r.maintenanceCost / denom);
    setBar('bar-fixed', r.fixedCostAllocated / denom);
    setBar('bar-factoring', r.factoringFee / denom);
    setOut('shareFuel', pct(r.fuelCost / denom, 0));
    setOut('shareMaint', pct(r.maintenanceCost / denom, 0));
    setOut('shareFixed', pct(r.fixedCostAllocated / denom, 0));
    setOut('shareFactoring', pct(r.factoringFee / denom, 0));
  }

  /* ---------- 3. Rental yield ---------- */
  function updateRental() {
    var r = C.rentalYield({
      price: rawVal('price'),
      downPct: rawVal('downPct'),
      ratePct: rawVal('ratePct'),
      termYears: rawVal('termYears'),
      monthlyRent: rawVal('monthlyRent'),
      vacancyPct: rawVal('vacancyPct'),
      management: rawVal('management'),
      propertyTax: rawVal('propertyTax'),
      insurance: rawVal('insurance'),
      maintenance: rawVal('maintenance')
    });

    setOut('capRate', pct(r.capRate, 2));
    setOut('cashOnCash', r.cashInvested > 0 ? pct(r.cashOnCash, 2) : DASH, r.cashInvested > 0 && r.cashOnCash < 0 ? true : false);
    setOut('monthlyCashFlow', money(r.monthlyCashFlow, 0), r.monthlyCashFlow < 0 ? true : false);
    setOut('annualCashFlow', money(r.annualCashFlow, 0), r.annualCashFlow < 0 ? true : false);
    setOut('noi', money(r.noi, 0), r.noi < 0 ? true : false);
    setOut('monthlyPI', money(r.monthlyPI, 0));
    setOut('annualDebtService', money(r.annualDebtService, 0));
    setOut('grossRentAnnual', money(r.grossRentAnnual, 0));
    setOut('vacancyLoss', money(r.vacancyLoss, 0));
    setOut('effectiveGrossIncome', money(r.effectiveGrossIncome, 0));
    setOut('operatingExpensesAnnual', money(r.operatingExpensesAnnual, 0));
    setOut('downPayment', money(r.downPayment, 0));
    setOut('loanAmount', money(r.loanAmount, 0));
    setOut('cashInvested', money(r.cashInvested, 0));
    setOut('dscr', r.hasLoan && r.dscr != null ? r.dscr.toFixed(2) + '\u00D7' : 'N/A (no loan)');
    setOut('grossYield', pct(r.grossYield, 2));
    setOut('expenseRatio', r.effectiveGrossIncome > 0 ? pct(r.expenseRatio, 1) : DASH);

    setBar('bar-cap', r.capRate / 0.12);
    setBar('bar-coc', r.cashOnCash / 0.20);
    setBar('bar-dscr', r.dscr != null ? r.dscr / 2.5 : 0);
    setOut('barCapLabel', pct(r.capRate, 2));
    setOut('barCocLabel', r.cashInvested > 0 ? pct(r.cashOnCash, 2) : DASH);
    setOut('barDscrLabel', r.dscr != null ? r.dscr.toFixed(2) + '\u00D7' : 'N/A');
  }

  /* ---------- 4. Creator payout ---------- */
  function updateCreator() {
    var presetKey = rawVal('preset') || 'kdp70';
    var isKdp = presetKey.indexOf('kdp') === 0;
    var isCustom = presetKey === 'custom';
    toggle('.field-kdp', isKdp);
    toggle('.field-custom', isCustom);

    var r = C.creatorPayout({
      price: rawVal('price'),
      units: rawVal('units'),
      preset: presetKey,
      customFeePct: rawVal('customFeePct'),
      customFixed: rawVal('customFixed'),
      kdpFileMb: rawVal('kdpFileMb'),
      fxSpreadPct: rawVal('fxSpread'),
      fxRate: rawVal('fxRate')
    });

    setOut('netUsd', money(r.netUsd, 2), false);
    setOut('netKrw', krw(r.netKrw));
    setOut('gross', money(r.gross, 2));
    setOut('commissionFee', money(r.commissionFee, 2));
    setOut('fixedFees', money(r.fixedFees, 2));
    setOut('deliveryCost', money(r.deliveryCost, 2));
    setOut('totalFees', money(r.totalFees, 2));
    setOut('netBeforeFx', money(r.netBeforeFx, 2));
    setOut('fxLoss', money(r.fxLoss, 2));
    setOut('perUnitNetUsd', money(r.perUnitNetUsd, 2));
    setOut('perUnitNetKrw', krw(r.perUnitNetKrw));
    setOut('effectiveFeePct', r.gross > 0 ? pct(r.effectiveFeePct, 1) : DASH);
    setOut('effectiveRoyaltyRate', pct(r.effectiveRoyaltyRate, 1));
    setOut('presetLabel', r.presetLabel);
    setOut('fxRateOut', num(r.fxRate, 0));
    setNotice(r.notice);

    var g = Math.max(r.gross, 1);
    setBar('bar-net', r.netUsd / g);
    setBar('bar-fees', r.totalFees / g);
    setBar('bar-fx', r.fxLoss / g);
    setOut('shareNet', pct(r.netUsd / g, 1));
    setOut('shareFees', pct(r.totalFees / g, 1));
    setOut('shareFx', pct(r.fxLoss / g, 1));
  }

  /* ---------- 5. Hourly pay ---------- */
  function updateHourly() {
    var r = C.hourlyPay({
      hourlyRate: rawVal('hourlyRate'),
      regularHours: rawVal('regularHours'),
      overtimeHours: rawVal('overtimeHours'),
      weeklyTips: rawVal('weeklyTips'),
      weeksPerYear: rawVal('weeksPerYear'),
      taxRatePct: rawVal('taxRate'),
      overtimeMultiplier: 1.5
    });

    setOut('annualNet', money(r.annualNet, 0), r.annualNet < 0);
    setOut('weeklyGross', money(r.weeklyGross, 2));
    setOut('monthlyGross', money(r.monthlyGross, 2));
    setOut('annualGross', money(r.annualGross, 0));
    setOut('regularPay', money(r.regularPay, 2));
    setOut('overtimePay', money(r.overtimePay, 2));
    setOut('overtimePremium', money(r.overtimePremium, 2));
    setOut('weeklyTips', money(r.weeklyTips, 2));
    setOut('weeklyNet', money(r.weeklyNet, 2));
    setOut('monthlyNet', money(r.monthlyNet, 2));
    setOut('annualTips', money(r.annualTips, 0));
    setOut('annualOvertime', money(r.annualOvertime, 0));
    setOut('annualTax', money(r.annualTax, 0));
    setOut('totalWeeklyHours', num(r.totalWeeklyHours, 1));
    setOut('effectiveHourlyGross', money(r.effectiveHourlyGross, 2));
    setOut('effectiveHourlyNet', money(r.effectiveHourlyNet, 2));

    var g = Math.max(r.weeklyGross, 1);
    setBar('bar-regular', r.regularPay / g);
    setBar('bar-overtime', r.overtimePay / g);
    setBar('bar-tips', r.weeklyTips / g);
    setOut('shareRegular', pct(r.regularPay / g, 0));
    setOut('shareOvertime', pct(r.overtimePay / g, 0));
    setOut('shareTips', pct(r.weeklyTips / g, 0));
  }

  var UPDATERS = {
    freelancer: updateFreelancer,
    trucking: updateTrucking,
    rental: updateRental,
    creator: updateCreator,
    hourly: updateHourly
  };

  /* ---------- Rate data (data/rates.json) + optional live FX ---------- */
  var state = {
    ratesLoaded: false,
    fxUserEdited: false,
    fxDefault: 1330,
    fxDefaultAsOf: '2027-01-01',
    fxLive: false
  };

  function rootPath() {
    var r = document.body ? document.body.getAttribute('data-root') : '';
    return r || '';
  }

  function fmtDateHuman(iso) {
    if (!iso) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    if (!m) return String(iso);
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var mo = parseInt(m[2], 10);
    return months[mo - 1] + ' ' + parseInt(m[3], 10) + ', ' + m[1];
  }

  function fmtRate(rate) {
    return Number(rate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function updateRatesDate() {
    var human = fmtDateHuman(C.getMeta().ratesUpdatedAt);
    var nodes = document.querySelectorAll('[data-out="ratesUpdatedAt"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = human;
  }

  function setFxBadge(kind, rate, dateText, provider) {
    var badge = document.querySelector('[data-out="fxBadge"]');
    if (!badge) return;
    if (kind === 'live') {
      badge.textContent = 'Live rate: 1 USD = \u20A9' + fmtRate(rate) + ' (' + (dateText || 'ECB') + ')';
      badge.classList.add('is-live');
      if (provider) badge.title = 'Source: ' + provider;
    } else {
      badge.textContent = 'Default rate (as of ' + dateText + '): 1 USD = \u20A9' + Number(rate).toLocaleString('en-US', { maximumFractionDigits: 2 });
      badge.classList.remove('is-live');
    }
  }

  function hasCreatorForm() {
    return !!document.querySelector('form[data-calc="creator"]');
  }

  function rerunAll() {
    var forms = document.querySelectorAll('form[data-calc]');
    for (var i = 0; i < forms.length; i++) {
      var fn = UPDATERS[forms[i].getAttribute('data-calc')];
      if (fn) fn();
    }
  }

  function loadLiveFx(fx) {
    if (!fx || !fx.live_api_url || !hasCreatorForm() || typeof fetch !== 'function') return;
    var done = false;
    function finish(rate, date) {
      if (done) return;
      done = true;
      if (!(rate > 0)) {
        setFxBadge('default', state.fxDefault, fmtDateHuman(state.fxDefaultAsOf), '');
        return;
      }
      state.fxLive = true;
      if (!state.fxUserEdited) {
        var el = $('fxRate');
        if (el) el.value = String(Math.round(rate * 100) / 100);
        updateCreator();
      }
      setFxBadge('live', rate, date, fx.live_api_provider || '');
    }
    var opts = {};
    var ctrl = null;
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      opts.signal = ctrl.signal;
    }
    var timer = window.setTimeout(function () {
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      finish(null);
    }, 6000);
    fetch(fx.live_api_url, opts)
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .then(function (data) {
        window.clearTimeout(timer);
        var rate = null;
        var date = '';
        if (Array.isArray(data) && data.length) {
          rate = C.num(data[0].rate);
          date = data[0].date || '';
        } else if (data && data.rates && data.rates.KRW) {
          rate = C.num(data.rates.KRW);
          date = data.date || '';
        }
        finish(rate, date);
      })
      .catch(function () {
        window.clearTimeout(timer);
        finish(null);
      });
  }

  function onRatesLoaded(rates) {
    if (rates) {
      try { C.applyRates(rates); } catch (e) { /* keep inline defaults */ }
      state.ratesLoaded = true;
      var fx = rates.fx || null;
      if (fx) {
        var def = C.num(fx.default_usd_krw);
        if (def > 0) state.fxDefault = def;
        if (fx.default_rate_as_of) state.fxDefaultAsOf = fx.default_rate_as_of;
        var el = $('fxRate');
        if (el && !state.fxUserEdited) {
          el.value = String(state.fxDefault);
          if (hasCreatorForm()) updateCreator();
        }
        setFxBadge('default', state.fxDefault, fmtDateHuman(state.fxDefaultAsOf), '');
      }
      updateRatesDate();
      rerunAll();
      if (fx) loadLiveFx(fx);
    } else {
      // rates.json unavailable: inline defaults in calc-core.js stay in effect
      updateRatesDate();
      setFxBadge('default', state.fxDefault, fmtDateHuman(state.fxDefaultAsOf), '');
      if (hasCreatorForm()) {
        loadLiveFx({
          live_api_url: 'https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW',
          live_api_provider: 'Frankfurter (ECB reference rates)'
        });
      }
    }
  }

  function loadRates() {
    if (typeof fetch !== 'function') return;
    var url = rootPath() + 'data/rates.json';
    fetch(url)
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .then(onRatesLoaded)
      .catch(function () { onRatesLoaded(null); });
  }

  function init() {
    updateSliderOutputs();
    var forms = document.querySelectorAll('form[data-calc]');
    for (var i = 0; i < forms.length; i++) {
      (function (form) {
        var kind = form.getAttribute('data-calc');
        var fn = UPDATERS[kind];
        if (!fn) return;
        var run = function () { updateSliderOutputs(); fn(); };
        form.addEventListener('input', run);
        form.addEventListener('change', run);
        form.addEventListener('reset', function () { window.setTimeout(run, 0); });
        run();
      })(forms[i]);
    }
    var fxInput = $('fxRate');
    if (fxInput) {
      fxInput.addEventListener('input', function () { state.fxUserEdited = true; });
    }
    updateRatesDate();
    if (forms.length || document.querySelector('[data-out="fxBadge"]')) {
      loadRates();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
