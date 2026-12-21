(() => {
  'use strict';
  const script = document.currentScript || document.querySelector('script[src$="bi-demos.js"]');
  const dataBase = new URL('../data/', script.src);
  const root = document.documentElement;
  const getLanguage = () => root.lang.toLowerCase().startsWith('pt') ? 'pt' : 'en';
  const locale = () => getLanguage() === 'pt' ? 'pt-BR' : 'en-US';
  const fmt = (value, digits = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  const css = (name) => getComputedStyle(root).getPropertyValue(name).trim();
  const labels = {
    regions: { north: ['North regional', 'Regional Norte'], central: ['Central regional', 'Regional Centro'], south: ['South regional', 'Regional Sul'] },
    reasons: { replenishment: ['Store replenishment shipping', 'Expedição de reposição de lojas'], ecommerce: ['E-commerce orders', 'Pedidos de e-commerce'], assistance: ['Technical assistance', 'Assistência técnica'], returns: ['Returns handling', 'Tratamento de devoluções'] },
    categories: { audio: ['Audio', 'Áudio'], power: ['Power', 'Energia'], network: ['Network', 'Rede'], peripherals: ['Peripherals', 'Periféricos'], displays: ['Displays', 'Telas'], sensors: ['Sensors', 'Sensores'] }
  };
  const dayUnit = (value, lang) => { const shown = Math.round(Number(value)); return lang === 'en' ? (shown === 1 ? 'day' : 'days') : (shown === 1 ? 'dia' : 'dias'); };
  const label = (group, key) => labels[group][key][getLanguage() === 'pt' ? 1 : 0];
  const chartCommon = () => ({
    animationDuration: 360,
    tooltip: { trigger: 'axis', backgroundColor: css('--surface'), borderColor: css('--border'), borderWidth: 1,
      textStyle: { color: css('--text'), fontFamily: 'IBM Plex Mono', fontSize: 11 },
      valueFormatter: (value) => fmt(value) },
    legend: { bottom: 0, itemWidth: 12, itemHeight: 8, itemGap: 18, textStyle: { color: css('--text-3'), fontFamily: 'DM Sans', fontSize: 11 } },
    grid: { left: 66, right: 20, top: 18, bottom: 58 },
    xAxis: { type: 'category', axisLine: { lineStyle: { color: css('--border-soft') } }, axisTick: { show: false },
      axisLabel: { color: css('--text-3'), fontSize: 11, fontFamily: 'IBM Plex Mono', margin: 10 } },
    yAxis: { type: 'value', min: 0, axisLabel: { color: css('--text-3'), fontSize: 11, fontFamily: 'IBM Plex Mono', formatter: (v) => fmt(v) },
      splitLine: { lineStyle: { color: css('--border-soft'), type: 'dashed' } }, nameTextStyle: { color: css('--text-3'), fontSize: 11, fontFamily: 'DM Sans' } }
  });

  async function load(name) {
    const response = await fetch(new URL(name, dataBase));
    if (!response.ok) throw new Error(`Could not load ${name}`);
    return response.json();
  }

  function initP2(container, data) {
    const region = container.querySelector('[data-p2-region]');
    const reason = container.querySelector('[data-p2-reason]');
    const period = container.querySelector('[data-p2-period]');
    const chartNode = container.querySelector('[data-p2-chart]');
    if (!chartNode || !window.echarts) return;
    const chart = echarts.init(chartNode, null, { renderer: 'canvas' });
    const tbody = container.querySelector('[data-p2-table]');

    const render = () => {
      const lang = getLanguage();
      const months = data.months[lang];
      const numMonths = Number(period?.value || 6);
      const firstMonth = 6 - numMonths;
      const picked = data.rows.filter((row) => row.monthIndex >= firstMonth && row.monthIndex < 6 &&
        (region.value === 'all' || row.region === region.value) && (reason.value === 'all' || row.reason === reason.value));
      const buckets = Array.from({ length: numMonths }, (_, index) => ({ monthIndex: firstMonth + index, internal: 0, external: 0, capacity: 0, released: 0, businessDays: 0 }));
      picked.forEach((row) => {
        const bucket = buckets.find((item) => item.monthIndex === row.monthIndex);
        if (!bucket) return;
        bucket.internal += row.internal;
        bucket.external += row.external;
        bucket.capacity += row.capacityPerWorkday * row.businessDays;
        bucket.released += row.released;
        bucket.businessDays = row.businessDays;
      });
      const done = buckets.reduce((sum, row) => sum + row.internal + row.external, 0);
      const internal = buckets.reduce((sum, row) => sum + row.internal, 0);
      const capacity = buckets.reduce((sum, row) => sum + row.capacity, 0);
      const share = done ? (100 * internal / done) : 0;
      const utilization = capacity ? (100 * done / capacity) : 0;
      container.querySelector('[data-p2-kpi="completed"]').textContent = fmt(done);
      container.querySelector('[data-p2-kpi="internal-share"]').textContent = `${fmt(share, 1)}%`;
      container.querySelector('[data-p2-kpi="capacity"]').textContent = `${fmt(utilization, 1)}%`;
      const lineNames = lang === 'en' ? ['Own team completed', 'Partners completed', 'Available capacity'] : ['Concluído pela equipe própria', 'Concluído por parceiros', 'Capacidade disponível'];
      const chartLabels = buckets.map((row) => months[row.monthIndex]);
      const option = chartCommon();
      option.color = [css('--lime'), css('--teal'), css('--text-3')];
      option.grid = { left: 64, right: 16, top: 18, bottom: 58 };
      option.legend.data = lineNames;
      option.xAxis.data = chartLabels;
      option.xAxis.name = lang === 'en' ? 'Month' : 'Mês';
      option.xAxis.nameLocation = 'middle'; option.xAxis.nameGap = 34;
      option.xAxis.nameTextStyle = { color: css('--text-3'), fontSize: 11, fontFamily: 'DM Sans' };
      option.yAxis.name = lang === 'en' ? 'Orders & repairs / daily capacity' : 'Pedidos e reparos / capacidade diária';
      option.yAxis.nameLocation = 'middle'; option.yAxis.nameGap = 47;
      option.series = [
        { name: lineNames[0], type: 'bar', stack: 'done', barMaxWidth: 28, data: buckets.map((row) => row.internal) },
        { name: lineNames[1], type: 'bar', stack: 'done', barMaxWidth: 28, data: buckets.map((row) => row.external) },
        { name: lineNames[2], type: 'line', symbol: 'circle', symbolSize: 6, data: buckets.map((row) => row.capacity), lineStyle: { width: 2 }, itemStyle: { borderWidth: 2, borderColor: css('--surface-2') } }
      ];
      chart.setOption(option, true);
      if (tbody) {
        tbody.replaceChildren();
        buckets.forEach((row) => {
          const tr = document.createElement('tr');
          const values = [months[row.monthIndex], fmt(row.internal), fmt(row.external), fmt(row.capacity), `${fmt(row.businessDays)} ${dayUnit(row.businessDays, lang)}`];
          values.forEach((value) => { const td = document.createElement('td'); td.textContent = value; tr.appendChild(td); });
          tbody.appendChild(tr);
        });
      }
      const note = container.querySelector('[data-p2-note]');
      if (note) note.textContent = lang === 'en'
        ? `Capacity is summed only across the synthetic business-day calendar; filters show ${picked.length ? 'the selected sample' : 'no matching sample rows'}.`
        : `A capacidade considera apenas os dias úteis do calendário sintético; os filtros mostram ${picked.length ? 'a amostra selecionada' : 'nenhuma linha correspondente'}.`;
    };
    [region, reason, period].filter(Boolean).forEach((select) => select.addEventListener('change', render));
    const resetP2 = container.querySelector('[data-p2-reset]');
    if (resetP2) resetP2.addEventListener('click', () => {
      [region, reason, period].filter(Boolean).forEach((select) => { select.value = select.dataset.defaultValue; });
      render();
    });
    [region, reason, period].filter(Boolean).forEach((select) => { select.dataset.defaultValue = select.value; });
    window.addEventListener('portfolio:language', render);
    window.addEventListener('portfolio:theme', () => { chart.resize(); render(); });
    window.addEventListener('resize', () => chart.resize(), { passive: true });
    render();
  }

  function initP3(container, data) {
    const category = container.querySelector('[data-p3-category]');
    const status = container.querySelector('[data-p3-status]');
    const chartNode = container.querySelector('[data-p3-chart]');
    const tbody = container.querySelector('[data-p3-table]');
    if (!chartNode || !window.echarts) return;
    const chart = echarts.init(chartNode, null, { renderer: 'canvas' });
    const render = () => {
      const lang = getLanguage();
      const rows = data.rows.filter((row) => (category.value === 'all' || row.category === category.value) &&
        (status.value === 'all' || row.status === status.value));
      const labelsForChart = rows.map((row) => label('categories', row.category));
      const erpName = lang === 'en' ? 'ERP financial balance' : 'Saldo no ERP financeiro';
      const wmsName = lang === 'en' ? 'WMS stock balance' : 'Saldo no WMS de estoque';
      const totalDiff = rows.reduce((sum, row) => sum + Math.abs(row.delta), 0);
      const reviewRows = rows.filter((row) => row.status === 'review').length;
      const uses = rows.reduce((sum, row) => sum + row.reportUses, 0);
      container.querySelector('[data-p3-kpi="categories"]').textContent = fmt(rows.length);
      container.querySelector('[data-p3-kpi="variance"]').textContent = fmt(totalDiff);
      container.querySelector('[data-p3-kpi="review"]').textContent = fmt(reviewRows);
      container.querySelector('[data-p3-kpi="uses"]').textContent = fmt(uses);
      const option = chartCommon();
      option.color = [css('--lime'), css('--teal')];
      option.grid = { left: 66, right: 14, top: 18, bottom: 76 };
      option.legend.data = [erpName, wmsName];
      option.xAxis.data = labelsForChart;
      option.xAxis.axisLabel = { color: css('--text-3'), fontSize: 11, fontFamily: 'DM Sans', interval: 0, rotate: labelsForChart.length > 4 ? 18 : 0 };
      option.xAxis.name = lang === 'en' ? 'Synthetic SKU category' : 'Categoria sintética de SKU';
      option.xAxis.nameLocation = 'middle'; option.xAxis.nameGap = 46;
      option.xAxis.nameTextStyle = { color: css('--text-3'), fontSize: 11, fontFamily: 'DM Sans' };
      option.yAxis.name = lang === 'en' ? 'Quantity (units)' : 'Quantidade (unidades)';
      option.yAxis.nameLocation = 'middle'; option.yAxis.nameGap = 48;
      option.series = [
        { name: erpName, type: 'bar', barMaxWidth: 22, data: rows.map((row) => row.erpQuantity) },
        { name: wmsName, type: 'bar', barMaxWidth: 22, data: rows.map((row) => row.wmsQuantity) }
      ];
      chart.setOption(option, true);
      if (tbody) {
        tbody.replaceChildren();
        rows.forEach((row) => {
          const tr = document.createElement('tr');
          const values = [label('categories', row.category), fmt(row.erpQuantity), fmt(row.wmsQuantity), `${row.delta > 0 ? '+' : ''}${fmt(row.delta)}`,
            lang === 'en' ? (row.status === 'review' ? 'Review' : 'Matched') : (row.status === 'review' ? 'Revisar' : 'Conciliado'),
            `${fmt(row.slaDays)} ${dayUnit(row.slaDays, lang)}`];
          values.forEach((value) => { const td = document.createElement('td'); td.textContent = value; tr.appendChild(td); });
          tbody.appendChild(tr);
        });
      }
      const note = container.querySelector('[data-p3-note]');
      if (note) note.textContent = lang === 'en'
        ? 'The unit-value index in the source sample is arbitrary and is not currency or a real price. No company data is used.'
        : 'O índice de valor unitário da amostra é arbitrário; não representa moeda nem preço real. Nenhum dado empresarial é usado.';
    };
    [category, status].filter(Boolean).forEach((select) => select.addEventListener('change', render));
    const resetP3 = container.querySelector('[data-p3-reset]');
    if (resetP3) resetP3.addEventListener('click', () => {
      [category, status].filter(Boolean).forEach((select) => { select.value = select.dataset.defaultValue; });
      render();
    });
    [category, status].filter(Boolean).forEach((select) => { select.dataset.defaultValue = select.value; });
    window.addEventListener('portfolio:language', render);
    window.addEventListener('portfolio:theme', () => { chart.resize(); render(); });
    window.addEventListener('resize', () => chart.resize(), { passive: true });
    render();
  }

  document.querySelectorAll('[data-demo="p2"]').forEach((container) => load('p2-demo.json').then((data) => initP2(container, data)).catch((error) => {
    console.error(error); const n = container.querySelector('[data-p2-chart]'); if (n) n.textContent = getLanguage() === 'pt' ? 'Falha ao carregar a amostra sintética.' : 'Could not load the synthetic sample.';
  }));
  document.querySelectorAll('[data-demo="p3"]').forEach((container) => load('p3-demo.json').then((data) => initP3(container, data)).catch((error) => {
    console.error(error); const n = container.querySelector('[data-p3-chart]'); if (n) n.textContent = getLanguage() === 'pt' ? 'Falha ao carregar a amostra sintética.' : 'Could not load the synthetic sample.';
  }));
})();
