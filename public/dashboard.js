(function () {
  const ASSISTANT_COLORS = {
    chatgpt: '#10a37f',
    claude: '#d97757',
    gemini: '#4285f4',
  };
  const ASSISTANT_LABELS = {
    chatgpt: 'ChatGPT',
    claude: 'Claude',
    gemini: 'Gemini',
  };
  const ORDER = ['chatgpt', 'claude', 'gemini'];

  let currentPeriod = 'day';

  const el = (id) => document.getElementById(id);

  function formatInt(n) {
    return Math.round(n).toLocaleString();
  }

  function formatAdaptive(n, unit) {
    if (n === 0) return `0 ${unit}`.trim();
    if (n < 0.001) return `${n.toExponential(2)} ${unit}`.trim();
    if (n < 1) return `${n.toFixed(4)} ${unit}`.trim();
    if (n < 100) return `${n.toFixed(3)} ${unit}`.trim();
    return `${n.toFixed(1)} ${unit}`.trim();
  }

  // Adaptive decimals for a plain relatable count (no unit suffix).
  function formatCount(n) {
    if (n === 0) return '0';
    if (n < 0.01) return n.toExponential(2);
    if (n < 1) return n.toFixed(3);
    if (n < 10) return n.toFixed(2);
    if (n < 1000) return n.toFixed(1);
    return Math.round(n).toLocaleString();
  }

  function buildConicGradient(entries) {
    // entries: [{key, value}] already filtered to value > 0
    const total = entries.reduce((sum, e) => sum + e.value, 0);
    if (total <= 0) {
      return `conic-gradient(var(--color-border) 0 100%)`;
    }
    let cumulative = 0;
    const stops = entries.map((e) => {
      const start = (cumulative / total) * 100;
      cumulative += e.value;
      const end = (cumulative / total) * 100;
      const color = ASSISTANT_COLORS[e.key] || '#9aa79e';
      return `${color} ${start}% ${end}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }

  function renderLegend(listEl, entries, formatter) {
    const total = entries.reduce((sum, e) => sum + e.value, 0);
    listEl.innerHTML = '';
    if (total <= 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'No data yet for this period.';
      listEl.appendChild(li);
      return;
    }
    entries.forEach((e) => {
      if (e.value <= 0) return;
      const li = document.createElement('li');
      const pct = ((e.value / total) * 100).toFixed(1);
      li.innerHTML = `
        <span class="swatch" style="background:${ASSISTANT_COLORS[e.key] || '#9aa79e'}"></span>
        <span class="legend-label">${ASSISTANT_LABELS[e.key] || e.key}</span>
        <span class="legend-value">${formatter(e.value)} &middot; ${pct}%</span>
      `;
      listEl.appendChild(li);
    });
  }

  // --- "Comparison" conversions -------------------------------------------
  // Rough, order-of-magnitude equivalences that turn raw impact numbers into
  // something relatable. These use widely-cited ballpark figures (average
  // car emissions, average smartphone specs), not precise LCA studies — for
  // personal-awareness framing only, not exact conversions.
  const COMPARISONS = {
    co2: {
      icon: '\u{1F697}', // car
      describe(kg) {
        const km = kg / 0.192; // ~192 g CO2/km, average passenger car tailpipe emissions
        if (km < 1) {
          const meters = km * 1000;
          return { figure: `${meters < 10 ? meters.toFixed(1) : Math.round(meters)} m`, caption: 'driven in an average car' };
        }
        return { figure: `${formatCount(km)} km`, caption: 'driven in an average car' };
      },
    },
    energy: {
      icon: '\u{1F4F1}', // smartphone
      describe(kwh) {
        const charges = kwh / 0.012; // ~12 Wh to fully charge a smartphone
        return { figure: formatCount(charges), caption: `smartphone charge${charges === 1 ? '' : 's'}` };
      },
    },
    water: {
      icon: '\u{1F95B}', // glass
      describe(liters) {
        const glasses = liters / 0.25; // 250 mL glass of water
        if (glasses < 0.05) {
          return { figure: `${(liters * 1000).toFixed(1)} mL`, caption: 'of water' };
        }
        return { figure: formatCount(glasses), caption: `glass${glasses === 1 ? '' : 'es'} of water` };
      },
    },
    metals: {
      icon: '⛏️', // pickaxe
      describe(kgSbeq) {
        const pct = (kgSbeq / 0.0089) * 100; // ~0.0089 kgSbeq to manufacture one smartphone (order-of-magnitude)
        return { figure: `${formatCount(pct)}%`, caption: 'of the rare metals in one smartphone' };
      },
    },
  };

  const METRICS = [
    { key: 'co2', field: 'co2Kg', unit: 'kg' },
    { key: 'energy', field: 'energyKwh', unit: 'kWh' },
    { key: 'water', field: 'waterL', unit: 'L' },
    { key: 'metals', field: 'adpeKg', unit: 'kg Sb eq' },
  ];

  function renderMetricPanel(metric, stats) {
    const entries = ORDER.map((key) => ({ key, value: (stats.byAssistant[key] || {})[metric.field] || 0 }));
    const total = entries.reduce((s, e) => s + e.value, 0);

    // Numbers view
    el(`${metric.key}Total`).textContent = formatAdaptive(total, '');
    const breakdownList = el(`${metric.key}BreakdownList`);
    breakdownList.innerHTML = '';
    entries.forEach(({ key, value }) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <span class="swatch" style="background:${ASSISTANT_COLORS[key]}"></span>
        <span class="name">${ASSISTANT_LABELS[key]}</span>
        <span class="value">${formatAdaptive(value, metric.unit)}</span>
      `;
      breakdownList.appendChild(li);
    });

    // Chart view
    el(`${metric.key}Pie`).style.background = buildConicGradient(entries);
    el(`${metric.key}Center`).innerHTML = `${formatAdaptive(total, '')}<span>${metric.unit}</span>`;
    renderLegend(el(`${metric.key}Legend`), entries, (v) => formatAdaptive(v, metric.unit));

    // Comparison view
    const comparison = COMPARISONS[metric.key];
    const totalCmp = comparison.describe(total);
    el(`${metric.key}ComparisonFigure`).innerHTML = `${totalCmp.figure}<span>${totalCmp.caption}</span>`;
    const comparisonList = el(`${metric.key}ComparisonList`);
    comparisonList.innerHTML = '';
    if (total <= 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'No data yet for this period.';
      comparisonList.appendChild(li);
    } else {
      entries.forEach(({ key, value }) => {
        if (value <= 0) return;
        const cmp = comparison.describe(value);
        const li = document.createElement('li');
        li.innerHTML = `
          <span class="swatch" style="background:${ASSISTANT_COLORS[key]}"></span>
          <span class="name">${ASSISTANT_LABELS[key]}</span>
          <span class="value">${cmp.figure} ${cmp.caption}</span>
        `;
        comparisonList.appendChild(li);
      });
    }
  }

  function render(stats) {
    el('statPrompts').textContent = formatInt(stats.totals.prompts);
    el('statTokensIn').textContent = formatInt(stats.totals.tokensIn);
    el('statTokensOut').textContent = formatInt(stats.totals.tokensOut);

    el('rangeLabel').textContent = stats.hasAnyData
      ? `Showing ${stats.rangeStart} to ${stats.rangeEnd}`
      : 'No data imported yet — upload an export below to get started.';

    METRICS.forEach((metric) => renderMetricPanel(metric, stats));

    let ecologitsCount = 0;
    let fallbackCount = 0;
    ORDER.forEach((key) => {
      const bucket = stats.byAssistant[key] || {};
      ecologitsCount += bucket.ecologitsCount || 0;
      fallbackCount += bucket.fallbackCount || 0;
    });
    const noteParts = [];
    if (ecologitsCount || fallbackCount) {
      noteParts.push(
        `${ecologitsCount} response${ecologitsCount === 1 ? '' : 's'} estimated via the live EcoLogits API` +
        (fallbackCount ? `, ${fallbackCount} via a local fallback formula (EcoLogits unreachable or model unrecognized).` : '.')
      );
    }
    noteParts.push(
      'Token counts are approximations (exports don\'t include real token counts). Prompts, tokens, CO2, energy, ' +
      'water, and metals figures are all estimates for personal awareness, not precise measurements. ' +
      'Comparison figures use rough, order-of-magnitude equivalences (e.g. average car emissions, average ' +
      'smartphone specs) to make those numbers relatable — they are illustrative, not exact conversions.'
    );
    el('dataNote').textContent = noteParts.join(' ');
  }

  async function loadStats(period) {
    const res = await fetch(`/api/stats?period=${period}`);
    const stats = await res.json();
    render(stats);
  }

  function wirePeriodToggle() {
    const buttons = document.querySelectorAll('#periodToggle button');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        currentPeriod = btn.dataset.period;
        loadStats(currentPeriod);
      });
    });
  }

  function wireMetricTabs(metricKey) {
    const buttons = document.querySelectorAll(`#${metricKey}Tabs button`);
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.tab;
        el(`${metricKey}Numbers`).classList.toggle('hidden', tab !== 'numbers');
        el(`${metricKey}Chart`).classList.toggle('hidden', tab !== 'chart');
        el(`${metricKey}Comparison`).classList.toggle('hidden', tab !== 'comparison');
      });
    });
  }

  function wireAllMetricTabs() {
    METRICS.forEach((metric) => wireMetricTabs(metric.key));
  }

  function wireUpload() {
    const fileInput = el('fileInput');
    const uploadBtn = el('uploadBtn');
    const status = el('uploadStatus');
    const labelText = el('fileLabelText');

    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      labelText.textContent = file ? file.name : 'Choose .zip file';
      uploadBtn.disabled = !file;
      status.textContent = '';
      status.className = 'upload-status';
    });

    uploadBtn.addEventListener('click', async () => {
      const file = fileInput.files[0];
      if (!file) return;

      uploadBtn.disabled = true;
      status.className = 'upload-status';
      status.textContent = 'Uploading and analyzing your export…';

      const formData = new FormData();
      formData.append('exportZip', file);

      try {
        const res = await fetch('/api/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed.');

        status.className = 'upload-status ok';
        status.textContent =
          `Imported ${data.turnsIngested} exchange(s) from ${data.conversationsFound} ` +
          `${data.platform} conversation(s).` +
          (data.modelAssumed ? ' (Model name was assumed — the export doesn\'t include it.)' : '') +
          (data.responseTextUnavailable ? ' (Gemini response lengths were estimated — Takeout doesn\'t export reply text.)' : '');

        await loadStats(currentPeriod);
      } catch (err) {
        status.className = 'upload-status err';
        status.textContent = err.message;
      } finally {
        uploadBtn.disabled = false;
      }
    });
  }

  wirePeriodToggle();
  wireAllMetricTabs();
  wireUpload();
  loadStats(currentPeriod);
})();
