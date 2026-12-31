/*!
 * SmartCalcs calculation core — pure functions, no DOM dependencies.
 * Works in the browser (window.CalcCore) and in tests (module.exports).
 *
 * Tax constants are 2026 figures for a single filer (IRS Rev. Proc. 2025-32;
 * SSA 2026 Social Security wage base $184,500). Estimates only — not tax advice.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function num(v, fallback) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : (fallback || 0);
    const cleaned = String(v == null ? '' : v).replace(/[^0-9.\-]/g, '');
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : (fallback || 0);
  }
  function atLeastZero(x) { return x > 0 ? x : 0; }

  /* ---------- 2026 tax constants (single filer) ---------- */
  var TAX = {
    year: 2026,
    standardDeductionSingle: 16100,
    bracketsSingle: [
      { upTo: 12400, rate: 0.10 },
      { upTo: 50400, rate: 0.12 },
      { upTo: 105700, rate: 0.22 },
      { upTo: 201775, rate: 0.24 },
      { upTo: 256225, rate: 0.32 },
      { upTo: 640600, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 }
    ],
    seFactor: 0.9235,
    ssRate: 0.124,
    medicareRate: 0.029,
    addlMedicareRate: 0.009,
    addlMedicareThresholdSingle: 200000,
    ssWageBase: 184500,
    seMinNetEarnings: 400
  };

  function federalIncomeTaxSingle(taxableIncome) {
    var income = atLeastZero(taxableIncome);
    var tax = 0;
    var prev = 0;
    for (var i = 0; i < TAX.bracketsSingle.length; i++) {
      var b = TAX.bracketsSingle[i];
      if (income > prev) {
        tax += (Math.min(income, b.upTo) - prev) * b.rate;
      }
      prev = b.upTo;
      if (income <= b.upTo) break;
    }
    return tax;
  }

  function selfEmploymentTax(netProfit) {
    var profit = atLeastZero(netProfit);
    var seEarnings = profit * TAX.seFactor;
    if (seEarnings < TAX.seMinNetEarnings) {
      return {
        seEarnings: seEarnings, socialSecurity: 0, medicare: 0,
        additionalMedicare: 0, total: 0, deductibleHalf: 0
      };
    }
    var ssBase = Math.min(seEarnings, TAX.ssWageBase);
    var socialSecurity = ssBase * TAX.ssRate;
    var medicare = seEarnings * TAX.medicareRate;
    var additionalMedicare = Math.max(0, seEarnings - TAX.addlMedicareThresholdSingle) * TAX.addlMedicareRate;
    var total = socialSecurity + medicare + additionalMedicare;
    return {
      seEarnings: seEarnings,
      socialSecurity: socialSecurity,
      medicare: medicare,
      additionalMedicare: additionalMedicare,
      total: total,
      deductibleHalf: total * 0.5
    };
  }

  /* ---------- 1. Freelancer / Self-Employed Tax & Break-Even ---------- */
  function freelancerTax(input) {
    var raw = input || {};
    var isMonthly = raw.incomePeriod === 'monthly';
    var grossEntered = atLeastZero(num(raw.grossIncome));
    var gross = isMonthly ? grossEntered * 12 : grossEntered;
    var expenses = atLeastZero(num(raw.expenses));
    var feePct = Math.max(0, Math.min(100, num(raw.feePct)));
    var stateRatePct = Math.max(0, Math.min(25, num(raw.stateRatePct)));
    var hoursPerWeek = atLeastZero(num(raw.hoursPerWeek));
    var targetTakeHome = atLeastZero(num(raw.targetTakeHome));
    var totalHours = hoursPerWeek * 52;

    function compute(g) {
      var platformFees = g * feePct / 100;
      var netProfit = g - expenses - platformFees;
      var taxableProfit = atLeastZero(netProfit);
      var se = selfEmploymentTax(netProfit);
      var federalTaxable = atLeastZero(taxableProfit - se.deductibleHalf - TAX.standardDeductionSingle);
      var federalTax = federalIncomeTaxSingle(federalTaxable);
      var stateTax = taxableProfit * stateRatePct / 100;
      var totalTax = se.total + federalTax + stateTax;
      var afterTax = netProfit - totalTax;
      return {
        platformFees: platformFees, netProfit: netProfit, taxableProfit: taxableProfit,
        se: se, federalTaxable: federalTaxable, federalTax: federalTax,
        stateTax: stateTax, totalTax: totalTax, afterTax: afterTax
      };
    }

    function solveGross(target) {
      var lo = 0;
      var hi = Math.max(10000, expenses * 2 + 1000);
      var guard = 0;
      while (compute(hi).afterTax < target && guard < 80) { hi *= 2; guard++; }
      if (compute(hi).afterTax < target) return NaN;
      for (var i = 0; i < 120; i++) {
        var mid = (lo + hi) / 2;
        if (compute(mid).afterTax < target) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    }

    var c = compute(gross);
    var breakEvenGross = solveGross(0);
    var requiredGross = solveGross(targetTakeHome);

    return {
      incomePeriod: isMonthly ? 'monthly' : 'annual',
      grossEntered: grossEntered,
      gross: gross,
      expenses: expenses,
      platformFees: c.platformFees,
      netProfit: c.netProfit,
      seEarnings: c.se.seEarnings,
      socialSecurity: c.se.socialSecurity,
      medicare: c.se.medicare,
      additionalMedicare: c.se.additionalMedicare,
      seTax: c.se.total,
      seDeductible: c.se.deductibleHalf,
      federalTaxable: c.federalTaxable,
      federalTax: c.federalTax,
      stateTax: c.stateTax,
      totalTax: c.totalTax,
      quarterlyTax: c.totalTax / 4,
      afterTax: c.afterTax,
      monthlyAfterTax: c.afterTax / 12,
      effectiveTaxRate: c.netProfit > 0 ? c.totalTax / c.netProfit : 0,
      totalHours: totalHours,
      effectiveHourly: totalHours > 0 ? c.afterTax / totalHours : 0,
      breakEvenGross: breakEvenGross,
      breakEvenHourly: totalHours > 0 ? breakEvenGross / totalHours : 0,
      requiredGross: requiredGross,
      requiredHourly: totalHours > 0 ? requiredGross / totalHours : 0,
      targetTakeHome: targetTakeHome
    };
  }

  /* ---------- 2. Owner-Operator Trucking CPM & Load Profit ---------- */
  function truckingCpm(input) {
    var raw = input || {};
    var loadPay = atLeastZero(num(raw.loadPay));
    var loadedMiles = atLeastZero(num(raw.loadedMiles));
    var deadheadMiles = atLeastZero(num(raw.deadheadMiles));
    var mpg = num(raw.mpg);
    var dieselPrice = atLeastZero(num(raw.dieselPrice));
    var monthlyFixed = atLeastZero(num(raw.monthlyFixed));
    var monthlyTargetMiles = atLeastZero(num(raw.monthlyTargetMiles));
    var maintPerMile = atLeastZero(num(raw.maintPerMile));
    var factoringPct = Math.max(0, Math.min(100, num(raw.factoringPct)));

    var totalMiles = loadedMiles + deadheadMiles;
    var fuelCost = mpg > 0 ? (totalMiles / mpg) * dieselPrice : 0;
    var maintenanceCost = totalMiles * maintPerMile;
    var fixedCostPerMile = monthlyTargetMiles > 0 ? monthlyFixed / monthlyTargetMiles : 0;
    var fixedCostAllocated = totalMiles * fixedCostPerMile;
    var factoringFee = loadPay * factoringPct / 100;
    var operatingCost = fuelCost + maintenanceCost + fixedCostAllocated;
    var totalCost = operatingCost + factoringFee;
    var netProfit = loadPay - totalCost;
    var costPerMile = totalMiles > 0 ? operatingCost / totalMiles : 0;
    var allInCostPerMile = totalMiles > 0 ? totalCost / totalMiles : 0;
    var netAfterFactoring = loadPay - factoringFee;
    var effectiveRatePerMile = totalMiles > 0 ? netAfterFactoring / totalMiles : 0;
    var effectiveRatePerLoadedMile = loadedMiles > 0 ? netAfterFactoring / loadedMiles : 0;
    var profitPerMile = totalMiles > 0 ? netProfit / totalMiles : 0;
    var factorKeep = 1 - factoringPct / 100;
    var breakEvenLoadPay = factorKeep > 0 ? operatingCost / factorKeep : NaN;
    var breakEvenRatePerMile = totalMiles > 0 && Number.isFinite(breakEvenLoadPay)
      ? breakEvenLoadPay / totalMiles : 0;
    var marginPct = loadPay > 0 ? netProfit / loadPay : 0;

    return {
      loadPay: loadPay,
      loadedMiles: loadedMiles,
      deadheadMiles: deadheadMiles,
      totalMiles: totalMiles,
      mpg: mpg,
      dieselPrice: dieselPrice,
      fuelCost: fuelCost,
      maintenanceCost: maintenanceCost,
      monthlyFixed: monthlyFixed,
      monthlyTargetMiles: monthlyTargetMiles,
      fixedCostPerMile: fixedCostPerMile,
      fixedCostAllocated: fixedCostAllocated,
      factoringPct: factoringPct,
      factoringFee: factoringFee,
      operatingCost: operatingCost,
      totalCost: totalCost,
      netProfit: netProfit,
      costPerMile: costPerMile,
      allInCostPerMile: allInCostPerMile,
      effectiveRatePerMile: effectiveRatePerMile,
      effectiveRatePerLoadedMile: effectiveRatePerLoadedMile,
      profitPerMile: profitPerMile,
      breakEvenLoadPay: breakEvenLoadPay,
      breakEvenRatePerMile: breakEvenRatePerMile,
      marginPct: marginPct
    };
  }

  /* ---------- 3. Commercial & Rental Property Yield ---------- */
  function rentalYield(input) {
    var raw = input || {};
    var price = atLeastZero(num(raw.price));
    var downPct = Math.max(0, Math.min(100, num(raw.downPct)));
    var ratePct = atLeastZero(num(raw.ratePct));
    var termYears = atLeastZero(num(raw.termYears));
    var monthlyRent = atLeastZero(num(raw.monthlyRent));
    var vacancyPct = Math.max(0, Math.min(100, num(raw.vacancyPct)));
    var management = atLeastZero(num(raw.management));
    var propertyTax = atLeastZero(num(raw.propertyTax));
    var insurance = atLeastZero(num(raw.insurance));
    var maintenance = atLeastZero(num(raw.maintenance));

    var downPayment = price * downPct / 100;
    var loanAmount = price - downPayment;
    var months = Math.round(termYears * 12);
    var monthlyRate = ratePct / 100 / 12;
    var monthlyPI = 0;
    if (loanAmount > 0 && months > 0) {
      monthlyPI = monthlyRate === 0
        ? loanAmount / months
        : loanAmount * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    }
    var annualDebtService = monthlyPI * 12;
    var grossRentAnnual = monthlyRent * 12;
    var vacancyLoss = grossRentAnnual * vacancyPct / 100;
    var effectiveGrossIncome = grossRentAnnual - vacancyLoss;
    var operatingExpensesAnnual = (management + propertyTax + insurance + maintenance) * 12;
    var noi = effectiveGrossIncome - operatingExpensesAnnual;
    var capRate = price > 0 ? noi / price : 0;
    var grossYield = price > 0 ? grossRentAnnual / price : 0;
    var cashInvested = downPayment;
    var annualCashFlow = noi - annualDebtService;
    var monthlyCashFlow = annualCashFlow / 12;
    var cashOnCash = cashInvested > 0 ? annualCashFlow / cashInvested : 0;
    var hasLoan = annualDebtService > 0;
    var dscr = hasLoan ? noi / annualDebtService : null;
    var expenseRatio = effectiveGrossIncome > 0 ? operatingExpensesAnnual / effectiveGrossIncome : 0;

    return {
      price: price,
      downPct: downPct,
      downPayment: downPayment,
      loanAmount: loanAmount,
      ratePct: ratePct,
      termYears: termYears,
      monthlyRent: monthlyRent,
      vacancyPct: vacancyPct,
      monthlyPI: monthlyPI,
      annualDebtService: annualDebtService,
      grossRentAnnual: grossRentAnnual,
      vacancyLoss: vacancyLoss,
      effectiveGrossIncome: effectiveGrossIncome,
      operatingExpensesAnnual: operatingExpensesAnnual,
      operatingExpensesMonthly: management + propertyTax + insurance + maintenance,
      noi: noi,
      capRate: capRate,
      grossYield: grossYield,
      cashInvested: cashInvested,
      annualCashFlow: annualCashFlow,
      monthlyCashFlow: monthlyCashFlow,
      cashOnCash: cashOnCash,
      hasLoan: hasLoan,
      dscr: dscr,
      expenseRatio: expenseRatio
    };
  }

  /* ---------- 4. Global Creator & Publishing Net Payout ---------- */
  var CREATOR_PRESETS = {
    kdp70: { label: 'Amazon KDP eBook — 70% royalty', kind: 'kdp', royalty: 0.70 },
    kdp35: { label: 'Amazon KDP eBook — 35% royalty', kind: 'kdp', royalty: 0.35 },
    gplay15: { label: 'Google Play — 15% fee', kind: 'percent', feePct: 15 },
    gplay30: { label: 'Google Play — 30% fee', kind: 'percent', feePct: 30 },
    stripe: { label: 'Stripe — 2.9% + $0.30', kind: 'percent_fixed', feePct: 2.9, fixedFee: 0.30 },
    paypal: { label: 'PayPal Checkout — 3.49% + $0.49', kind: 'percent_fixed', feePct: 3.49, fixedFee: 0.49 },
    custom: { label: 'Custom fee', kind: 'custom' }
  };
  var KDP = {
    rate70: 0.70,
    rate35: 0.35,
    min70: 2.99,
    max70: 12.99,
    deliveryPerMb: 0.15,
    deliveryMin: 0.01
  };

  /* ---------- Runtime rate overrides (loaded from data/rates.json) ---------- */
  var META = { ratesUpdatedAt: '2027-01-01', fx: null };

  /* ---------- 7. Overseas shopping / import duty constants (Korea default) ---------- */
  var IMPORT_CONFIG = {
    kr: { deMinimisUsd: 150, usListClearanceUsd: 200, vatRate: 0.10 },
    us: { deMinimisUsd: 0, informalEntryLimitUsd: 2500 },
    fx: { KRW: 1332.23, EUR: 0.94254, JPY: 162.57, GBP: 0.78582, CNY: 6.664 },
    presets: {
      apparel: { label: 'Clothing & apparel', ratePct: 13, vatExempt: false, listClearance: true },
      shoes: { label: 'Shoes & footwear', ratePct: 13, vatExempt: false, listClearance: true },
      electronics: { label: 'Electronics & gadgets', ratePct: 8, vatExempt: false, listClearance: true },
      supplements: { label: 'Health supplements', ratePct: 8, vatExempt: false, listClearance: false },
      books: { label: 'Books & print', ratePct: 0, vatExempt: true, listClearance: true },
      general: { label: 'General goods (other)', ratePct: 8, vatExempt: false, listClearance: true },
      custom: { label: 'Custom duty rate', ratePct: 0, vatExempt: false, listClearance: true, custom: true }
    }
  };

  function applyRates(rates) {
    if (!rates || typeof rates !== 'object') return false;
    var changed = false;
    if (rates.rates_updated_at) { META.ratesUpdatedAt = String(rates.rates_updated_at); changed = true; }

    var f = rates.us_federal || {};
    if (f.tax_year) TAX.year = num(f.tax_year);
    if (num(f.standard_deduction) > 0) { TAX.standardDeductionSingle = num(f.standard_deduction); changed = true; }
    if (Array.isArray(f.brackets) && f.brackets.length) {
      var br = [];
      for (var i = 0; i < f.brackets.length; i++) {
        var b = f.brackets[i];
        if (Array.isArray(b)) {
          br.push({ upTo: (b[0] === null || b[0] === undefined) ? Infinity : num(b[0]), rate: num(b[1]) });
        } else if (b && typeof b === 'object') {
          br.push({ upTo: (b.upTo === null || b.upTo === undefined) ? Infinity : num(b.upTo), rate: num(b.rate) });
        }
      }
      if (br.length) { TAX.bracketsSingle = br; changed = true; }
    }

    var se = rates.self_employment || {};
    if (num(se.net_earnings_factor) > 0) TAX.seFactor = num(se.net_earnings_factor);
    if (num(se.social_security_rate) > 0) TAX.ssRate = num(se.social_security_rate);
    if (num(se.medicare_rate) > 0) TAX.medicareRate = num(se.medicare_rate);
    if (se.additional_medicare_rate !== undefined) TAX.addlMedicareRate = num(se.additional_medicare_rate);
    if (se.additional_medicare_threshold_single !== undefined) TAX.addlMedicareThresholdSingle = num(se.additional_medicare_threshold_single);
    if (num(se.ss_wage_base) > 0) { TAX.ssWageBase = num(se.ss_wage_base); changed = true; }
    if (se.min_net_earnings !== undefined) TAX.seMinNetEarnings = num(se.min_net_earnings);

    var k = rates.kdp || {};
    if (Array.isArray(k.royalty_70_band_usd) && k.royalty_70_band_usd.length === 2) {
      KDP.min70 = num(k.royalty_70_band_usd[0]);
      KDP.max70 = num(k.royalty_70_band_usd[1]);
      changed = true;
    }
    if (num(k.delivery_per_mb_usd) > 0) KDP.deliveryPerMb = num(k.delivery_per_mb_usd);
    if (k.delivery_min_usd !== undefined) KDP.deliveryMin = num(k.delivery_min_usd);
    if (num(k.royalty_70) > 0) { KDP.rate70 = num(k.royalty_70); CREATOR_PRESETS.kdp70.royalty = num(k.royalty_70); }
    if (num(k.royalty_35) > 0) { KDP.rate35 = num(k.royalty_35); CREATOR_PRESETS.kdp35.royalty = num(k.royalty_35); }

    if (rates.creator_presets && typeof rates.creator_presets === 'object') {
      Object.keys(rates.creator_presets).forEach(function (key) {
        var src = rates.creator_presets[key];
        if (CREATOR_PRESETS[key] && src && typeof src === 'object') {
          Object.keys(src).forEach(function (kk) { CREATOR_PRESETS[key][kk] = src[kk]; });
        }
      });
      changed = true;
    }

    if (rates.fx && typeof rates.fx === 'object') {
      META.fx = rates.fx;
      if (num(rates.fx.default_usd_krw) > 0) IMPORT_CONFIG.fx.KRW = num(rates.fx.default_usd_krw);
      var defRates = rates.fx.default_rates;
      if (defRates && typeof defRates === 'object') {
        Object.keys(defRates).forEach(function (k2) {
          if (num(defRates[k2]) > 0) IMPORT_CONFIG.fx[k2] = num(defRates[k2]);
        });
      }
    }
    if (rates.import_duty && typeof rates.import_duty === 'object') {
      var idf = rates.import_duty;
      if (idf.kr) {
        if (num(idf.kr.de_minimis_usd) > 0) IMPORT_CONFIG.kr.deMinimisUsd = num(idf.kr.de_minimis_usd);
        if (num(idf.kr.us_list_clearance_usd) > 0) IMPORT_CONFIG.kr.usListClearanceUsd = num(idf.kr.us_list_clearance_usd);
        if (idf.kr.vat_rate !== undefined) IMPORT_CONFIG.kr.vatRate = num(idf.kr.vat_rate);
      }
      if (idf.presets && typeof idf.presets === 'object') {
        Object.keys(idf.presets).forEach(function (key) {
          var src = idf.presets[key];
          if (IMPORT_CONFIG.presets[key] && src && typeof src === 'object') {
            if (src.label) IMPORT_CONFIG.presets[key].label = src.label;
            if (src.ratePct !== undefined) IMPORT_CONFIG.presets[key].ratePct = num(src.ratePct);
            if (src.vatExempt !== undefined) IMPORT_CONFIG.presets[key].vatExempt = !!src.vatExempt;
            if (src.listClearance !== undefined) IMPORT_CONFIG.presets[key].listClearance = !!src.listClearance;
            if (src.custom !== undefined) IMPORT_CONFIG.presets[key].custom = !!src.custom;
          }
        });
      }
      changed = true;
    }
    return changed;
  }

  function getMeta() {
    return { ratesUpdatedAt: META.ratesUpdatedAt, fx: META.fx, taxYear: TAX.year, ssWageBase: TAX.ssWageBase };
  }

  function creatorPayout(input) {
    var raw = input || {};
    var price = atLeastZero(num(raw.price));
    var units = atLeastZero(num(raw.units));
    var presetKey = CREATOR_PRESETS[raw.preset] ? raw.preset : 'kdp70';
    var preset = CREATOR_PRESETS[presetKey];
    var fxSpreadPct = Math.max(0, Math.min(100, num(raw.fxSpreadPct)));
    var fxRate = atLeastZero(num(raw.fxRate));
    var gross = price * units;

    var commissionFee = 0;
    var fixedFees = 0;
    var deliveryCost = 0;
    var effectiveRoyaltyRate = 0;
    var notice = '';
    var kdpDeliveryPerUnit = 0;

    if (preset.kind === 'kdp') {
      var royaltyRate = preset.royalty;
      if (royaltyRate === KDP.rate70) {
        if (price < KDP.min70 || price > KDP.max70) {
          royaltyRate = KDP.rate35;
          notice = 'At $' + price.toFixed(2) + ' the 70% royalty option is not available on Amazon.com (eligible list price: $' +
            KDP.min70.toFixed(2) + '–$' + KDP.max70.toFixed(2) + ' as of July 2026). This estimate uses the 35% royalty.';
        } else {
          var mb = atLeastZero(num(raw.kdpFileMb));
          kdpDeliveryPerUnit = Math.max(KDP.deliveryMin, mb * KDP.deliveryPerMb);
        }
      }
      var royaltyPerUnit = Math.max(0, price * royaltyRate - kdpDeliveryPerUnit);
      commissionFee = Math.max(0, price - royaltyPerUnit - kdpDeliveryPerUnit) * units;
      deliveryCost = kdpDeliveryPerUnit * units;
      effectiveRoyaltyRate = price > 0 ? royaltyPerUnit / price : 0;
      if (!notice && royaltyRate === KDP.rate70) {
        notice = '70% royalty minus a delivery cost of $' + KDP.deliveryPerMb.toFixed(2) + '/MB (minimum $' + KDP.deliveryMin.toFixed(2) + ') for sales on Amazon.com.';
      }
    } else if (preset.kind === 'percent') {
      commissionFee = gross * preset.feePct / 100;
      effectiveRoyaltyRate = 1 - preset.feePct / 100;
    } else if (preset.kind === 'percent_fixed') {
      commissionFee = gross * preset.feePct / 100;
      fixedFees = preset.fixedFee * units;
      effectiveRoyaltyRate = gross > 0 ? (gross - commissionFee - fixedFees) / gross : 0;
    } else {
      var customPct = Math.max(0, Math.min(100, num(raw.customFeePct)));
      commissionFee = gross * customPct / 100;
      fixedFees = atLeastZero(num(raw.customFixed)) * units;
      effectiveRoyaltyRate = gross > 0 ? (gross - commissionFee - fixedFees) / gross : 0;
    }

    var totalFees = commissionFee + fixedFees + deliveryCost;
    var netBeforeFx = Math.max(0, gross - totalFees);
    var fxLoss = netBeforeFx * fxSpreadPct / 100;
    var netUsd = netBeforeFx - fxLoss;
    var netKrw = netUsd * fxRate;
    var effectiveFeePct = gross > 0 ? totalFees / gross : 0;

    return {
      presetKey: presetKey,
      presetLabel: preset.label,
      price: price,
      units: units,
      gross: gross,
      commissionFee: commissionFee,
      fixedFees: fixedFees,
      deliveryCost: deliveryCost,
      totalFees: totalFees,
      netBeforeFx: netBeforeFx,
      fxSpreadPct: fxSpreadPct,
      fxLoss: fxLoss,
      fxRate: fxRate,
      netUsd: netUsd,
      netKrw: netKrw,
      perUnitNetUsd: units > 0 ? netUsd / units : 0,
      perUnitNetKrw: units > 0 ? netKrw / units : 0,
      effectiveFeePct: effectiveFeePct,
      effectiveRoyaltyRate: effectiveRoyaltyRate,
      notice: notice
    };
  }

  /* ---------- 5. US Hourly, Overtime & Tip Take-Home Pay ---------- */
  function hourlyPay(input) {
    var raw = input || {};
    var hourlyRate = atLeastZero(num(raw.hourlyRate));
    var regularHours = atLeastZero(num(raw.regularHours));
    var overtimeHours = atLeastZero(num(raw.overtimeHours));
    var weeklyTips = atLeastZero(num(raw.weeklyTips));
    var weeksPerYear = Math.max(1, Math.min(52, num(raw.weeksPerYear) || 52));
    var taxRatePct = Math.max(0, Math.min(80, num(raw.taxRatePct)));
    var otMultiplier = num(raw.overtimeMultiplier) > 0 ? num(raw.overtimeMultiplier) : 1.5;

    var regularPay = hourlyRate * regularHours;
    var overtimePay = hourlyRate * otMultiplier * overtimeHours;
    var overtimePremium = hourlyRate * (otMultiplier - 1) * overtimeHours;
    var weeklyGross = regularPay + overtimePay + weeklyTips;
    var annualGross = weeklyGross * weeksPerYear;
    var monthlyGross = annualGross / 12;
    var keepRate = 1 - taxRatePct / 100;
    var weeklyNet = weeklyGross * keepRate;
    var monthlyNet = monthlyGross * keepRate;
    var annualNet = annualGross * keepRate;
    var totalWeeklyHours = regularHours + overtimeHours;
    var effectiveHourlyGross = totalWeeklyHours > 0 ? weeklyGross / totalWeeklyHours : 0;
    var effectiveHourlyNet = totalWeeklyHours > 0 ? weeklyNet / totalWeeklyHours : 0;
    var annualTips = weeklyTips * weeksPerYear;
    var annualOvertime = overtimePay * weeksPerYear;

    return {
      hourlyRate: hourlyRate,
      regularHours: regularHours,
      overtimeHours: overtimeHours,
      weeklyTips: weeklyTips,
      weeksPerYear: weeksPerYear,
      taxRatePct: taxRatePct,
      otMultiplier: otMultiplier,
      regularPay: regularPay,
      overtimePay: overtimePay,
      overtimePremium: overtimePremium,
      weeklyGross: weeklyGross,
      monthlyGross: monthlyGross,
      annualGross: annualGross,
      weeklyNet: weeklyNet,
      monthlyNet: monthlyNet,
      annualNet: annualNet,
      annualTax: annualGross - annualNet,
      totalWeeklyHours: totalWeeklyHours,
      effectiveHourlyGross: effectiveHourlyGross,
      effectiveHourlyNet: effectiveHourlyNet,
      annualTips: annualTips,
      annualOvertime: annualOvertime
    };
  }

  /* ---------- 6. AI Tool Pricing & Monthly Stack Comparison ---------- */
  function planHasAnnual(plan) {
    if (!plan) return false;
    if (plan.annual_total === null || plan.annual_total === undefined) return false;
    var v = Number(plan.annual_total);
    return isFinite(v) && v >= 0;
  }

  function aiStack(input) {
    var raw = input || {};
    var catalog = Array.isArray(raw.catalog) ? raw.catalog : [];
    var selections = raw.selections || {};
    var billing = raw.billing === 'annual' ? 'annual' : 'monthly';
    var usdKrw = atLeastZero(num(raw.usdKrw));
    var overlapDefs = raw.overlapTags || {};

    var lines = [];
    var paid = [];
    var monthlyAtMonthly = 0;
    var monthlyAtAnnual = 0;
    var annualSavings = 0;
    var fallback = [];

    for (var i = 0; i < catalog.length; i++) {
      var tool = catalog[i];
      if (!tool || !tool.id) continue;
      var pick = selections[tool.id];
      if (!pick) continue;
      var plan = null;
      var plans = Array.isArray(tool.plans) ? tool.plans : [];
      for (var j = 0; j < plans.length; j++) {
        if (plans[j] && plans[j].id === pick) { plan = plans[j]; break; }
      }
      if (!plan) continue;

      var monthly = atLeastZero(num(plan.monthly));
      var hasAnnual = planHasAnnual(plan);
      var annualTotal = hasAnnual ? atLeastZero(num(plan.annual_total)) : null;
      var annualMonthly = hasAnnual ? annualTotal / 12 : monthly;
      var useAnnual = billing === 'annual' && hasAnnual;
      var effectiveMonthly = useAnnual ? annualMonthly : monthly;
      var perYear = useAnnual ? annualTotal : monthly * 12;
      if (billing === 'annual' && !hasAnnual && monthly > 0) fallback.push(tool.name + ' ' + plan.name);
      var save = hasAnnual ? Math.max(0, monthly * 12 - annualTotal) : 0;

      monthlyAtMonthly += monthly;
      monthlyAtAnnual += annualMonthly;
      annualSavings += save;

      var line = {
        toolId: tool.id,
        toolName: tool.name,
        vendor: tool.vendor || '',
        category: tool.category || '',
        planId: plan.id,
        planName: plan.name,
        monthly: monthly,
        annualTotal: annualTotal,
        hasAnnual: hasAnnual,
        annualMonthly: annualMonthly,
        effectiveMonthly: effectiveMonthly,
        perYear: perYear,
        annualSaving: save,
        billedAnnually: useAnnual
      };
      lines.push(line);
      if (monthly > 0) paid.push({ tool: tool, plan: plan, line: line });
    }

    var overlaps = [];
    for (var a = 0; a < paid.length; a++) {
      for (var b = a + 1; b < paid.length; b++) {
        var ta = paid[a].tool;
        var tb = paid[b].tool;
        var taga = Array.isArray(ta.tags) ? ta.tags : [];
        var tagb = Array.isArray(tb.tags) ? tb.tags : [];
        var shared = [];
        for (var k = 0; k < taga.length; k++) {
          if (tagb.indexOf(taga[k]) !== -1) {
            var def = overlapDefs[taga[k]];
            shared.push({
              id: taga[k],
              label: (def && def.label) || taga[k],
              advice: (def && def.advice) || ''
            });
          }
        }
        if (shared.length) {
          overlaps.push({ aId: ta.id, bId: tb.id, aName: ta.name, bName: tb.name, tags: shared });
        }
      }
    }
    var tagSeen = {};
    var overlapTagIds = [];
    for (var o = 0; o < overlaps.length; o++) {
      for (var t = 0; t < overlaps[o].tags.length; t++) {
        if (!tagSeen[overlaps[o].tags[t].id]) { tagSeen[overlaps[o].tags[t].id] = true; overlapTagIds.push(overlaps[o].tags[t].id); }
      }
    }

    var effectiveMonthlyUsd = billing === 'annual' ? monthlyAtAnnual : monthlyAtMonthly;

    return {
      billing: billing,
      usdKrw: usdKrw,
      lines: lines,
      count: lines.length,
      paidCount: paid.length,
      freeCount: lines.length - paid.length,
      monthlyAtMonthlyUsd: monthlyAtMonthly,
      monthlyAtAnnualUsd: monthlyAtAnnual,
      effectiveMonthlyUsd: effectiveMonthlyUsd,
      annualTotalUsd: effectiveMonthlyUsd * 12,
      annualSavingsUsd: annualSavings,
      monthlyAtMonthlyKrw: monthlyAtMonthly * usdKrw,
      monthlyAtAnnualKrw: monthlyAtAnnual * usdKrw,
      effectiveMonthlyKrw: effectiveMonthlyUsd * usdKrw,
      annualTotalKrw: effectiveMonthlyUsd * 12 * usdKrw,
      overlaps: overlaps,
      overlapCount: overlaps.length,
      overlapTagIds: overlapTagIds,
      fallbackMonthly: fallback
    };
  }

  /* ---------- 7. Overseas Shopping & Import Duty Landed Cost ---------- */
  function importDuty(input) {
    var raw = input || {};
    var fx = (raw.fx && typeof raw.fx === 'object') ? raw.fx : IMPORT_CONFIG.fx;
    var currency = (raw.currency && num(fx[raw.currency]) > 0) ? String(raw.currency) : 'USD';
    var perUsd = currency === 'USD' ? 1 : atLeastZero(num(fx[currency]));
    if (!(perUsd > 0)) perUsd = 1;
    var usdKrw = atLeastZero(num(raw.usdKrw)) || atLeastZero(num(fx.KRW)) || IMPORT_CONFIG.fx.KRW;

    var destination = raw.destination === 'US' ? 'US' : (raw.destination === 'CUSTOM' ? 'CUSTOM' : 'KR');
    var originUS = raw.origin === 'US' || raw.origin === true || raw.origin === 'united-states';
    var presetKey = IMPORT_CONFIG.presets[raw.category] ? String(raw.category) : 'apparel';
    var preset = IMPORT_CONFIG.presets[presetKey];

    var itemLocal = atLeastZero(num(raw.itemPrice));
    var shippingLocal = atLeastZero(num(raw.shipping));
    var insuranceLocal = atLeastZero(num(raw.insurance));

    var itemUsd = itemLocal / perUsd;
    var shippingUsd = shippingLocal / perUsd;
    var insuranceUsd = insuranceLocal / perUsd;
    var goodsUsd = itemUsd;
    var customsValueUsd = itemUsd + shippingUsd + insuranceUsd;

    var thresholdUsd = 0;
    var dutyRatePct = 0;
    var vatRatePct = 0;
    var vatExempt = false;
    var exempt = false;
    var badge = 'none';
    var usListClearanceAllowed = false;

    if (destination === 'KR') {
      vatExempt = !!preset.vatExempt;
      vatRatePct = vatExempt ? 0 : IMPORT_CONFIG.kr.vatRate * 100;
      dutyRatePct = preset.custom ? Math.max(0, Math.min(100, num(raw.customRatePct))) : atLeastZero(num(preset.ratePct));
      usListClearanceAllowed = originUS && preset.listClearance !== false;
      thresholdUsd = usListClearanceAllowed
        ? Math.max(IMPORT_CONFIG.kr.usListClearanceUsd, IMPORT_CONFIG.kr.deMinimisUsd)
        : IMPORT_CONFIG.kr.deMinimisUsd;
      exempt = goodsUsd <= thresholdUsd + 1e-9;
      if (exempt) badge = usListClearanceAllowed && thresholdUsd > IMPORT_CONFIG.kr.deMinimisUsd ? 'us200' : 'exempt';
      else badge = 'over';
    } else if (destination === 'US') {
      thresholdUsd = 0;
      dutyRatePct = Math.max(0, Math.min(100, num(raw.usDutyPct)));
      vatRatePct = 0;
      exempt = false;
      badge = 'no-de-minimis';
    } else {
      thresholdUsd = 0;
      dutyRatePct = raw.customRatePct === undefined ? 10 : Math.max(0, Math.min(100, num(raw.customRatePct)));
      vatRatePct = raw.customVatPct === undefined ? 10 : Math.max(0, Math.min(100, num(raw.customVatPct)));
      exempt = false;
      badge = 'custom';
    }

    var dutyUsd = exempt ? 0 : customsValueUsd * dutyRatePct / 100;
    var vatUsd = exempt ? 0 : (customsValueUsd + dutyUsd) * vatRatePct / 100;
    var totalTaxUsd = dutyUsd + vatUsd;
    var landedUsd = customsValueUsd + totalTaxUsd;

    return {
      currency: currency,
      perUsd: perUsd,
      usdKrw: usdKrw,
      destination: destination,
      originUS: originUS,
      category: presetKey,
      categoryLabel: preset.label,
      itemLocal: itemLocal,
      shippingLocal: shippingLocal,
      insuranceLocal: insuranceLocal,
      itemUsd: itemUsd,
      shippingUsd: shippingUsd,
      insuranceUsd: insuranceUsd,
      goodsUsd: goodsUsd,
      goodsKrw: goodsUsd * usdKrw,
      customsValueUsd: customsValueUsd,
      customsValueKrw: customsValueUsd * usdKrw,
      thresholdUsd: thresholdUsd,
      thresholdKrw: thresholdUsd * usdKrw,
      usListClearanceAllowed: usListClearanceAllowed,
      exempt: exempt,
      dutyRatePct: dutyRatePct,
      vatRatePct: vatRatePct,
      vatExempt: vatExempt,
      dutyUsd: dutyUsd,
      dutyKrw: dutyUsd * usdKrw,
      vatUsd: vatUsd,
      vatKrw: vatUsd * usdKrw,
      totalTaxUsd: totalTaxUsd,
      totalTaxKrw: totalTaxUsd * usdKrw,
      landedUsd: landedUsd,
      landedKrw: landedUsd * usdKrw,
      effectiveTaxPct: customsValueUsd > 0 ? totalTaxUsd / customsValueUsd * 100 : 0,
      taxVsGoodsPct: goodsUsd > 0 ? totalTaxUsd / goodsUsd * 100 : 0,
      headroomUsd: destination === 'KR' ? thresholdUsd - goodsUsd : 0,
      overByUsd: destination === 'KR' && !exempt ? goodsUsd - thresholdUsd : 0,
      thresholdApplies: destination === 'KR',
      badge: badge
    };
  }

  return {
    TAX: TAX,
    KDP: KDP,
    CREATOR_PRESETS: CREATOR_PRESETS,
    IMPORT_CONFIG: IMPORT_CONFIG,
    federalIncomeTaxSingle: federalIncomeTaxSingle,
    selfEmploymentTax: selfEmploymentTax,
    freelancerTax: freelancerTax,
    truckingCpm: truckingCpm,
    rentalYield: rentalYield,
    creatorPayout: creatorPayout,
    hourlyPay: hourlyPay,
    aiStack: aiStack,
    importDuty: importDuty,
    applyRates: applyRates,
    getMeta: getMeta,
    num: num
  };
});
