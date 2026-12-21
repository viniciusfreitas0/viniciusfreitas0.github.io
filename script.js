(() => {
  'use strict';
  const root = document.documentElement;
  const themeButton = document.getElementById('themeToggle');
  const languageButton = document.getElementById('languageToggle');
  const regionFilter = document.getElementById('regionFilter');
  const periodFilter = document.getElementById('periodFilter');
  const resetButton = document.getElementById('resetFilters');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const currentScript = document.currentScript || document.querySelector('script[src$="script.js"]');
  // Default language is PT-BR unless the URL or a saved preference says otherwise.
  let language = 'pt';
  let heroChart = null;
  let inventoryChart = null;
  let p1Data = null;
  root.classList.add('js');

  const labels = {
    title: { en: 'Vinicius de Freitas Ventura — Data, BI & Automation', pt: 'Vinicius de Freitas Ventura — Dados, BI & Automação' },
    themeToLight: { en: 'Switch to light theme', pt: 'Alternar para o tema claro' },
    themeToDark: { en: 'Switch to dark theme', pt: 'Alternar para o tema escuro' },
    languageToPt: { en: 'Change language to Portuguese', pt: 'Mudar idioma para português' },
    languageToEn: { en: 'Change language to English', pt: 'Mudar idioma para inglês' },
    chartHero: { en: 'Illustrative monthly shipped-orders chart using synthetic data', pt: 'Gráfico ilustrativo de pedidos expedidos por mês com dados sintéticos' },
    chartInventory: { en: 'Synthetic inventory versus demand chart', pt: 'Gráfico sintético de estoque comparado à demanda' }
  };
  const t = (key) => (labels[key] && labels[key][language]) || key;
  const locale = () => language === 'pt' ? 'pt-BR' : 'en-US';
  const number = (value, digits = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  const css = (name) => getComputedStyle(root).getPropertyValue(name).trim();

  function updateThemeButton() {
    if (!themeButton) return;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    themeButton.setAttribute('aria-label', next === 'light' ? t('themeToLight') : t('themeToDark'));
    themeButton.title = themeButton.getAttribute('aria-label');
  }
  function applyTheme(next, persist = true) {
    root.dataset.theme = next;
    updateThemeButton();
    if (persist) {
      try { localStorage.setItem('portfolio-theme', next); } catch (_) { /* optional */ }
    }
    requestAnimationFrame(() => { if (heroChart) heroChart.resize(); if (inventoryChart) inventoryChart.resize(); updateP1(); });
    window.dispatchEvent(new CustomEvent('portfolio:theme', { detail: { theme: next } }));
  }
  try {
    const saved = localStorage.getItem('portfolio-theme');
    if (saved === 'dark' || saved === 'light') root.dataset.theme = saved;
  } catch (_) { /* optional */ }
  if (!root.dataset.theme) root.dataset.theme = 'dark';
  updateThemeButton();
  if (themeButton) themeButton.addEventListener('click', () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));

  function applyLanguage(next) {
    language = next === 'pt' ? 'pt' : 'en';
    root.lang = language === 'pt' ? 'pt-BR' : 'en';
    const pageTitle = root.dataset[language === 'pt' ? 'titlePt' : 'titleEn'];
    if (document.title) document.title = pageTitle || labels.title[language];
    document.querySelectorAll('[data-en][data-pt]').forEach((node) => {
      const value = node.dataset[language];
      if (value !== undefined) node.textContent = value;
    });
    document.querySelectorAll('[data-lang-content]').forEach((node) => {
      node.hidden = node.dataset.langContent !== language;
    });
    if (languageButton) {
      languageButton.textContent = language === 'en' ? 'PT' : 'EN';
      languageButton.setAttribute('aria-label', t(language === 'en' ? 'languageToPt' : 'languageToEn'));
    }
    const ariaText = language === 'en' ? {
      home: 'Vinicius de Freitas Ventura home', nav: 'Primary navigation',
      hero: labels.chartHero.en, inventory: labels.chartInventory.en, focus: 'Areas of focus',
      p2: 'Synthetic fulfillment operations demo chart', p3: 'Synthetic ERP and WMS reconciliation chart',
      diagram: 'Logical case diagram; not a production topology.'
    } : {
      home: 'Página inicial de Vinicius de Freitas Ventura', nav: 'Navegação principal',
      hero: labels.chartHero.pt, inventory: labels.chartInventory.pt, focus: 'Áreas de atuação',
      p2: 'Gráfico sintético da demo de operações de expedição', p3: 'Gráfico sintético de conciliação entre ERP e WMS',
      diagram: 'Diagrama lógico do case; não é uma topologia de produção.'
    };
    document.querySelectorAll('.wordmark[aria-label]').forEach((node) => node.setAttribute('aria-label', ariaText.home));
    document.querySelectorAll('.main-nav[aria-label]').forEach((node) => node.setAttribute('aria-label', ariaText.nav));
    document.querySelectorAll('.proof-strip[aria-label]').forEach((node) => node.setAttribute('aria-label', ariaText.focus));
    document.querySelectorAll('[data-p2-chart][aria-label]').forEach((node) => node.setAttribute('aria-label', ariaText.p2));
    document.querySelectorAll('[data-p3-chart][aria-label]').forEach((node) => node.setAttribute('aria-label', ariaText.p3));
    document.querySelectorAll('img[alt]').forEach((node) => { if (/diagram/i.test(node.getAttribute('src') || '')) node.setAttribute('alt', ariaText.diagram); });
    const description = document.querySelector('meta[name="description"][data-desc-en]');
    if (description) description.setAttribute('content', description.dataset[language === 'pt' ? 'descPt' : 'descEn']);
    if (regionFilter) regionFilter.setAttribute('aria-label', language === 'en' ? 'Filter by distribution center' : 'Filtrar por centro de distribuição');
    if (periodFilter) periodFilter.setAttribute('aria-label', language === 'en' ? 'Select period' : 'Selecionar período');
    const hero = document.getElementById('heroChart');
    const inventory = document.getElementById('inventoryChart');
    if (hero) hero.setAttribute('aria-label', t('chartHero'));
    if (inventory) inventory.setAttribute('aria-label', t('chartInventory'));
    updateP1();
    animateCounters();
    window.dispatchEvent(new CustomEvent('portfolio:language', { detail: { language } }));
  }
  if (languageButton) languageButton.addEventListener('click', () => {
    applyLanguage(language === 'en' ? 'pt' : 'en');
    try { localStorage.setItem('portfolio-language', language); } catch (_) { /* optional */ }
  });
  // Initial language priority: ?lang=en|pt in the URL (saved for other pages), then the saved preference, then PT-BR.
  const normalizeLanguage = (value) => {
    const v = String(value || '').trim().toLowerCase();
    if (v === 'en' || v.startsWith('en-')) return 'en';
    if (v === 'pt' || v.startsWith('pt-')) return 'pt';
    return null;
  };
  let urlLanguage = null;
  try { urlLanguage = normalizeLanguage(new URLSearchParams(window.location.search).get('lang')); } catch (_) { /* optional */ }
  if (urlLanguage) {
    language = urlLanguage;
    try { localStorage.setItem('portfolio-language', language); } catch (_) { /* optional */ }
  } else {
    try {
      const savedLanguage = normalizeLanguage(localStorage.getItem('portfolio-language'));
      if (savedLanguage) language = savedLanguage;
    } catch (_) { /* optional */ }
  }
  // Keep tabs in sync when the language changes elsewhere.
  window.addEventListener('storage', (event) => {
    if (event.key === 'portfolio-language' && (event.newValue === 'pt' || event.newValue === 'en') && event.newValue !== language) applyLanguage(event.newValue);
  });

  function revealOnScroll() {
    const nodes = document.querySelectorAll('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) { nodes.forEach((node) => node.classList.add('is-visible')); return; }
    const observer = new IntersectionObserver((entries, io) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });
    nodes.forEach((node) => { node.style.setProperty('--delay', `${Number(node.dataset.delay || 0)}ms`); observer.observe(node); });
  }
  revealOnScroll();

  function animateCounters() {
    const formatter = new Intl.NumberFormat(locale());
    document.querySelectorAll('.count-up').forEach((node) => {
      const target = Number(node.dataset.count);
      if (!Number.isFinite(target)) return;
      const pct = node.dataset.format === 'percent';
      const render = (v) => pct ? `${number(v, 1)}%` : formatter.format(Math.round(v));
      if (reduceMotion) { node.textContent = render(target); return; }
      const start = performance.now();
      const duration = 900;
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        node.textContent = render(target * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function lineOption(months, stock, demand) {
    const labelsForChart = language === 'en' ? ['Closing stock', 'Monthly demand'] : ['Estoque final', 'Demanda mensal'];
    const axisTitle = language === 'en' ? { x: 'Month', y: 'Units' } : { x: 'Mês', y: 'Unidades' };
    const chartText = css('--text-3');
    const border = css('--border-soft');
    return {
      animationDuration: 420,
      color: [css('--lime'), css('--teal')],
      grid: { left: 66, right: 16, top: 18, bottom: 56, containLabel: false },
      tooltip: { trigger: 'axis', backgroundColor: css('--surface'), borderColor: css('--border'), borderWidth: 1,
        textStyle: { color: css('--text'), fontFamily: 'IBM Plex Mono', fontSize: 11 },
        axisPointer: { type: 'line', lineStyle: { color: chartText, type: 'dashed' } },
        valueFormatter: (v) => number(v) },
      legend: { show: true, data: labelsForChart, bottom: 0, itemWidth: 12, itemHeight: 8, itemGap: 20,
        textStyle: { color: chartText, fontSize: 11, fontFamily: 'DM Sans' } },
      xAxis: { type: 'category', data: months, boundaryGap: false, name: axisTitle.x, nameLocation: 'middle', nameGap: 34,
        nameTextStyle: { color: chartText, fontSize: 11, fontFamily: 'DM Sans' },
        axisLine: { lineStyle: { color: border } }, axisTick: { show: false },
        axisLabel: { color: chartText, fontSize: 11, margin: 10, fontFamily: 'IBM Plex Mono' } },
      yAxis: { type: 'value', min: 0, name: axisTitle.y, nameLocation: 'middle', nameGap: 46,
        nameTextStyle: { color: chartText, fontSize: 11, fontFamily: 'DM Sans' },
        axisLabel: { color: chartText, fontSize: 11, fontFamily: 'IBM Plex Mono', formatter: (v) => number(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } } },
      series: [
        { name: labelsForChart[0], type: 'line', smooth: 0.3, symbol: 'circle', symbolSize: 5, data: stock,
          lineStyle: { width: 2.5 }, itemStyle: { borderWidth: 2, borderColor: css('--surface-2') }, areaStyle: { opacity: 0.07 } },
        { name: labelsForChart[1], type: 'line', smooth: 0.3, symbol: 'circle', symbolSize: 4, data: demand,
          lineStyle: { width: 2 }, itemStyle: { borderWidth: 2, borderColor: css('--surface-2') } }
      ]
    };
  }
  function initP1Charts() {
    const heroEl = document.getElementById('heroChart');
    const inventoryEl = document.getElementById('inventoryChart');
    if (!window.echarts || !inventoryEl || !p1Data) return;
    if (heroEl && !heroChart) heroChart = echarts.init(heroEl, null, { renderer: 'canvas' });
    if (inventoryEl && !inventoryChart) inventoryChart = echarts.init(inventoryEl, null, { renderer: 'canvas' });
    window.addEventListener('resize', () => { if (heroChart) heroChart.resize(); if (inventoryChart) inventoryChart.resize(); }, { passive: true });
    updateP1();
  }
  function updateP1() {
    if (!p1Data || !document.getElementById('inventoryChart')) return;
    const region = regionFilter ? regionFilter.value : 'all';
    const period = periodFilter ? Number(periodFilter.value) : 6;
    const d = p1Data.regions[region] || p1Data.regions.all;
    const start = Math.max(0, 12 - period);
    const months = p1Data.months[language].slice(start);
    if (heroChart) {
      const factor = { north: 0.64, south: 0.81, west: 0.57, east: 0.7 }[region] ?? 1;
      const names = language === 'en' ? ['Own team', 'Partners'] : ['Equipe própria', 'Parceiros'];
      heroChart.setOption({ animationDuration: 450, color: [css('--lime'), css('--teal')], grid: { left: 4, right: 4, top: 8, bottom: 8 },
        xAxis: { type: 'category', data: months, show: false, boundaryGap: false }, yAxis: { type: 'value', show: false, min: 0 },
        tooltip: { trigger: 'axis', backgroundColor: css('--surface'), borderColor: css('--border'), textStyle: { color: css('--text'), fontSize: 11, fontFamily: 'IBM Plex Mono' }, valueFormatter: (v) => number(v) },
        series: [
          { name: names[0], type: 'line', smooth: 0.42, symbol: 'none', data: p1Data.hero.internal.slice(start).map((v) => Math.round(v * factor)), lineStyle: { width: 2.2 }, areaStyle: { opacity: 0.08 } },
          { name: names[1], type: 'line', smooth: 0.42, symbol: 'none', data: p1Data.hero.external.slice(start).map((v) => Math.round(v * factor)), lineStyle: { width: 1.5, type: 'dashed' } }
        ] }, true);
    }
    if (inventoryChart) inventoryChart.setOption(lineOption(months, d.stock.slice(start), d.demand.slice(start)), true);

    const kpis = {
      kpiSkus: number(d.skus),
      kpiCritical: number(d.critical),
      kpiCoverage: `${number(d.coverage, 1)} <small>${language === 'en' ? 'wk' : 'sem'}</small>`,
      kpiOtif: `${number(d.otif, 1)}<small>%</small>`
    };
    Object.entries(kpis).forEach(([id, value]) => { const node = document.getElementById(id); if (node) node.innerHTML = value; });

    const periodScale = period === 6 ? 0.67 : 1;
    const low = Math.round(d.lowCoverage * periodScale);
    const requests = Math.round(d.requests * periodScale);
    const overdue = Math.round(d.overdue * periodScale);
    const lowCopy = document.getElementById('alertLowCopy');
    const approvalCopy = document.getElementById('alertApprovalCopy');
    const supplierCopy = document.getElementById('alertSupplierCopy');
    const periodPhrase = language === 'en' ? `in the last ${period} months` : `nos últimos ${period} meses`;
    if (lowCopy) lowCopy.textContent = language === 'en'
      ? `${number(low)} synthetic ${low === 1 ? 'item' : 'items'} below the illustrative 30-day coverage threshold ${periodPhrase}.`
      : `${number(low)} ${low === 1 ? 'item sintético' : 'itens sintéticos'} abaixo do limite ilustrativo de cobertura de 30 dias ${periodPhrase}.`;
    if (approvalCopy) approvalCopy.textContent = language === 'en'
      ? `${number(requests)} sample ${requests === 1 ? 'request' : 'requests'} awaiting review ${periodPhrase}.`
      : `${number(requests)} ${requests === 1 ? 'requisição de exemplo' : 'requisições de exemplo'} aguardando análise ${periodPhrase}.`;
    if (supplierCopy) supplierCopy.textContent = language === 'en'
      ? `${number(overdue)} sample ${overdue === 1 ? 'delivery' : 'deliveries'} beyond expected lead time ${periodPhrase}.`
      : `${number(overdue)} ${overdue === 1 ? 'entrega de exemplo' : 'entregas de exemplo'} acima do lead time esperado ${periodPhrase}.`;

    const subtitle = document.getElementById('inventoryChartSubtitle');
    if (subtitle) subtitle.textContent = language === 'en' ? `Units · last ${period} months` : `Unidades · últimos ${period} meses`;
    const summary = document.getElementById('chartSummary');
    if (summary) {
      const regionName = language === 'en'
        ? (region === 'all' ? 'all distribution centers' : ({ north: 'CD-Norte', south: 'CD-Sul', west: 'CD-Oeste', east: 'CD-Leste' }[region] || region))
        : (region === 'all' ? 'todos os centros de distribuição' : ({ north: 'CD-Norte', south: 'CD-Sul', west: 'CD-Oeste', east: 'CD-Leste' }[region] || region));
      summary.textContent = language === 'en'
        ? `Synthetic ${period}-month view for ${regionName}: closing stock is compared with monthly demand.`
        : `Visão sintética de ${period} meses para ${regionName}: estoque final comparado à demanda mensal.`;
    }
  }

  const dataUrl = currentScript ? new URL('assets/data/p1-demo.json', currentScript.src) : new URL('assets/data/p1-demo.json', document.baseURI);
  if (document.getElementById('inventoryChart')) {
    fetch(dataUrl).then((response) => { if (!response.ok) throw new Error('Could not load synthetic P1 data'); return response.json(); })
      .then((data) => { p1Data = data; initP1Charts(); })
      .catch((error) => { console.error(error); const node = document.getElementById('inventoryChart'); if (node) node.textContent = language === 'en' ? 'Demo data could not be loaded. Please open this page through a local web server.' : 'Não foi possível carregar os dados da demo. Abra a página por um servidor web local.'; });
    if (regionFilter) regionFilter.addEventListener('change', updateP1);
    if (periodFilter) periodFilter.addEventListener('change', updateP1);
    if (resetButton) resetButton.addEventListener('click', () => { if (regionFilter) regionFilter.value = 'all'; if (periodFilter) periodFilter.value = '6'; updateP1(); });
  }
  document.addEventListener('DOMContentLoaded', () => { applyLanguage(language); animateCounters(); });
  applyLanguage(language);
})();
