/*!
 * SmartCalcs — Used Car Hub (/used-cars/)
 * Loads ../data/used-cars.json, renders the 84-model catalog with filters,
 * search, sorting and URL state, builds official marketplace search links
 * from affiliate_config templates, and runs the monthly payment + 5-year TCO
 * calculator. No dependencies, no external requests.
 */
(function () {
  'use strict';

  var DATA_URL = '../data/used-cars.json';
  var EV_KWH_PRICE = 0.16;      // default residential electricity $/kWh (editable via fuel field on EVs)
  var EV_GAL_EQUIV = 33.7;      // kWh in one gallon of gasoline (EPA MPGe definition)
  var DEFAULT_FUEL_PRICE = 3.50;
  var DEFAULTS = { price: 18500, down: 3000, apr: 8.5, term: 60, miles: 12000, mpg: 28, fuel: 3.50, ins: 1800, maint: 900 };

  var DATA = null;
  var MODELS = [];
  var AFF = null;
  var INDEX = {};               // id -> model
  var state = { q: '', budget: 'all', body: 'all', fuel: 'all', sort: 'featured' };
  var EXTRA_PARAMS = {};        // utm_* etc. kept in the URL when filters change
  var pickedId = null;

  var BUDGETS = ['all', 'under10', 'under15', 'under20', '15to20', '20to30', '30plus'];
  var BODIES = ['all', 'Sedan', 'SUV', 'Truck', 'Minivan', 'Hatchback', 'Coupe'];
  var FUELS = ['all', 'Gas', 'Hybrid', 'EV', 'hybrid-ev'];
  var SORTS = ['featured', 'price-asc', 'price-desc', 'mpg-desc', 'name'];
  var BUDGET_LABEL = { all: 'All budgets', under10: 'Under $10k', under15: 'Under $15k', under20: 'Under $20k', '15to20': '$15k–$20k', '20to30': '$20k–$30k', '30plus': '$30k+' };
  var FUEL_LABEL = { all: 'All fuel types', Gas: 'Gas', Hybrid: 'Hybrid', EV: 'EV', 'hybrid-ev': 'Hybrids & EVs' };

  var $ = function (id) { return document.getElementById(id); };
  var els = {};

  var fmt0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  var fmt2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var intf = new Intl.NumberFormat('en-US');
  function money0(v) { return fmt0.format(isFinite(v) ? v : 0); }
  function money2(v) { return fmt2.format(isFinite(v) ? v : 0); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function numVal(id, fallback) {
    var el = $(id);
    if (!el) return fallback;
    var v = parseFloat(el.value);
    return isFinite(v) ? v : (fallback === undefined ? 0 : fallback);
  }

  /* ------------------------------------------------------------------ *
   *  Affiliate / marketplace link builder
   * ------------------------------------------------------------------ */
  function tokenMap(m) {
    return {
      make: m.make,
      model: m.model,
      make_slug: m.make_slug,
      model_slug: m.model_slug,
      search_query: m.search_query,
      query: encodeURIComponent(m.keyword),
      zip: AFF && AFF.default_zip ? AFF.default_zip : '10001',
      radius: AFF && AFF.default_radius_miles ? AFF.default_radius_miles : 50,
      cargurus_id: m.cargurus_id || ''
    };
  }

  function fillTemplate(tpl, tokens) {
    return String(tpl).replace(/\{(\w+)\}/g, function (_, k) {
      return Object.prototype.hasOwnProperty.call(tokens, k) ? tokens[k] : '';
    });
  }

  function buildMarketUrl(key, m) {
    if (!AFF || !AFF.marketplaces || !AFF.marketplaces[key]) return '';
    var mk = AFF.marketplaces[key];
    var tpl = mk.search_url;
    if (key === 'cargurus' && !m.cargurus_id) tpl = mk.fallback_url;
    var organic = fillTemplate(tpl, tokenMap(m));
    if (AFF.enabled && mk.tracking_url && AFF.click_wrapper && AFF.click_wrapper.template) {
      return AFF.click_wrapper.template
        .replace('{tracking_url}', mk.tracking_url)
        .replace('{encoded_destination}', encodeURIComponent(organic));
    }
    return organic;
  }

  var CARD_MARKETS = ['cargurus', 'carvana', 'autotrader', 'cars_com'];

  /* ------------------------------------------------------------------ *
   *  Filtering / sorting
   * ------------------------------------------------------------------ */
  function matchBudget(m, v) {
    if (v === 'all') return true;
    if (v === 'under10' || v === 'under15' || v === 'under20') {
      var limit = v === 'under10' ? 10000 : v === 'under15' ? 15000 : 20000;
      return m.budget_low < limit;
    }
    return m.budget_band === v;
  }
  function matchFuel(m, v) {
    if (v === 'all') return true;
    if (v === 'hybrid-ev') return m.fuel_type === 'Hybrid' || m.fuel_type === 'EV';
    return m.fuel_type === v;
  }
  function matchQuery(m, q) {
    if (!q) return true;
    var tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    var hay = [m.make, m.model, m.keyword, m.body_style, m.body_group, m.fuel_type, m.budget_tier,
      (m.tags || []).join(' '), m.recommended_years].join(' ').toLowerCase();
    return tokens.every(function (t) { return hay.indexOf(t) !== -1; });
  }

  function getFiltered() {
    var out = MODELS.filter(function (m) {
      return matchBudget(m, state.budget) && (state.body === 'all' || m.body_group === state.body) &&
        matchFuel(m, state.fuel) && matchQuery(m, state.q);
    });
    var byIdx = function (a) { return a._idx; };
    if (state.sort === 'price-asc') out.sort(function (a, b) { return a.budget_low - b.budget_low || a.calc_default_price - b.calc_default_price || byIdx(a) - byIdx(b); });
    else if (state.sort === 'price-desc') out.sort(function (a, b) { return b.budget_high - a.budget_high || b.calc_default_price - a.calc_default_price || byIdx(a) - byIdx(b); });
    else if (state.sort === 'mpg-desc') out.sort(function (a, b) { return b.mpg_est - a.mpg_est || byIdx(a) - byIdx(b); });
    else if (state.sort === 'name') out.sort(function (a, b) { return a.keyword.localeCompare(b.keyword) || byIdx(a) - byIdx(b); });
    else out.sort(byIdx);
    return out;
  }

  /* ------------------------------------------------------------------ *
   *  Card rendering
   * ------------------------------------------------------------------ */
  function pillClass(fuel) {
    return fuel === 'Hybrid' ? 'pill-hybrid' : fuel === 'EV' ? 'pill-ev' : 'pill-gas';
  }

  function cardHtml(m) {
    var isEv = m.fuel_type === 'EV';
    var mpgUnit = isEv ? 'MPGe' : 'MPG';
    var links = CARD_MARKETS.map(function (key) {
      var mk = AFF.marketplaces[key];
      if (!mk) return '';
      var url = buildMarketUrl(key, m);
      var rel = AFF.enabled && mk.tracking_url ? 'sponsored noopener' : 'noopener';
      return '<a class="market-link' + (AFF.enabled && mk.tracking_url ? ' is-affiliate' : '') + '" href="' + esc(url) + '" target="_blank" rel="' + rel + '" data-market="' + key + '" data-model="' + esc(m.id) + '">' +
        esc(mk.button_label || ('Check ' + mk.label)) + ' <span class="ext" aria-hidden="true">↗</span></a>';
    }).join('');
    var edmunds = AFF.marketplaces.edmunds;
    var edmundsLink = '';
    if (edmunds) {
      var eu = buildMarketUrl('edmunds', m);
      var erel = AFF.enabled && edmunds.tracking_url ? 'sponsored noopener' : 'noopener';
      edmundsLink = '<div class="edmunds-link-row"><a class="edmunds-link" href="' + esc(eu) + '" target="_blank" rel="' + erel + '" data-market="edmunds" data-model="' + esc(m.id) + '">' + esc(edmunds.button_label || 'Edmunds price guide') + ' ↗</a></div>';
    }
    var picked = m.id === pickedId ? ' is-picked' : '';
    return '<article class="car-card' + picked + '" data-id="' + esc(m.id) + '" data-body="' + esc(m.body_group) + '" data-fuel="' + esc(m.fuel_type) + '" data-band="' + esc(m.budget_band) + '">' +
      '<div class="car-top">' +
        '<h3 class="car-name"><span class="make">' + esc(m.make) + '</span><span class="model">' + esc(m.model) + '</span></h3>' +
        '<div class="car-pills">' +
          '<span class="pill ' + pillClass(m.fuel_type) + '">' + esc(m.fuel_type) + '</span>' +
          '<span class="pill pill-tier">' + esc(m.budget_tier) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="car-meta"><span>' + esc(m.body_style) + '</span><span>' + esc(m.recommended_years) + '</span><span>' + intf.format(m.mpg_est) + ' ' + mpgUnit + ' combined (est.)</span></div>' +
      '<div class="car-figures">' +
        '<div class="car-fig"><span class="fig-label">Reference price band</span><span class="fig-value">' + esc(m.budget_tier) + '</span></div>' +
        '<div class="car-fig"><span class="fig-label">' + (isEv ? 'MPGe (est.)' : 'MPG combined (est.)') + '</span><span class="fig-value">' + intf.format(m.mpg_est) + ' <small>' + mpgUnit + '</small></span></div>' +
      '</div>' +
      '<div class="car-notes">' +
        '<p class="car-note good"><span class="ico" aria-hidden="true">✓</span><span><b>Strength:</b> ' + esc(m.strength) + '</span></p>' +
        '<p class="car-note watch"><span class="ico" aria-hidden="true">!</span><span><b>Watch out:</b> ' + esc(m.watch_out) + '</span></p>' +
      '</div>' +
      '<div class="car-actions">' +
        '<button type="button" class="btn btn-emerald btn-sm btn-calc" data-calc="' + esc(m.id) + '">Calculate TCO</button>' +
      '</div>' +
      '<div class="car-links">' + links + '</div>' +
      edmundsLink +
    '</article>';
  }

  /* ------------------------------------------------------------------ *
   *  Render finder
   * ------------------------------------------------------------------ */
  function renderFilterChips() {
    var groups = document.querySelectorAll('.filter-chips');
    for (var i = 0; i < groups.length; i++) {
      var key = groups[i].getAttribute('data-filter');
      var btns = groups[i].querySelectorAll('.filter-chip');
      for (var j = 0; j < btns.length; j++) {
        var val = btns[j].getAttribute('data-value');
        var active = state[key] === val;
        if (key === 'fuel' && state.fuel === 'hybrid-ev' && (val === 'Hybrid' || val === 'EV')) active = true;
        btns[j].classList.toggle('is-active', active);
        btns[j].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
  }

  function activeFilterText() {
    var parts = [];
    if (state.q) parts.push('Search: “' + state.q + '”');
    if (state.budget !== 'all') parts.push('Budget: ' + BUDGET_LABEL[state.budget]);
    if (state.body !== 'all') parts.push('Type: ' + (state.body === 'Coupe' ? 'Coupe' : state.body));
    if (state.fuel !== 'all') parts.push('Fuel: ' + FUEL_LABEL[state.fuel]);
    return parts.join(' · ');
  }

  function render() {
    var grid = els.carGrid;
    var list = getFiltered();
    var total = MODELS.length;
    els.resultCount.innerHTML = 'Showing <b>' + list.length + '</b> of ' + total + ' models';
    var af = activeFilterText();
    if (af) { els.activeFilters.textContent = af; els.activeFilters.hidden = false; }
    else { els.activeFilters.textContent = ''; els.activeFilters.hidden = true; }

    if (!list.length) {
      grid.innerHTML = '<div class="empty-state">' +
        '<h3>No models match those filters</h3>' +
        '<p>Try a wider budget band, another vehicle type, or clear the search box.</p>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="reset">Reset all filters</button>' +
        '</div>';
    } else {
      grid.innerHTML = list.map(cardHtml).join('');
    }
    renderFilterChips();
    syncUrl();
  }

  function syncUrl() {
    if (!window.history || !window.history.replaceState) return;
    var p = new URLSearchParams();
    Object.keys(EXTRA_PARAMS).forEach(function (k) { p.set(k, EXTRA_PARAMS[k]); });
    if (state.q) p.set('q', state.q);
    if (state.budget !== 'all') p.set('budget', state.budget);
    if (state.body !== 'all') p.set('body', state.body);
    if (state.fuel !== 'all') p.set('fuel', state.fuel);
    if (state.sort !== 'featured') p.set('sort', state.sort);
    var qs = p.toString();
    var url = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    try { window.history.replaceState(null, '', url); } catch (e) { /* file:// or sandboxed */ }
  }

  function readUrl() {
    var p = new URLSearchParams(window.location.search);
    var q = p.get('q');
    if (q) { state.q = q; if (els.modelSearch) els.modelSearch.value = q; }
    var b = (p.get('budget') || '').toLowerCase();
    if (BUDGETS.indexOf(b) !== -1) state.budget = b;
    var body = p.get('body') || '';
    var bodyHit = BODIES.filter(function (x) { return x.toLowerCase() === body.toLowerCase(); })[0];
    if (bodyHit) state.body = bodyHit;
    var fuel = (p.get('fuel') || '').toLowerCase();
    var fuelHit = FUELS.filter(function (x) { return x.toLowerCase() === fuel; })[0];
    if (fuelHit) state.fuel = fuelHit;
    var sort = (p.get('sort') || '').toLowerCase();
    if (SORTS.indexOf(sort) !== -1) state.sort = sort;
    if (els.sortSelect) els.sortSelect.value = state.sort;
    // keep tracking parameters (utm_*, ref, etc.) untouched
    var ours = ['q', 'budget', 'body', 'fuel', 'sort'];
    p.forEach(function (v, k) { if (ours.indexOf(k) === -1) EXTRA_PARAMS[k] = v; });
  }

  var PRESETS = {
    'under10': { budget: 'under10' },
    'under15': { budget: 'under15' },
    'suv-under-20': { body: 'SUV', budget: 'under20' },
    'hybrid-ev': { fuel: 'hybrid-ev' },
    'trucks': { body: 'Truck' },
    'reset': {}
  };

  function applyPreset(name) {
    var preset = PRESETS[name];
    if (!preset) return;
    state.q = ''; state.budget = 'all'; state.body = 'all'; state.fuel = 'all';
    if (els.modelSearch) els.modelSearch.value = '';
    Object.keys(preset).forEach(function (k) { state[k] = preset[k]; });
    render();
    scrollToEl(els.finderTitle);
  }

  function scrollToEl(el) {
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.pageYOffset - 76;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }

  /* ------------------------------------------------------------------ *
   *  TCO calculator
   * ------------------------------------------------------------------ */
  function readInputs() {
    var price = clamp(numVal('priceInput', DEFAULTS.price), 0, 250000);
    var down = clamp(numVal('downInput', DEFAULTS.down), 0, 250000);
    var apr = clamp(numVal('aprInput', DEFAULTS.apr), 0, 35);
    var term = parseInt(els.termSelect.value, 10) || 60;
    var miles = clamp(numVal('milesInput', DEFAULTS.miles), 0, 100000);
    var mpg = clamp(numVal('mpgInput', DEFAULTS.mpg), 0, 200);
    var fuel = clamp(numVal('fuelInput', DEFAULTS.fuel), 0, 30);
    var ins = clamp(numVal('insInput', DEFAULTS.ins), 0, 50000);
    var maint = clamp(numVal('maintInput', DEFAULTS.maint), 0, 50000);
    return { price: price, down: down, apr: apr, term: term, miles: miles, mpg: mpg, fuel: fuel, ins: ins, maint: maint };
  }

  function computeTCO(i) {
    var price = i.price;
    var down = Math.min(i.down, price);
    var financed = Math.max(0, price - down);
    var r = i.apr / 100 / 12;
    var n = i.term;
    var pmt = 0;
    if (financed > 0 && n > 0) {
      pmt = r === 0 ? financed / n : (financed * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    }
    var totalLoanPaid = pmt * n;
    var interest = Math.max(0, totalLoanPaid - financed);
    var monthsIn5 = Math.min(n, 60);
    var payments5 = pmt * monthsIn5;
    var fuelYear = i.mpg > 0 ? (i.miles / i.mpg) * i.fuel : 0;
    var fuel5 = fuelYear * 5;
    var ins5 = i.ins * 5;
    var maint5 = i.maint * 5;
    var total5 = down + payments5 + fuel5 + ins5 + maint5;
    var miles5 = i.miles * 5;
    return {
      down: down, financed: financed, pmt: pmt, term: n, interest: interest, monthsIn5: monthsIn5,
      payments5: payments5, fuelYear: fuelYear, fuel5: fuel5, ins5: ins5, maint5: maint5,
      total5: total5, perMile: miles5 > 0 ? total5 / miles5 : 0, monthlyAllIn: total5 / 60
    };
  }

  function setSeg(id, value, total) {
    var el = $(id);
    if (!el) return;
    var pct = total > 0 ? (value / total) * 100 : 0;
    el.style.width = pct.toFixed(2) + '%';
  }

  function runCalc() {
    var i = readInputs();
    var c = computeTCO(i);
    var isEvMode = document.body.getAttribute('data-calc-fuel') === 'EV';

    els.heroMonthly.innerHTML = money0(c.pmt) + '<small>/mo</small>';
    els.heroTotal.textContent = money0(c.total5);
    els.heroPerMile.textContent = money2(c.perMile);

    els.statFinanced.textContent = money0(c.financed);
    els.statFinancedNote.textContent = c.financed > 0 ? 'price − down payment' : 'no loan needed';
    els.statInterest.textContent = money0(c.interest);
    els.statInterestNote.textContent = c.pmt > 0 ? (c.term + ' payments of ' + money0(c.pmt)) : 'no loan';
    els.statFuelYear.textContent = money0(c.fuelYear);
    els.statFuelNote.textContent = intf.format(i.miles) + ' mi ÷ ' + i.mpg + (isEvMode ? ' MPGe' : ' MPG') + ' × ' + money2(i.fuel) + '/gal';

    setSeg('segDown', c.down, c.total5);
    setSeg('segLoan', c.payments5, c.total5);
    setSeg('segFuel', c.fuel5, c.total5);
    setSeg('segIns', c.ins5, c.total5);
    setSeg('segMaint', c.maint5, c.total5);

    $('legDown').textContent = money0(c.down);
    $('legLoan').textContent = money0(c.payments5);
    $('legFuel').textContent = money0(c.fuel5);
    $('legIns').textContent = money0(c.ins5);
    $('legMaint').textContent = money0(c.maint5);

    $('bkDown').textContent = money0(c.down);
    $('bkLoan').textContent = money0(c.payments5);
    var loanSub = c.pmt > 0
      ? (c.monthsIn5 + ' payment' + (c.monthsIn5 === 1 ? '' : 's') + ' of ' + money0(c.pmt) + (c.term > 60 ? ' (loan continues past year 5)' : ''))
      : 'no loan — paid in full at purchase';
    $('bkLoanSub').textContent = loanSub;
    $('bkFuelSub').textContent = intf.format(i.miles) + ' mi/yr at ' + i.mpg + (isEvMode ? ' MPGe' : ' MPG');
    $('bkFuel').textContent = money0(c.fuel5);
    $('bkIns').textContent = money0(c.ins5);
    $('bkIns').previousElementSibling.querySelector('small').textContent = money0(i.ins) + ' per year';
    $('bkMaint').textContent = money0(c.maint5);
    $('bkMaint').previousElementSibling.querySelector('small').textContent = money0(i.maint) + ' per year';
    $('bkTotal').textContent = money0(c.total5);
    $('bkMonthlyAll').textContent = money0(c.monthlyAllIn);

    var note = '<strong>What this includes:</strong> down payment, loan principal and interest paid in the first 60 months, fuel, insurance and maintenance estimates. It does <strong>not</strong> include sales tax, registration, dealer fees or depreciation, and it does not subtract resale value.';
    if (i.down >= i.price && i.price > 0) {
      note += ' <strong>No loan:</strong> your down payment covers the full vehicle price, so there is no monthly payment.';
    } else if (c.term > 60) {
      note += ' <strong>Heads-up:</strong> your ' + c.term + '-month loan still has payments after year 5 — the 5-year total counts only the first 60 payments.';
    } else if (c.term < 60 && c.pmt > 0) {
      note += ' <strong>Heads-up:</strong> the loan is paid off in ' + c.term + ' months, so months ' + (c.term + 1) + '–60 carry no loan payment.';
    }
    els.paymentNote.innerHTML = note;
    document.body.setAttribute('data-calc-total', String(Math.round(c.total5)));
    document.body.setAttribute('data-calc-monthly', String(Math.round(c.pmt)));
  }

  function setFuelMode(fuelType) {
    var isEv = fuelType === 'EV';
    document.body.setAttribute('data-calc-fuel', fuelType || 'Gas');
    if (els.mpgLabel) els.mpgLabel.innerHTML = (isEv ? 'Combined MPGe' : 'Combined MPG') + ' <span class="tag">est.</span>';
    if (els.fuelLabel) els.fuelLabel.textContent = 'Fuel price';
    if (els.fuelSuffix) els.fuelSuffix.textContent = isEv ? '/gal-eq' : '/gal';
    if (els.fuelModeNote) els.fuelModeNote.textContent = isEv
      ? 'EV mode: fuel price is the cost per gallon-equivalent (electricity $/kWh × 33.7). Default uses $' + EV_KWH_PRICE.toFixed(2) + '/kWh ≈ $' + (EV_KWH_PRICE * EV_GAL_EQUIV).toFixed(2) + '.'
      : 'EVs: enter electricity as $ per gallon-equivalent (kWh × 33.7).';
  }

  function pickModel(id) {
    var m = INDEX[id];
    if (!m) return;
    pickedId = id;
    var isEv = m.fuel_type === 'EV';
    els.priceInput.value = m.calc_default_price;
    els.mpgInput.value = m.mpg_est;
    els.fuelInput.value = isEv ? (EV_KWH_PRICE * EV_GAL_EQUIV).toFixed(2) : DEFAULT_FUEL_PRICE.toFixed(2);
    setFuelMode(m.fuel_type);
    els.calcVehicle.hidden = false;
    els.calcVehicleName.textContent = m.make + ' ' + m.model;
    els.calcVehicleMeta.textContent = m.recommended_years + ' · ' + m.budget_tier + ' band · ' + m.mpg_est + (isEv ? ' MPGe' : ' MPG') + ' est.';
    // highlight the picked card
    var cards = els.carGrid.querySelectorAll('.car-card');
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('is-picked', cards[i].getAttribute('data-id') === id);
    runCalc();
    scrollToEl($('calcTitle'));
    try { $('calcTitle').focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
  }

  function resetCalc() {
    els.priceInput.value = DEFAULTS.price;
    els.downInput.value = DEFAULTS.down;
    els.aprInput.value = DEFAULTS.apr;
    els.termSelect.value = String(DEFAULTS.term);
    els.milesInput.value = DEFAULTS.miles;
    els.mpgInput.value = DEFAULTS.mpg;
    els.fuelInput.value = DEFAULTS.fuel.toFixed(2);
    els.insInput.value = DEFAULTS.ins;
    els.maintInput.value = DEFAULTS.maint;
    pickedId = null;
    els.calcVehicle.hidden = true;
    setFuelMode('Gas');
    var picked = els.carGrid.querySelectorAll('.car-card.is-picked');
    for (var i = 0; i < picked.length; i++) picked[i].classList.remove('is-picked');
    runCalc();
  }

  /* ------------------------------------------------------------------ *
   *  Events
   * ------------------------------------------------------------------ */
  function bind() {
    els.modelSearch.addEventListener('input', function () {
      state.q = this.value.trim();
      render();
    });

    els.sortSelect.addEventListener('change', function () {
      state.sort = SORTS.indexOf(this.value) !== -1 ? this.value : 'featured';
      render();
    });

    var chipGroups = document.querySelectorAll('.filter-chips');
    for (var g = 0; g < chipGroups.length; g++) {
      chipGroups[g].addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('.filter-chip') : null;
        if (!btn || !this.contains(btn)) return;
        var key = this.getAttribute('data-filter');
        var val = btn.getAttribute('data-value');
        state[key] = val;
        render();
      });
    }

    var quickBtns = document.querySelectorAll('.quick-chip');
    for (var q = 0; q < quickBtns.length; q++) {
      quickBtns[q].addEventListener('click', function () { applyPreset(this.getAttribute('data-preset')); });
    }

    els.carGrid.addEventListener('click', function (ev) {
      var t = ev.target;
      var calcBtn = t.closest ? t.closest('[data-calc]') : null;
      if (calcBtn) { pickModel(calcBtn.getAttribute('data-calc')); return; }
      var resetBtn = t.closest ? t.closest('[data-action="reset"]') : null;
      if (resetBtn) { applyPreset('reset'); return; }
    });

    els.tcoForm.addEventListener('input', runCalc);
    els.tcoForm.addEventListener('change', runCalc);
    els.tcoForm.addEventListener('submit', function (ev) { ev.preventDefault(); runCalc(); });
    $('resetCalcBtn').addEventListener('click', resetCalc);
  }

  /* ------------------------------------------------------------------ *
   *  Boot
   * ------------------------------------------------------------------ */
  function applyDisclosure() {
    var el = $('ftcDisclosure');
    if (!el || !AFF) return;
    var anyTracking = Object.keys(AFF.marketplaces || {}).some(function (k) { return AFF.enabled && AFF.marketplaces[k].tracking_url; });
    if (anyTracking) {
      el.textContent = AFF.disclosure_affiliate;
      el.classList.add('is-affiliate');
    } else {
      el.textContent = AFF.disclosure_short;
    }
  }

  function init() {
    els.carGrid = $('carGrid');
    els.resultCount = $('resultCount');
    els.activeFilters = $('activeFilters');
    els.modelSearch = $('modelSearch');
    els.sortSelect = $('sortSelect');
    els.tcoForm = $('tcoForm');
    els.priceInput = $('priceInput');
    els.downInput = $('downInput');
    els.aprInput = $('aprInput');
    els.termSelect = $('termSelect');
    els.milesInput = $('milesInput');
    els.mpgInput = $('mpgInput');
    els.fuelInput = $('fuelInput');
    els.insInput = $('insInput');
    els.maintInput = $('maintInput');
    els.calcVehicle = $('calcVehicle');
    els.calcVehicleName = $('calcVehicleName');
    els.calcVehicleMeta = $('calcVehicleMeta');
    els.mpgLabel = $('mpgLabel');
    els.fuelLabel = $('fuelLabel');
    els.fuelSuffix = $('fuelSuffix');
    els.fuelModeNote = $('fuelModeNote');
    els.paymentNote = $('paymentNote');
    els.heroMonthly = $('heroMonthly');
    els.heroTotal = $('heroTotal');
    els.heroPerMile = $('heroPerMile');
    els.statFinanced = $('statFinanced');
    els.statFinancedNote = $('statFinancedNote');
    els.statInterest = $('statInterest');
    els.statInterestNote = $('statInterestNote');
    els.statFuelYear = $('statFuelYear');
    els.statFuelNote = $('statFuelNote');
    els.finderTitle = $('finderTitle');

    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        DATA = data;
        AFF = data.affiliate_config;
        MODELS = (data.models || []).map(function (m, idx) { m._idx = idx; INDEX[m.id] = m; return m; });
        if ($('statCount')) $('statCount').textContent = MODELS.length;
        if ($('statHybrid')) $('statHybrid').textContent = MODELS.filter(function (m) { return m.fuel_type === 'Hybrid'; }).length;
        if ($('statEv')) $('statEv').textContent = MODELS.filter(function (m) { return m.fuel_type === 'EV'; }).length;
        applyDisclosure();
        setFuelMode('Gas');
        bind();
        readUrl();
        render();
        runCalc();
        document.body.setAttribute('data-models-ready', 'true');
        window.__usedCarsReady = true;
      })
      .catch(function (err) {
        els.resultCount.textContent = 'Could not load model data';
        els.carGrid.innerHTML = '<div class="load-error">The used-car data file could not be loaded (' + esc(err.message) + '). Open this page through the site (or a local web server) so <code>data/used-cars.json</code> can be fetched.</div>';
        runCalc();
      });
  }

  // Public hook for QA and for future Smartcalcs integration
  window.UsedCarsHub = {
    getState: function () { return Object.assign({}, state); },
    setState: function (patch) { Object.assign(state, patch || {}); render(); },
    getFilteredIds: function () { return getFiltered().map(function (m) { return m.id; }); },
    pickModel: pickModel,
    resetCalc: resetCalc,
    recalc: runCalc,
    computeTCO: computeTCO,
    buildMarketUrl: buildMarketUrl,
    getModels: function () { return MODELS; },
    getAffiliateConfig: function () { return AFF; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
