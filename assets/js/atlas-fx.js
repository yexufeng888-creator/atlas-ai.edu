/**
 * ATLAS Real-Time Multi-Currency FX Engine
 * Converts authoritative USD/CNY catalog prices into HKD, TWD, JPY, KRW, EUR, GBP
 * using cached live exchange rates with deterministic fallback rates and transparent settlement notes.
 */
(function (window) {
  'use strict';

  const CACHE_KEY = 'atlas_fx_rates_v1';
  const DISPLAY_CURRENCY_KEY = 'atlas_display_currency_v1';
  const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

  const DEFAULT_RATES = Object.freeze({
    USD: 1,
    CNY: 7.25,
    HKD: 7.78,
    TWD: 32.5,
    JPY: 150.5,
    KRW: 1395,
    EUR: 0.94,
    GBP: 0.79
  });

  const CURRENCIES = Object.freeze({
    usd: { code: 'USD', symbol: '$', decimals: 2, settle: 'usd', label: 'USD ($)' },
    cny: { code: 'CNY', symbol: '¥', decimals: 0, settle: 'cny', label: 'CNY (¥)' },
    hkd: { code: 'HKD', symbol: 'HK$', decimals: 1, settle: 'usd', label: 'HKD (HK$)' },
    twd: { code: 'TWD', symbol: 'NT$', decimals: 0, settle: 'usd', label: 'TWD (NT$)' },
    jpy: { code: 'JPY', symbol: '¥', decimals: 0, settle: 'usd', label: 'JPY (¥)' },
    krw: { code: 'KRW', symbol: '₩', decimals: 0, settle: 'usd', label: 'KRW (₩)' },
    eur: { code: 'EUR', symbol: '€', decimals: 2, settle: 'usd', label: 'EUR (€)' },
    gbp: { code: 'GBP', symbol: '£', decimals: 2, settle: 'usd', label: 'GBP (£)' }
  });

  // Authoritative catalog amounts matching supabase/functions/atlas-os-api/billing.mjs
  const PLAN_CATALOG = Object.freeze({
    free: { monthlyUSD: 0, annualUSD: 0, monthlyCNY: 0, annualCNY: 0 },
    plus: { monthlyUSD: 4.99, annualUSD: 49.99, monthlyCNY: 29, annualCNY: 298 },
    pro: { monthlyUSD: 11.99, annualUSD: 119.99, monthlyCNY: 79, annualCNY: 798 },
    pro_plus: { monthlyUSD: 24.99, annualUSD: 249.99, monthlyCNY: 169, annualCNY: 1698 },
    max: { monthlyUSD: 69.99, annualUSD: 699.99, monthlyCNY: 499, annualCNY: 4998 },
    ultra: { monthlyUSD: 159.99, annualUSD: 1599.99, monthlyCNY: 1099, annualCNY: 10988 },
    enterprise: { monthlyUSD: 399.99, annualUSD: 3999.99, monthlyCNY: 2999, annualCNY: 29999 }
  });

  const LOCALE_DEFAULT_CURRENCY = Object.freeze({
    'zh-cn': 'cny',
    'zh-hk': 'hkd',
    'zh-tw': 'twd',
    ja: 'jpy',
    ko: 'krw',
    en: 'usd'
  });

  let state = {
    rates: { ...DEFAULT_RATES },
    source: 'reference',
    updatedAt: null,
    fetchedAt: 0
  };
  let inflightPromise = null;
  const listeners = new Set();

  function loadCachedRates() {
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.rates || typeof parsed.rates !== 'object') return null;
      if (Date.now() - (parsed.fetchedAt || 0) > CACHE_TTL_MS) return null;
      const merged = { ...DEFAULT_RATES };
      Object.keys(DEFAULT_RATES).forEach((code) => {
        const val = Number(parsed.rates[code]);
        if (Number.isFinite(val) && val > 0) merged[code] = val;
      });
      merged.USD = 1;
      return {
        rates: merged,
        source: parsed.source || 'cached_live',
        updatedAt: parsed.updatedAt || null,
        fetchedAt: parsed.fetchedAt || Date.now()
      };
    } catch (_) {
      return null;
    }
  }

  function saveCachedRates(nextState) {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(nextState));
    } catch (_) {}
  }

  function notifyListeners() {
    listeners.forEach((cb) => {
      try { cb({ ...state }); } catch (_) {}
    });
  }

  async function fetchWithTimeout(url, ms) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), ms) : null;
    try {
      const res = await window.fetch(url, { signal: ctrl ? ctrl.signal : undefined });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  }

  async function refreshRates(force = false) {
    if (!force) {
      const cached = loadCachedRates();
      if (cached) {
        state = cached;
        notifyListeners();
        return state;
      }
    }
    if (inflightPromise && !force) return inflightPromise;

    inflightPromise = (async () => {
      try {
        const data = await fetchWithTimeout('https://open.er-api.com/v6/latest/USD', 4500);
        if (data && data.result === 'success' && data.rates) {
          const next = { ...DEFAULT_RATES };
          Object.keys(DEFAULT_RATES).forEach((code) => {
            const v = Number(data.rates[code]);
            if (Number.isFinite(v) && v > 0) next[code] = v;
          });
          next.USD = 1;
          state = {
            rates: next,
            source: 'live',
            updatedAt: data.time_last_update_utc || new Date().toISOString(),
            fetchedAt: Date.now()
          };
          saveCachedRates(state);
          notifyListeners();
          return state;
        }
      } catch (_) {}

      try {
        const mirror = await fetchWithTimeout(
          'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
          4500
        );
        if (mirror && mirror.usd) {
          const next = { ...DEFAULT_RATES };
          Object.keys(DEFAULT_RATES).forEach((code) => {
            const v = Number(mirror.usd[code.toLowerCase()]);
            if (Number.isFinite(v) && v > 0) next[code] = v;
          });
          next.USD = 1;
          state = {
            rates: next,
            source: 'live',
            updatedAt: mirror.date || new Date().toISOString(),
            fetchedAt: Date.now()
          };
          saveCachedRates(state);
          notifyListeners();
          return state;
        }
      } catch (_) {}

      notifyListeners();
      return state;
    })();

    try {
      return await inflightPromise;
    } finally {
      inflightPromise = null;
    }
  }

  function normalizeCurrency(cur) {
    const key = String(cur || 'usd').toLowerCase();
    return Object.prototype.hasOwnProperty.call(CURRENCIES, key) ? key : 'usd';
  }

  function defaultCurrencyForLocale(locale) {
    const loc = String(locale || 'zh-cn').toLowerCase();
    if (Object.prototype.hasOwnProperty.call(LOCALE_DEFAULT_CURRENCY, loc)) {
      return LOCALE_DEFAULT_CURRENCY[loc];
    }
    if (loc.startsWith('zh-hk')) return 'hkd';
    if (loc.startsWith('zh-tw')) return 'twd';
    if (loc.startsWith('ja')) return 'jpy';
    if (loc.startsWith('ko')) return 'krw';
    if (loc.startsWith('en')) return 'usd';
    return 'cny';
  }

  function getPreferredCurrency(locale) {
    const params = new URLSearchParams(window.location.search);
    const paramDisplay = params.get('display_currency') || params.get('currency');
    if (paramDisplay && CURRENCIES[paramDisplay.toLowerCase()]) {
      return paramDisplay.toLowerCase();
    }
    try {
      const saved = window.sessionStorage.getItem(DISPLAY_CURRENCY_KEY);
      if (saved && CURRENCIES[saved.toLowerCase()]) return saved.toLowerCase();
    } catch (_) {}
    return defaultCurrencyForLocale(locale);
  }

  function setPreferredCurrency(cur) {
    const normalized = normalizeCurrency(cur);
    try {
      window.sessionStorage.setItem(DISPLAY_CURRENCY_KEY, normalized);
    } catch (_) {}
    return normalized;
  }

  function formatMoney(amount, currencyKey) {
    const spec = CURRENCIES[normalizeCurrency(currencyKey)];
    const val = Number(amount) || 0;
    if (val === 0) return `${spec.symbol}0`;
    if (spec.decimals === 0) {
      return `${spec.symbol}${Math.round(val).toLocaleString('en-US')}`;
    }
    if (spec.decimals === 1) {
      const rounded = Math.round(val * 10) / 10;
      const fixed = Number.isInteger(rounded) ? `${rounded.toLocaleString('en-US')}.0` : rounded.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      return `${spec.symbol}${fixed}`;
    }
    return `${spec.symbol}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function convertPlan(tierId, billingCycle, displayCurrencyKey) {
    const plan = PLAN_CATALOG[tierId] || PLAN_CATALOG.pro;
    const isAnnual = billingCycle === 'annual';
    const curKey = normalizeCurrency(displayCurrencyKey);
    const spec = CURRENCIES[curKey];

    const baseUSD = isAnnual ? plan.annualUSD : plan.monthlyUSD;
    const baseCNY = isAnnual ? plan.annualCNY : plan.monthlyCNY;
    const plusSuffix = tierId === 'enterprise' ? '+' : '';

    if (curKey === 'cny') {
      return {
        tierId,
        billingCycle: isAnnual ? 'annual' : 'monthly',
        displayCurrency: 'cny',
        settlementCurrency: 'cny',
        rate: state.rates.CNY,
        rateSource: state.source,
        amount: baseCNY,
        formatted: `${formatMoney(baseCNY, 'cny')}${plusSuffix}`,
        settlementAmount: baseCNY,
        settlementFormatted: `${formatMoney(baseCNY, 'cny')}${plusSuffix}`,
        usdAmount: baseUSD,
        usdFormatted: `${formatMoney(baseUSD, 'usd')}${plusSuffix}`,
        isExactDirect: true
      };
    }

    if (curKey === 'usd') {
      return {
        tierId,
        billingCycle: isAnnual ? 'annual' : 'monthly',
        displayCurrency: 'usd',
        settlementCurrency: 'usd',
        rate: 1,
        rateSource: state.source,
        amount: baseUSD,
        formatted: `${formatMoney(baseUSD, 'usd')}${plusSuffix}`,
        settlementAmount: baseUSD,
        settlementFormatted: `${formatMoney(baseUSD, 'usd')}${plusSuffix}`,
        usdAmount: baseUSD,
        usdFormatted: `${formatMoney(baseUSD, 'usd')}${plusSuffix}`,
        isExactDirect: true
      };
    }

    const rate = state.rates[spec.code] || DEFAULT_RATES[spec.code] || 1;
    const converted = baseUSD * rate;
    return {
      tierId,
      billingCycle: isAnnual ? 'annual' : 'monthly',
      displayCurrency: curKey,
      settlementCurrency: 'usd',
      rate,
      rateSource: state.source,
      amount: converted,
      formatted: `${formatMoney(converted, curKey)}${plusSuffix}`,
      settlementAmount: baseUSD,
      settlementFormatted: `${formatMoney(baseUSD, 'usd')}${plusSuffix}`,
      usdAmount: baseUSD,
      usdFormatted: `${formatMoney(baseUSD, 'usd')}${plusSuffix}`,
      isExactDirect: false
    };
  }

  function formatRateLine(displayCurrencyKey, locale) {
    const curKey = normalizeCurrency(displayCurrencyKey);
    const spec = CURRENCIES[curKey];
    const rate = curKey === 'usd' ? 1 : (state.rates[spec.code] || DEFAULT_RATES[spec.code]);
    const loc = String(locale || 'en').toLowerCase();
    const isLive = state.source === 'live' || state.source === 'cached_live';

    if (curKey === 'usd') {
      return {
        en: 'Settlement currency: USD (exact Creem catalog pricing)',
        ja: '決済通貨：USD（Creem 公式定価）',
        ko: '결제 통화: USD (Creem 공식 정가)',
        'zh-hk': '結算貨幣：USD（Creem 權威目錄直付價）',
        'zh-tw': '結算幣別：USD（Creem 權威目錄直付價）',
        'zh-cn': '结算币种：USD 美元（Creem 权威目录直付价）'
      }[loc] || 'Settlement currency: USD';
    }
    if (curKey === 'cny') {
      return {
        en: `China Mainland Direct CNY · Ref FX: 1 USD ≈ ¥${rate.toFixed(2)}`,
        ja: `人民元直付プラン · 参考レート：1 USD ≈ ¥${rate.toFixed(2)}`,
        ko: `중국 본토 CNY 직결제 · 참고 환율: 1 USD ≈ ¥${rate.toFixed(2)}`,
        'zh-hk': `官方人民幣直付定價 · 參考匯率 1 USD ≈ ¥${rate.toFixed(2)}`,
        'zh-tw': `官方人民幣直付定價 · 參考匯率 1 USD ≈ ¥${rate.toFixed(2)}`,
        'zh-cn': `官方人民币专享直付定价 · 实时参考汇率 1 USD ≈ ¥${rate.toFixed(2)}`
      }[loc] || `Ref FX: 1 USD ≈ ¥${rate.toFixed(2)}`;
    }

    const rateText = spec.decimals === 0 ? Math.round(rate).toLocaleString('en-US') : rate.toFixed(2);
    const tag = isLive
      ? ({ en: 'Live FX', ja: 'リアルタイム為替', ko: '실시간 환율', 'zh-hk': '即時匯率', 'zh-tw': '即時匯率', 'zh-cn': '实时汇率' }[loc] || 'Live FX')
      : ({ en: 'Ref FX', ja: '参考レート', ko: '기준 환율', 'zh-hk': '參考匯率', 'zh-tw': '參考匯率', 'zh-cn': '参考汇率' }[loc] || 'Ref FX');

    return {
      en: `${tag}: 1 USD ≈ ${rateText} ${spec.code} · Settled in USD at checkout`,
      ja: `${tag}：1 USD ≈ ${rateText} ${spec.code} · 決済は USD で精算`,
      ko: `${tag}: 1 USD ≈ ${rateText} ${spec.code} · 최종 청구는 USD 기준`,
      'zh-hk': `${tag}：1 USD ≈ ${rateText} ${spec.code} · 結帳以等值 USD 安全結算`,
      'zh-tw': `${tag}：1 USD ≈ ${rateText} ${spec.code} · 結帳以等值 USD 安全結算`,
      'zh-cn': `${tag}：1 USD ≈ ${rateText} ${spec.code} · 结账按等值 USD 安全结算`
    }[loc] || `${tag}: 1 USD ≈ ${rateText} ${spec.code}`;
  }

  // Hydrate immediately from 6h cache if available, then refresh asynchronously
  const initialCached = loadCachedRates();
  if (initialCached) state = initialCached;

  window.ATLASCurrencyFX = Object.freeze({
    CURRENCIES,
    PLAN_CATALOG,
    refreshRates,
    normalizeCurrency,
    defaultCurrencyForLocale,
    getPreferredCurrency,
    setPreferredCurrency,
    convertPlan,
    formatMoney,
    formatRateLine,
    getState: () => ({ ...state }),
    subscribe(cb) {
      if (typeof cb === 'function') listeners.add(cb);
      return () => listeners.delete(cb);
    }
  });
})(window);
