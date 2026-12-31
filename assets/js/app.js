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

  /* =================== 6. AI tool pricing & monthly stack =================== */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function usdPrice(v) {
    var n = Number(v);
    if (!isFinite(n)) return DASH;
    if (Math.abs(n - Math.round(n)) < 0.005) return '$' + Math.round(n).toLocaleString('en-US');
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function usdSigned(v) {
    if (!isFinite(v)) return DASH;
    return (v < 0 ? '\u2212$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function aiPlanHasAnnual(plan) {
    return !!(plan && plan.annual_total !== null && plan.annual_total !== undefined && isFinite(Number(plan.annual_total)));
  }
  function currentAiSelections() {
    var out = {};
    var sels = document.querySelectorAll('select[data-ai-tool]');
    for (var i = 0; i < sels.length; i++) out[sels[i].getAttribute('data-ai-tool')] = sels[i].value;
    return out;
  }
  function renderAiSelects() {
    var cat = state.aiCatalog;
    if (!cat) return;
    var sels = document.querySelectorAll('select[data-ai-tool]');
    for (var i = 0; i < sels.length; i++) {
      var sel = sels[i];
      var toolId = sel.getAttribute('data-ai-tool');
      var tool = null;
      for (var t = 0; t < cat.tools.length; t++) { if (cat.tools[t].id === toolId) { tool = cat.tools[t]; break; } }
      if (!tool) continue;
      var current = sel.value;
      var def = state.aiDefaults && state.aiDefaults[toolId] !== undefined ? state.aiDefaults[toolId] : current;
      var opts = ['<option value="">Not subscribed</option>'];
      for (var p = 0; p < tool.plans.length; p++) {
        var plan = tool.plans[p];
        var label = plan.name + ' \u2014 ' + usdPrice(plan.monthly) + '/mo';
        if (aiPlanHasAnnual(plan) && plan.annual_total > 0) label += ' (' + usdPrice(plan.annual_total) + '/yr)';
        opts.push('<option value="' + escHtml(plan.id) + '"' + (plan.id === def ? ' selected' : '') + '>' + escHtml(label) + '</option>');
      }
      sel.innerHTML = opts.join('');
      sel.value = (current === null || current === undefined) ? (def || '') : current;
    }
  }
  function renderAiTable() {
    var cat = state.aiCatalog;
    var host = document.getElementById('aiPriceCards');
    if (!cat || !host) return;
    var sel = currentAiSelections();
    var html = [];
    var shown = 0;
    for (var i = 0; i < cat.tools.length; i++) {
      var tool = cat.tools[i];
      if (state.aiFilter && state.aiFilter !== 'all' && tool.category !== state.aiFilter) continue;
      shown++;
      var rows = [];
      for (var p = 0; p < tool.plans.length; p++) {
        var plan = tool.plans[p];
        var isSel = sel[tool.id] === plan.id;
        var monthlyCell = usdPrice(plan.monthly) + '<small>/mo</small>';
        var annualCell;
        if (plan.monthly === 0) annualCell = usdPrice(0);
        else if (aiPlanHasAnnual(plan)) {
          annualCell = usdPrice(plan.annual_total / 12) + '<small>/mo</small><small class="plan-yr">' + usdPrice(plan.annual_total) + '/yr</small>';
        } else annualCell = '<small>Monthly only</small>';
        rows.push('<tr class="' + (isSel ? 'is-selected' : '') + '">' +
          '<td class="plan-name-cell"><strong>' + escHtml(plan.name) + '</strong>' + (isSel ? ' <span class="pill pill-good">In my stack</span>' : '') +
          '<span class="plan-limit">' + escHtml(plan.limits || '') + '</span></td>' +
          '<td class="num col-monthly">' + monthlyCell + '</td>' +
          '<td class="num col-annual">' + annualCell + '</td></tr>');
      }
      html.push('<article class="card price-card" data-ai-card data-category="' + escHtml(tool.category) + '">' +
        '<div class="price-head"><div><h3>' + escHtml(tool.name) + '</h3><span class="vendor">' + escHtml(tool.vendor || '') + '</span></div>' +
        '<span class="tag">' + escHtml((cat.categories && cat.categories[tool.category]) || tool.category) + '</span></div>' +
        '<p class="price-note">' + escHtml(tool.note || '') + '</p>' +
        '<div class="table-scroll"><table class="plan-table"><thead><tr><th>Plan</th><th class="num col-monthly">Monthly</th><th class="num col-annual">Annual</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' +
        '<p class="price-source"><a href="' + escHtml(tool.pricing_url) + '" target="_blank" rel="noopener">Official pricing page</a> &middot; verified ' + escHtml(fmtDateHuman(tool.verified_at)) + '</p>' +
        '</article>');
    }
    if (!shown) html.push('<p class="small">No tools in this category.</p>');
    host.innerHTML = html.join('');
    host.setAttribute('data-billing', state.aiBilling);
    var cnt = document.getElementById('aiShownCount');
    if (cnt) cnt.textContent = String(shown);
  }
  function syncBillingControls() {
    var radios = document.querySelectorAll('input[name="billing"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === state.aiBilling);
    var btns = document.querySelectorAll('[data-billing-set]');
    for (var j = 0; j < btns.length; j++) {
      var on = btns[j].getAttribute('data-billing-set') === state.aiBilling;
      btns[j].setAttribute('aria-pressed', on ? 'true' : 'false');
      btns[j].classList.toggle('is-active', on);
    }
  }
  function setAiBilling(v) {
    state.aiBilling = (v === 'annual') ? 'annual' : 'monthly';
    syncBillingControls();
    renderAiTable();
    updateAiPricing();
  }
  function setAiFilter(v) {
    state.aiFilter = v || 'all';
    var chips = document.querySelectorAll('[data-ai-filter]');
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute('data-ai-filter') === state.aiFilter;
      chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      chips[i].classList.toggle('is-active', on);
    }
    renderAiTable();
  }
  function updateAiPlanHints(res) {
    var cat = state.aiCatalog;
    if (!cat) return;
    var lines = {};
    for (var i = 0; i < res.lines.length; i++) lines[res.lines[i].toolId] = res.lines[i];
    for (var t = 0; t < cat.tools.length; t++) {
      var tool = cat.tools[t];
      var node = document.querySelector('[data-ai-planhint="' + tool.id + '"]');
      if (!node) continue;
      var ln = lines[tool.id];
      if (!ln) { node.textContent = 'Not in your stack'; continue; }
      if (ln.monthly === 0) { node.textContent = 'Free plan \u00B7 $0'; continue; }
      var txt = usdPrice(ln.effectiveMonthly) + '/mo now';
      if (res.billing === 'annual' && ln.hasAnnual) txt += ' \u00B7 billed annually: ' + usdPrice(ln.annualTotal) + '/yr';
      else if (!ln.hasAnnual) txt += ' \u00B7 monthly billing only';
      else txt += ' \u00B7 ' + usdPrice(ln.monthly * 12) + '/yr if billed monthly';
      node.textContent = txt;
    }
  }
  function updateAiPricing() {
    var cat = state.aiCatalog;
    if (!cat) return;
    var checked = document.querySelector('input[name="billing"]:checked');
    state.aiBilling = checked && checked.value === 'annual' ? 'annual' : 'monthly';
    syncBillingControls();
    var usdKrw = C.num(rawVal('fxRate')) || state.fxRates.KRW || state.fxDefault;
    var res = C.aiStack({
      catalog: cat.tools, selections: currentAiSelections(), billing: state.aiBilling,
      usdKrw: usdKrw, overlapTags: cat.overlap_tags || {}
    });
    updateAiPlanHints(res);
    setOut('stackMonthlyUsd', money(res.effectiveMonthlyUsd, 2));
    setOut('stackMonthlyCaption', krw(res.effectiveMonthlyKrw) + ' / month \u00B7 ' + money(res.annualTotalUsd, 2) + ' / year \u00B7 at \u20A9' + fmtRate(usdKrw) + '/USD');
    setOut('stackAnnualUsd', money(res.annualTotalUsd, 2));
    setOut('stackMonthlyKrw', krw(res.effectiveMonthlyKrw));
    setOut('stackAnnualKrw', krw(res.annualTotalKrw));
    setOut('stackCount', res.count + (res.count === 1 ? ' tool' : ' tools') + ' (' + res.paidCount + ' paid \u00B7 ' + res.freeCount + ' free)');
    setOut('stackSavings', res.annualSavingsUsd > 0 ? money(res.annualSavingsUsd, 2) + '/yr with annual billing' : 'No annual discount in this stack');
    setOut('stackOverlapCount', res.overlapCount === 0 ? 'No overlaps' : res.overlapCount + (res.overlapCount === 1 ? ' pair' : ' pairs'));
    setOut('stackBillingLabel', res.billing === 'annual' ? 'Annual billing' : 'Monthly billing');

    var noticeTxt = '';
    if (res.billing === 'annual' && res.fallbackMonthly.length) {
      noticeTxt = 'No annual option for: ' + res.fallbackMonthly.join(', ') + '. Those plans stay at their monthly price.';
    }
    var nNodes = document.querySelectorAll('[data-out="stackNotice"]');
    for (var n = 0; n < nNodes.length; n++) {
      nNodes[n].textContent = noticeTxt;
      if (noticeTxt) nNodes[n].removeAttribute('hidden'); else nNodes[n].setAttribute('hidden', '');
    }

    var host = document.getElementById('stackLines');
    if (host) {
      var rows = [];
      for (var i = 0; i < res.lines.length; i++) {
        var ln = res.lines[i];
        var sub;
        if (ln.monthly === 0) sub = 'Free plan';
        else if (ln.billedAnnually) sub = usdPrice(ln.annualTotal) + '/yr billed annually';
        else if (ln.hasAnnual) sub = usdPrice(ln.monthly) + '/mo \u00B7 ' + usdPrice(ln.annualTotal) + '/yr if annual';
        else sub = 'billed monthly only';
        rows.push('<li><span class="bk-label">' + escHtml(ln.toolName) + ' \u2014 <strong>' + escHtml(ln.planName) + '</strong><small>' + escHtml(sub) + '</small></span>' +
          '<span class="bk-value">' + money(ln.effectiveMonthly, 2) + '<small class="bk-sub">' + krw(ln.effectiveMonthly * usdKrw) + '</small></span></li>');
      }
      if (!rows.length) rows.push('<li><span class="bk-label">No plans selected yet.</span><span class="bk-value">$0.00</span></li>');
      rows.push('<li class="bk-total"><span class="bk-label">Total per month</span><span class="bk-value">' + money(res.effectiveMonthlyUsd, 2) + '</span></li>');
      rows.push('<li class="bk-total"><span class="bk-label">Total per year</span><span class="bk-value">' + money(res.annualTotalUsd, 2) + '</span></li>');
      host.innerHTML = rows.join('');
    }

    var ovHost = document.getElementById('stackOverlaps');
    if (ovHost) {
      if (!res.overlaps.length) {
        ovHost.innerHTML = '<p class="overlap-none">No overlapping capabilities among your paid plans.</p>';
      } else {
        var items = [];
        for (var o = 0; o < res.overlaps.length; o++) {
          var ov = res.overlaps[o];
          var labels = [], advice = '';
          for (var k = 0; k < ov.tags.length; k++) {
            labels.push(escHtml(ov.tags[k].label));
            if (!advice && ov.tags[k].advice) advice = escHtml(ov.tags[k].advice);
          }
          items.push('<li class="overlap-item"><strong>' + escHtml(ov.aName) + ' + ' + escHtml(ov.bName) + '</strong> share ' + labels.join(', ') + '. <span>' + advice + '</span></li>');
        }
        ovHost.innerHTML = '<p class="overlap-lead">' + res.overlapCount + (res.overlapCount === 1 ? ' overlapping pair' : ' overlapping pairs') + ' found \u2014 you may be paying twice for the same job:</p><ul class="overlap-list">' + items.join('') + '</ul>';
      }
    }
    renderAiTable();
  }
  function fetchAiCatalog() {
    if (typeof fetch !== 'function') return;
    fetch(rootPath() + 'data/ai-pricing.json')
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !Array.isArray(data.tools) || !data.tools.length) return;
        state.aiCatalog = data;
        renderAiSelects();
        renderAiTable();
        rerunAll();
      })
      .catch(function () { /* embedded snapshot stays in use */ });
  }
  function initAiPricing() {
    var holder = document.getElementById('aiPricingData');
    if (!holder) return;
    try { state.aiCatalog = JSON.parse(holder.textContent); } catch (e) { state.aiCatalog = null; }
    if (!state.aiCatalog || !Array.isArray(state.aiCatalog.tools)) return;
    state.aiDefaults = {};
    var sels = document.querySelectorAll('select[data-ai-tool]');
    for (var i = 0; i < sels.length; i++) state.aiDefaults[sels[i].getAttribute('data-ai-tool')] = sels[i].value;
    renderAiSelects();
    renderAiTable();
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var fb = t.closest('[data-ai-filter]');
      if (fb) { setAiFilter(fb.getAttribute('data-ai-filter')); return; }
      var bb = t.closest('[data-billing-set]');
      if (bb) { setAiBilling(bb.getAttribute('data-billing-set')); }
    });
    fetchAiCatalog();
  }

  /* =================== 7. Import duty & landed cost =================== */
  function updateImportDuty() {
    var destEl = document.querySelector('input[name="destination"]:checked');
    var dest = destEl ? destEl.value : 'KR';
    var category = rawVal('category') || 'apparel';
    toggle('.field-kr-only', dest === 'KR');
    toggle('.field-kr-custom', dest === 'KR' && category === 'custom');
    toggle('.field-us-only', dest === 'US');
    toggle('.field-custom-only', dest === 'CUSTOM');
    toggle('.note-kr', dest === 'KR');
    toggle('.note-us', dest === 'US');

    var cur = rawVal('currency') || 'USD';
    var sym = { USD: '$', EUR: '\u20AC', JPY: '\u00A5', GBP: '\u00A3', CNY: '\u00A5' }[cur] || '$';
    var symNodes = document.querySelectorAll('[data-cur-symbol]');
    for (var s = 0; s < symNodes.length; s++) symNodes[s].textContent = sym;
    var curNodes = document.querySelectorAll('[data-cur-label]');
    for (var c2 = 0; c2 < curNodes.length; c2++) curNodes[c2].textContent = cur;

    var r = C.importDuty({
      destination: dest,
      currency: cur,
      fx: state.fxRates,
      usdKrw: C.num(rawVal('fxRate')) || state.fxRates.KRW,
      origin: rawVal('origin') || 'US',
      category: category,
      itemPrice: rawVal('itemPrice'),
      shipping: rawVal('shipping'),
      insurance: rawVal('insurance'),
      customRatePct: dest === 'CUSTOM' ? rawVal('oDutyPct') : rawVal('krCustomRate'),
      customVatPct: rawVal('oVatPct'),
      usDutyPct: rawVal('usDutyPct')
    });

    setOut('landedKrw', krw(r.landedKrw));
    setOut('landedUsd', money(r.landedUsd, 2));
    setOut('usdKrwOut', fmtRate(r.usdKrw));
    setOut('goodsUsd', money(r.goodsUsd, 2));
    setOut('goodsKrw', krw(r.goodsKrw));
    setOut('shippingUsd', money(r.shippingUsd, 2));
    setOut('insuranceUsd', money(r.insuranceUsd, 2));
    setOut('customsValueUsd', money(r.customsValueUsd, 2));
    setOut('customsValueKrw', krw(r.customsValueKrw));
    setOut('dutyUsd', money(r.dutyUsd, 2));
    setOut('dutyKrw', krw(r.dutyKrw));
    setOut('dutyRatePct', r.dutyRatePct.toFixed(r.dutyRatePct % 1 === 0 ? 0 : 1) + '%');
    setOut('vatUsd', money(r.vatUsd, 2));
    setOut('vatKrw', krw(r.vatKrw));
    setOut('vatRateOut', r.vatExempt ? 'exempt' : (r.vatRatePct.toFixed(r.vatRatePct % 1 === 0 ? 0 : 1) + '%'));
    setOut('totalTaxUsd', money(r.totalTaxUsd, 2));
    setOut('totalTaxKrw', krw(r.totalTaxKrw));
    setOut('effectiveTaxPct', pct(r.effectiveTaxPct / 100, 1));
    setOut('thresholdUsd', r.thresholdApplies ? '$' + r.thresholdUsd : 'N/A');
    setOut('headroomUsd', r.thresholdApplies ? usdSigned(r.headroomUsd) : 'N/A');

    var label;
    if (r.destination === 'KR') label = r.categoryLabel + ' \u00B7 ' + r.dutyRatePct.toFixed(r.dutyRatePct % 1 === 0 ? 0 : 1) + '%';
    else if (r.destination === 'US') label = 'Assumed US rate \u00B7 ' + r.dutyRatePct.toFixed(r.dutyRatePct % 1 === 0 ? 0 : 1) + '%';
    else label = 'Custom rate \u00B7 ' + r.dutyRatePct.toFixed(r.dutyRatePct % 1 === 0 ? 0 : 1) + '%';
    setOut('dutyRateLabel', label);

    var badgeText, good;
    if (r.badge === 'exempt') { good = true; badgeText = 'Under $' + r.thresholdUsd + ' \u2014 duty & VAT exempt'; }
    else if (r.badge === 'us200') { good = true; badgeText = 'US-origin list clearance \u2014 within $200, exempt'; }
    else if (r.badge === 'over') {
      good = false;
      badgeText = (r.totalTaxUsd === 0) ? 'Over $' + r.thresholdUsd + ' \u2014 books: 0% duty, VAT-exempt' : 'Over $' + r.thresholdUsd + ' threshold \u2014 duty & VAT apply';
    } else if (r.badge === 'no-de-minimis') { good = false; badgeText = 'US: no de minimis \u2014 $800 exemption suspended'; }
    else { good = false; badgeText = 'Custom destination \u2014 duty & tax from $0'; }
    setOut('thresholdBadge', badgeText);
    var bNodes = document.querySelectorAll('[data-out="thresholdBadge"]');
    for (var b = 0; b < bNodes.length; b++) {
      bNodes[b].classList.toggle('pill-good', good);
      bNodes[b].classList.toggle('pill-bad', !good);
    }

    var note;
    if (r.destination === 'KR') {
      if (r.exempt) {
        note = r.badge === 'us200'
          ? 'Goods value ' + money(r.goodsUsd, 2) + ' is within the $200 US-origin list-clearance allowance (KORUS FTA express special). Duty and VAT are exempt.'
          : 'Goods value ' + money(r.goodsUsd, 2) + ' is within the $' + r.thresholdUsd + ' de minimis limit. Duty and VAT are exempt.';
      } else if (r.totalTaxUsd === 0) {
        note = 'Goods value ' + money(r.goodsUsd, 2) + ' exceeds $' + r.thresholdUsd + ', but books and print are 0% duty and VAT-exempt in Korea, so no tax is added.';
      } else {
        var why = (!r.usListClearanceAllowed && r.originUS)
          ? ' Health supplements and other excluded goods skip list clearance, so the $150 limit applies even to US-origin shipments.'
          : '';
        note = 'Goods value ' + money(r.goodsUsd, 2) + ' exceeds the $' + r.thresholdUsd + ' limit by ' + money(r.overByUsd, 2) +
          '. Duty and VAT apply to the whole customs value (' + money(r.customsValueUsd, 2) + ' incl. shipping and insurance), not only to the excess.' + why;
      }
    } else if (r.destination === 'US') {
      note = 'The US $800 de minimis exemption is suspended (EO 14324 for all countries from Aug 29, 2025; indefinitely for international mail from Jun 24, 2026). Duty applies from the first dollar at the HTS rate plus any country-of-origin tariff; informal entry is available up to $2,500.';
    } else {
      note = 'Custom destination: duty and tax are applied to the full customs value with no de minimis allowance. Enter your own duty and tax rates.';
    }
    setOut('thresholdNote', note);
  }

  var UPDATERS = {
    freelancer: updateFreelancer,
    trucking: updateTrucking,
    rental: updateRental,
    creator: updateCreator,
    hourly: updateHourly,
    'ai-pricing': updateAiPricing,
    'import-duty': updateImportDuty
  };

  /* ---------- Rate data (data/rates.json) + optional live FX ---------- */
  var state = {
    ratesLoaded: false,
    fxUserEdited: false,
    fxDefault: 1332.23,
    fxDefaultAsOf: '2027-01-01',
    fxLive: false,
    fxLiveDate: '',
    fxRates: { KRW: 1332.23, EUR: 0.94254, JPY: 162.57, GBP: 0.78582, CNY: 6.664 },
    aiCatalog: null,
    aiDefaults: null,
    aiBilling: 'monthly',
    aiFilter: 'all'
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

  function fmtFxRate(rate) {
    var n = Number(rate);
    if (!isFinite(n)) return DASH;
    var d = Math.abs(n) < 10 ? 4 : 2;
    return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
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

  function updateFXRatesLine() {
    var nodes = document.querySelectorAll('[data-out="fxRatesLine"]');
    if (!nodes.length) return;
    var r = state.fxRates;
    var txt = '1 USD = \u20AC' + fmtFxRate(r.EUR) + ' \u00B7 \u00A3' + fmtFxRate(r.GBP) + ' \u00B7 JP\u00A5' + fmtFxRate(r.JPY) + ' \u00B7 CN\u00A5' + fmtFxRate(r.CNY) + ' \u00B7 \u20A9' + fmtRate(r.KRW);
    txt += state.fxLive
      ? ' (live ECB reference' + (state.fxLiveDate ? ', ' + state.fxLiveDate : '') + ')'
      : ' (default rates as of ' + fmtDateHuman(state.fxDefaultAsOf) + ')';
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = txt;
  }

  function rerunAll() {
    var forms = document.querySelectorAll('form[data-calc]');
    for (var i = 0; i < forms.length; i++) {
      var fn = UPDATERS[forms[i].getAttribute('data-calc')];
      if (fn) fn();
    }
  }

  function hasFxConsumer() {
    return !!(document.querySelector('[data-out="fxBadge"]') || $('fxRate'));
  }

  function loadLiveFx(fx) {
    if (!fx || typeof fetch !== 'function') return;
    var url = fx.live_api_url_multi || fx.live_api_url;
    if (!url || !hasFxConsumer()) return;
    var done = false;
    function finish(map, date) {
      if (done) return;
      done = true;
      if (!map || !(map.KRW > 0)) {
        setFxBadge('default', state.fxDefault, fmtDateHuman(state.fxDefaultAsOf), '');
        updateFXRatesLine();
        return;
      }
      state.fxLive = true;
      state.fxLiveDate = date || '';
      var merged = {};
      Object.keys(state.fxRates).forEach(function (k) { merged[k] = state.fxRates[k]; });
      Object.keys(map).forEach(function (k) { if (map[k] > 0) merged[k] = map[k]; });
      state.fxRates = merged;
      if (!state.fxUserEdited) {
        var el = $('fxRate');
        if (el) el.value = String(Math.round(merged.KRW * 100) / 100);
      }
      setFxBadge('live', merged.KRW, date, fx.live_api_provider || '');
      updateFXRatesLine();
      rerunAll();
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
    fetch(url, opts)
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .then(function (data) {
        window.clearTimeout(timer);
        var map = {};
        var date = '';
        if (Array.isArray(data)) {
          for (var i = 0; i < data.length; i++) {
            var q = data[i] && (data[i].quote || data[i].rates);
            if (q && data[i].rate !== undefined) map[q] = C.num(data[i].rate);
            if (!date && data[i] && data[i].date) date = data[i].date;
          }
        } else if (data && data.rates && typeof data.rates === 'object') {
          Object.keys(data.rates).forEach(function (k) { map[k] = C.num(data.rates[k]); });
          date = data.date || '';
        }
        finish(map, date);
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
        if (def > 0) { state.fxDefault = def; state.fxRates.KRW = def; }
        if (fx.default_rates && typeof fx.default_rates === 'object') {
          Object.keys(fx.default_rates).forEach(function (k) {
            var v = C.num(fx.default_rates[k]);
            if (v > 0) state.fxRates[k] = v;
          });
        }
        if (fx.default_rate_as_of) state.fxDefaultAsOf = fx.default_rate_as_of;
        var el = $('fxRate');
        if (el && !state.fxUserEdited) el.value = String(state.fxDefault);
        setFxBadge('default', state.fxDefault, fmtDateHuman(state.fxDefaultAsOf), '');
        updateFXRatesLine();
      } else {
        updateFXRatesLine();
      }
      updateRatesDate();
      rerunAll();
      if (fx) loadLiveFx(fx);
      else if (hasFxConsumer()) loadLiveFx({ live_api_url: 'https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW', live_api_url_multi: 'https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW,EUR,JPY,GBP,CNY', live_api_provider: 'Frankfurter (ECB reference rates)' });
    } else {
      // rates.json unavailable: inline defaults in calc-core.js stay in effect
      updateRatesDate();
      setFxBadge('default', state.fxDefault, fmtDateHuman(state.fxDefaultAsOf), '');
      updateFXRatesLine();
      rerunAll();
      if (hasFxConsumer() || hasCreatorForm()) {
        loadLiveFx({
          live_api_url: 'https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW',
          live_api_url_multi: 'https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW,EUR,JPY,GBP,CNY',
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
    initAiPricing();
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
    updateFXRatesLine();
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
