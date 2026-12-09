import * as d3 from 'd3';
import { assignAgendaOverlapLanes, formatDuration } from '../core/statistics.js';
import { addDays, formatTime, today } from '../core/time.js';

const FALLBACK_COLORS = [
  '#3F7068',
  '#8C6D3F',
  '#4A5A75',
  '#5C7A5E',
  '#9E5A47',
  '#6E6378',
  '#B08B4F',
  '#5B7D87',
];

function pickColor(item, idx) {
  return item?.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

function getContrastTextColor(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return '#1F241F';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.56 ? '#FFFFFF' : '#1F241F';
}

function truncateText(text, maxLen = 18) {
  const s = String(text || '');
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function createTooltip(host) {
  const tip = document.createElement('div');
  tip.className = 'custom-chart-tooltip';
  tip.hidden = true;
  host.appendChild(tip);

  return {
    show(htmlText, event) {
      tip.textContent = htmlText;
      tip.hidden = false;
      if (event && host.getBoundingClientRect) {
        const rect = host.getBoundingClientRect();
        const x = Math.max(8, Math.min(rect.width - 140, (event.clientX || 0) - rect.left + 10));
        const y = Math.max(8, (event.clientY || 0) - rect.top - 32);
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
      }
    },
    hide() {
      tip.hidden = true;
    },
  };
}

function formatAxisTick(val, metric) {
  if (metric === 'count') return String(Math.round(val));
  if (val >= 60) {
    const h = Math.round((val / 60) * 10) / 10;
    return `${h}h`;
  }
  return `${Math.round(val)}m`;
}

function renderEmpty(container, message = 'Aucune donnée pour cette période ou ce filtre.') {
  const box = document.createElement('div');
  box.className = 'custom-chart-empty';
  box.textContent = message;
  container.appendChild(box);
}

function createSvg(container, width, height, chartType) {
  const svg = d3.select(container)
    .append('svg')
    .attr('class', `custom-chart-svg custom-chart-svg--${chartType}`)
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('role', 'img');
  return svg;
}

function renderVerticalBars(container, dataset, tooltip) {
  const items = dataset.series;
  const width = 520;
  const height = 240;
  const margin = { top: 16, right: 16, bottom: 38, left: 46 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const svg = createSvg(container, width, height, 'bar');
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scaleBand()
    .domain(items.map(d => d.label))
    .range([0, innerW])
    .padding(items.length > 14 ? 0.18 : 0.28);

  const maxVal = Math.max(1, d3.max(items, d => d.value) || 1);
  const y = d3.scaleLinear().domain([0, maxVal * 1.1]).nice().range([innerH, 0]);

  const yTicks = y.ticks(4);
  g.selectAll('.chart-grid-line')
    .data(yTicks)
    .join('line')
    .attr('class', 'chart-grid-line')
    .attr('x1', 0)
    .attr('x2', innerW)
    .attr('y1', d => y(d))
    .attr('y2', d => y(d));

  g.selectAll('.chart-y-label')
    .data(yTicks)
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', -8)
    .attr('y', d => y(d) + 3)
    .attr('text-anchor', 'end')
    .text(d => formatAxisTick(d, dataset.metric));

  g.selectAll('rect.chart-bar')
    .data(items)
    .join('rect')
    .attr('class', 'chart-bar')
    .attr('x', d => x(d.label))
    .attr('y', d => y(d.value))
    .attr('width', x.bandwidth())
    .attr('height', d => Math.max(1, innerH - y(d.value)))
    .attr('rx', 4)
    .attr('fill', (d, i) => pickColor(d, i))
    .on('mouseenter', (event, d) => {
      tooltip.show(`${d.fullLabel || d.label} : ${d.formattedValue} (${d.shareFormatted})`, event);
    })
    .on('mouseleave', () => tooltip.hide());

  const step = items.length > 12 ? Math.ceil(items.length / 8) : 1;
  g.selectAll('.chart-x-label')
    .data(items.filter((_, idx) => idx % step === 0))
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', d => (x(d.label) || 0) + x.bandwidth() / 2)
    .attr('y', innerH + 18)
    .attr('text-anchor', 'middle')
    .text(d => truncateText(d.label, 10));
}

function renderStackedBars(container, dataset, tooltip) {
  const rows = dataset.rows;
  const stacks = dataset.stacks;
  if (dataset.timeGrain === 'raw' || !Array.isArray(rows) || !Array.isArray(stacks) || !stacks.length) {
    renderVerticalBars(container, dataset, tooltip);
    return;
  }

  const width = 520;
  const height = 240;
  const margin = { top: 16, right: 16, bottom: 36, left: 46 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const svg = createSvg(container, width, height, 'stackedBar');
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const stackGen = d3.stack()
    .keys(stacks.map(s => s.id))
    .value((row, key) => row.valuesByStack?.[key] || 0);
  const layers = stackGen(rows);
  const stackMeta = new Map(stacks.map((s, idx) => [s.id, { ...s, color: s.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length] }]));

  const x = d3.scaleBand()
    .domain(rows.map(r => r.label))
    .range([0, innerW])
    .padding(rows.length > 14 ? 0.18 : 0.28);

  const maxTotal = Math.max(1, d3.max(rows, r => r.total) || 1);
  const y = d3.scaleLinear().domain([0, maxTotal * 1.1]).nice().range([innerH, 0]);

  const yTicks = y.ticks(4);
  g.selectAll('.chart-grid-line')
    .data(yTicks)
    .join('line')
    .attr('class', 'chart-grid-line')
    .attr('x1', 0)
    .attr('x2', innerW)
    .attr('y1', d => y(d))
    .attr('y2', d => y(d));

  g.selectAll('.chart-y-label')
    .data(yTicks)
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', -8)
    .attr('y', d => y(d) + 3)
    .attr('text-anchor', 'end')
    .text(d => formatAxisTick(d, dataset.metric));

  for (const layer of layers) {
    const meta = stackMeta.get(layer.key);
    const safeKey = String(layer.key).replace(/[^a-zA-Z0-9_-]/g, '_');
    g.selectAll(`.chart-bar-stack-${safeKey}`)
      .data(layer)
      .join('rect')
      .attr('class', `chart-bar chart-bar-stack-${safeKey}`)
      .attr('x', d => x(d.data.label))
      .attr('y', d => y(d[1]))
      .attr('width', x.bandwidth())
      .attr('height', d => Math.max(0, y(d[0]) - y(d[1])))
      .attr('rx', 2)
      .attr('fill', meta?.color || '#3F7068')
      .on('mouseenter', (event, d) => {
        const val = d[1] - d[0];
        const formatted = dataset.metric === 'count' ? `${val} session${val > 1 ? 's' : ''}` : formatDuration(val);
        tooltip.show(`${d.data.date} · ${meta?.label || ''} : ${formatted}`, event);
      })
      .on('mouseleave', () => tooltip.hide());
  }

  const step = rows.length > 12 ? Math.ceil(rows.length / 8) : 1;
  g.selectAll('.chart-x-label')
    .data(rows.filter((_, idx) => idx % step === 0))
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', d => (x(d.label) || 0) + x.bandwidth() / 2)
    .attr('y', innerH + 18)
    .attr('text-anchor', 'middle')
    .text(d => d.label);

  // Compact legend row below chart
  const legend = document.createElement('div');
  legend.className = 'custom-chart-inline-legend';
  for (const stack of stacks.slice(0, 8)) {
    const item = document.createElement('span');
    item.className = 'custom-chart-inline-legend-item';
    const dot = document.createElement('span');
    dot.className = 'custom-chart-legend-dot';
    dot.style.background = stack.color || '#3F7068';
    const label = document.createElement('span');
    label.textContent = stack.label;
    item.append(dot, label);
    legend.appendChild(item);
  }
  container.appendChild(legend);
}

function renderHorizontalBars(container, dataset) {
  const items = dataset.series.slice(0, 10);
  const maxVal = Math.max(1, d3.max(items, d => d.value) || 1);

  const list = document.createElement('div');
  list.className = 'custom-hbar-list';
  items.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'custom-hbar-row';

    const header = document.createElement('div');
    header.className = 'custom-hbar-header';

    const left = document.createElement('div');
    left.className = 'custom-hbar-left';
    const dot = document.createElement('span');
    dot.className = 'custom-chart-legend-dot';
    dot.style.background = pickColor(item, idx);
    const name = document.createElement('span');
    name.className = 'custom-hbar-name';
    name.textContent = item.label;
    left.append(dot, name);
    if (item.subLabel) {
      const sub = document.createElement('span');
      sub.className = 'custom-hbar-sub';
      sub.textContent = `· ${item.subLabel}`;
      left.appendChild(sub);
    }

    const right = document.createElement('div');
    right.className = 'custom-hbar-right';
    const valSpan = document.createElement('span');
    valSpan.className = 'custom-hbar-val';
    valSpan.textContent = item.formattedValue;
    const pctSpan = document.createElement('span');
    pctSpan.className = 'custom-hbar-pct';
    pctSpan.textContent = item.shareFormatted;
    right.append(valSpan, pctSpan);

    header.append(left, right);

    const track = document.createElement('div');
    track.className = 'custom-hbar-track';
    const fill = document.createElement('div');
    fill.className = 'custom-hbar-fill';
    fill.style.width = `${Math.max(2, Math.round((item.value / maxVal) * 1000) / 10)}%`;
    fill.style.background = pickColor(item, idx);
    track.appendChild(fill);

    row.append(header, track);
    list.appendChild(row);
  });
  container.appendChild(list);
}

function renderLineOrArea(container, dataset, chartType, tooltip) {
  const items = dataset.series;
  const width = 520;
  const height = 240;
  const margin = { top: 16, right: 16, bottom: 38, left: 46 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const svg = createSvg(container, width, height, chartType);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scalePoint()
    .domain(items.map(d => d.label))
    .range([0, innerW])
    .padding(0.4);

  const maxVal = Math.max(1, d3.max(items, d => d.value) || 1);
  const y = d3.scaleLinear().domain([0, maxVal * 1.12]).nice().range([innerH, 0]);

  const yTicks = y.ticks(4);
  g.selectAll('.chart-grid-line')
    .data(yTicks)
    .join('line')
    .attr('class', 'chart-grid-line')
    .attr('x1', 0)
    .attr('x2', innerW)
    .attr('y1', d => y(d))
    .attr('y2', d => y(d));

  g.selectAll('.chart-y-label')
    .data(yTicks)
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', -8)
    .attr('y', d => y(d) + 3)
    .attr('text-anchor', 'end')
    .text(d => formatAxisTick(d, dataset.metric));

  const strokeColor = '#3F7068';
  if (chartType === 'area') {
    const areaGen = d3.area()
      .x(d => x(d.label))
      .y0(innerH)
      .y1(d => y(d.value))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(items)
      .attr('class', 'chart-area-fill')
      .attr('d', areaGen)
      .attr('fill', strokeColor)
      .attr('fill-opacity', 0.16);
  }

  const lineGen = d3.line()
    .x(d => x(d.label))
    .y(d => y(d.value))
    .curve(d3.curveMonotoneX);

  g.append('path')
    .datum(items)
    .attr('class', 'chart-line-path')
    .attr('fill', 'none')
    .attr('stroke', strokeColor)
    .attr('stroke-width', 2.25)
    .attr('d', lineGen);

  g.selectAll('circle.chart-point')
    .data(items)
    .join('circle')
    .attr('class', 'chart-point')
    .attr('cx', d => x(d.label))
    .attr('cy', d => y(d.value))
    .attr('r', items.length > 16 ? 3 : 4)
    .attr('fill', '#FFFFFF')
    .attr('stroke', d => d.color || strokeColor)
    .attr('stroke-width', 2)
    .on('mouseenter', (event, d) => {
      tooltip.show(`${d.fullLabel || d.label} : ${d.formattedValue}`, event);
    })
    .on('mouseleave', () => tooltip.hide());

  const step = items.length > 12 ? Math.ceil(items.length / 8) : 1;
  g.selectAll('.chart-x-label')
    .data(items.filter((_, idx) => idx % step === 0))
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', d => x(d.label))
    .attr('y', innerH + 18)
    .attr('text-anchor', 'middle')
    .text(d => truncateText(d.label, 10));
}

function renderDonut(container, dataset, tooltip) {
  const items = dataset.series.filter(d => d.value > 0).slice(0, 8);
  if (!items.length) {
    renderEmpty(container);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'custom-donut-layout';
  container.appendChild(wrap);

  const size = 210;
  const radius = size / 2 - 8;
  const svg = createSvg(wrap, size, size, 'donut');
  const g = svg.append('g').attr('transform', `translate(${size / 2},${size / 2})`);

  const pie = d3.pie().value(d => d.value).sort(null);
  const arc = d3.arc().innerRadius(radius * 0.62).outerRadius(radius).cornerRadius(3).padAngle(0.02);

  g.selectAll('path.chart-donut-arc')
    .data(pie(items))
    .join('path')
    .attr('class', 'chart-donut-arc')
    .attr('d', arc)
    .attr('fill', (d, i) => pickColor(d.data, i))
    .on('mouseenter', (event, d) => {
      tooltip.show(`${d.data.label} : ${d.data.formattedValue} (${d.data.shareFormatted})`, event);
    })
    .on('mouseleave', () => tooltip.hide());

  g.append('text')
    .attr('class', 'chart-donut-total')
    .attr('text-anchor', 'middle')
    .attr('dy', '-0.1em')
    .text(dataset.formattedTotal);

  g.append('text')
    .attr('class', 'chart-donut-sub')
    .attr('text-anchor', 'middle')
    .attr('dy', '1.3em')
    .text(dataset.metric === 'count' ? 'Total sessions' : dataset.metric === 'avg' ? 'Moyenne' : 'Temps total');

  const legend = document.createElement('div');
  legend.className = 'custom-donut-legend';
  items.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'custom-donut-legend-row';
    const left = document.createElement('span');
    left.className = 'custom-donut-legend-left';
    const dot = document.createElement('span');
    dot.className = 'custom-chart-legend-dot';
    dot.style.background = pickColor(item, idx);
    const label = document.createElement('span');
    label.className = 'custom-donut-legend-label';
    label.textContent = item.label;
    left.append(dot, label);

    const right = document.createElement('span');
    right.className = 'custom-donut-legend-val';
    right.textContent = `${item.formattedValue} · ${item.shareFormatted}`;

    row.append(left, right);
    legend.appendChild(row);
  });
  wrap.appendChild(legend);
}

function renderRadar(container, dataset, tooltip) {
  let items = dataset.series;
  if (items.length > 12) {
    // Group 24h into 12 2-hour spokes for crisp spider legibility
    const grouped = [];
    for (let i = 0; i < items.length; i += 2) {
      const a = items[i];
      const b = items[i + 1];
      const mins = (a?.minutes || 0) + (b?.minutes || 0);
      const count = (a?.count || 0) + (b?.count || 0);
      const val = (a?.value || 0) + (b?.value || 0);
      grouped.push({
        label: a.label,
        value: val,
        formattedValue: dataset.metric === 'count' ? `${count} session${count > 1 ? 's' : ''}` : formatDuration(mins),
      });
    }
    items = grouped;
  }
  if (items.length < 3) {
    renderHorizontalBars(container, dataset);
    return;
  }

  const size = 270;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 88;
  const levels = 4;
  const maxVal = Math.max(1, d3.max(items, d => d.value) || 1);

  const svg = createSvg(container, size, size, 'radar');
  const g = svg.append('g').attr('transform', `translate(${cx},${cy})`);
  const angleStep = (Math.PI * 2) / items.length;

  for (let lvl = 1; lvl <= levels; lvl += 1) {
    const r = (radius * lvl) / levels;
    const ringPts = items.map((_, i) => {
      const angle = i * angleStep - Math.PI / 2;
      return `${Math.cos(angle) * r},${Math.sin(angle) * r}`;
    }).join(' ');
    g.append('polygon')
      .attr('class', 'chart-radar-ring')
      .attr('points', ringPts)
      .attr('fill', 'none');
  }

  items.forEach((item, i) => {
    const angle = i * angleStep - Math.PI / 2;
    const x2 = Math.cos(angle) * radius;
    const y2 = Math.sin(angle) * radius;
    g.append('line')
      .attr('class', 'chart-radar-spoke')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', x2)
      .attr('y2', y2);

    const lx = Math.cos(angle) * (radius + 18);
    const ly = Math.sin(angle) * (radius + 18);
    g.append('text')
      .attr('class', 'chart-axis-text')
      .attr('x', lx)
      .attr('y', ly + 3)
      .attr('text-anchor', Math.abs(lx) < 6 ? 'middle' : lx > 0 ? 'start' : 'end')
      .text(truncateText(item.label, 11));
  });

  const coords = items.map((item, i) => {
    const r = (item.value / maxVal) * radius;
    const angle = i * angleStep - Math.PI / 2;
    return {
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      item,
    };
  });

  g.append('polygon')
    .attr('class', 'chart-radar-area')
    .attr('points', coords.map(c => `${c.x},${c.y}`).join(' '))
    .attr('fill', '#3F7068')
    .attr('fill-opacity', 0.22)
    .attr('stroke', '#3F7068')
    .attr('stroke-width', 2);

  g.selectAll('circle.chart-point')
    .data(coords)
    .join('circle')
    .attr('class', 'chart-point')
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)
    .attr('r', 4)
    .attr('fill', '#FFFFFF')
    .attr('stroke', '#3F7068')
    .attr('stroke-width', 2)
    .on('mouseenter', (event, d) => {
      tooltip.show(`${d.item.label} : ${d.item.formattedValue}`, event);
    })
    .on('mouseleave', () => tooltip.hide());
}

function renderHeatmap(container, dataset, tooltip) {
  const { rowLabels = [], colLabels = [], cells = [], maxValue = 0 } = dataset;
  if (!cells.length) {
    renderEmpty(container);
    return;
  }

  const width = 520;
  const height = 248;
  const margin = { top: 28, right: 12, bottom: 12, left: 48 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const svg = createSvg(container, width, height, 'heatmap');
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const x = d3.scaleBand().domain(colLabels).range([0, innerW]).padding(0.08);
  const y = d3.scaleBand().domain(rowLabels).range([0, innerH]).padding(0.1);
  const colorScale = d3.scaleLinear()
    .domain([0, Math.max(1, maxValue)])
    .range(['#F1EDE3', '#2F5C4D']);

  g.selectAll('.chart-heatmap-col')
    .data(colLabels)
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', d => (x(d) || 0) + x.bandwidth() / 2)
    .attr('y', -10)
    .attr('text-anchor', 'middle')
    .text(d => d);

  g.selectAll('.chart-heatmap-row')
    .data(rowLabels)
    .join('text')
    .attr('class', 'chart-axis-text')
    .attr('x', -8)
    .attr('y', d => (y(d) || 0) + y.bandwidth() / 2 + 4)
    .attr('text-anchor', 'end')
    .text(d => d);

  g.selectAll('rect.chart-heatmap-cell')
    .data(cells)
    .join('rect')
    .attr('class', 'chart-heatmap-cell')
    .attr('x', d => x(d.colLabel))
    .attr('y', d => y(d.rowLabel))
    .attr('width', x.bandwidth())
    .attr('height', y.bandwidth())
    .attr('rx', 4)
    .attr('fill', d => (d.value > 0 ? colorScale(d.value) : '#F5F2EA'))
    .on('mouseenter', (event, d) => {
      tooltip.show(`${d.rowLabel} · ${d.colLabel} : ${d.formattedValue} (${d.count} session${d.count > 1 ? 's' : ''})`, event);
    })
    .on('mouseleave', () => tooltip.hide());

  g.selectAll('text.chart-heatmap-val')
    .data(cells.filter(d => d.value > 0))
    .join('text')
    .attr('class', 'chart-heatmap-val')
    .attr('x', d => (x(d.colLabel) || 0) + x.bandwidth() / 2)
    .attr('y', d => (y(d.rowLabel) || 0) + y.bandwidth() / 2 + 4)
    .attr('text-anchor', 'middle')
    .attr('fill', d => (maxValue > 0 && d.value / maxValue > 0.45 ? '#FFFFFF' : '#1F241F'))
    .text(d => formatAxisTick(d.value, dataset.metric));
}

function renderTreemap(container, dataset, tooltip) {
  const items = dataset.series.filter(d => d.value > 0).slice(0, 12);
  if (!items.length) {
    renderEmpty(container);
    return;
  }

  const width = 520;
  const height = 240;
  const root = d3.hierarchy({
    children: items.map((item, idx) => ({
      ...item,
      color: pickColor(item, idx),
    })),
  }).sum(d => d.value || 0);

  d3.treemap().size([width, height]).padding(4).round(true)(root);

  const svg = createSvg(container, width, height, 'treemap');
  const leaves = root.leaves();

  const cell = svg.selectAll('g.chart-treemap-node')
    .data(leaves)
    .join('g')
    .attr('class', 'chart-treemap-node')
    .attr('transform', d => `translate(${d.x0},${d.y0})`);

  cell.append('rect')
    .attr('width', d => Math.max(1, d.x1 - d.x0))
    .attr('height', d => Math.max(1, d.y1 - d.y0))
    .attr('rx', 6)
    .attr('fill', d => d.data.color)
    .on('mouseenter', (event, d) => {
      tooltip.show(`${d.data.label} : ${d.data.formattedValue} (${d.data.shareFormatted})`, event);
    })
    .on('mouseleave', () => tooltip.hide());

  cell.each(function appendLabel(d) {
    const w = d.x1 - d.x0;
    const h = d.y1 - d.y0;
    if (w < 54 || h < 34) return;
    const textColor = getContrastTextColor(d.data.color);
    const nodeSel = d3.select(this);
    nodeSel.append('text')
      .attr('class', 'chart-treemap-label')
      .attr('x', 8)
      .attr('y', 19)
      .attr('fill', textColor)
      .text(truncateText(d.data.label, Math.max(6, Math.floor(w / 8))));
    if (h >= 50) {
      nodeSel.append('text')
        .attr('class', 'chart-treemap-value')
        .attr('x', 8)
        .attr('y', 36)
        .attr('fill', textColor)
        .text(`${d.data.formattedValue} · ${d.data.shareFormatted}`);
    }
  });
}

function renderDataTable(container, dataset) {
  const items = dataset.series.filter(d => d.value > 0 || d.count > 0);
  if (!items.length) {
    renderEmpty(container);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'custom-chart-table-wrap';
  const table = document.createElement('table');
  table.className = 'custom-chart-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const [idx, label] of ['Élément', 'Durée', 'Sessions', 'Moyenne', 'Part'].entries()) {
    const th = document.createElement('th');
    th.textContent = label;
    if (idx > 0) th.className = 'is-num';
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const visibleItems = items.slice(0, 40);
  visibleItems.forEach((item, idx) => {
    const tr = document.createElement('tr');

    const tdLabel = document.createElement('td');
    const labelWrap = document.createElement('div');
    labelWrap.className = 'custom-chart-table-label';
    const dot = document.createElement('span');
    dot.className = 'custom-chart-legend-dot';
    dot.style.background = pickColor(item, idx);
    const nameStack = document.createElement('div');
    nameStack.className = 'custom-chart-table-names';
    const txt = document.createElement('span');
    txt.className = 'custom-chart-table-main';
    txt.textContent = item.fullLabel || item.label;
    nameStack.appendChild(txt);
    if (item.subLabel) {
      const sub = document.createElement('span');
      sub.className = 'custom-chart-table-sub';
      sub.textContent = item.subLabel;
      nameStack.appendChild(sub);
    }
    labelWrap.append(dot, nameStack);
    tdLabel.appendChild(labelWrap);

    const tdMins = document.createElement('td');
    tdMins.className = 'is-num';
    tdMins.textContent = item.formattedMinutes;

    const tdCount = document.createElement('td');
    tdCount.className = 'is-num';
    tdCount.textContent = String(item.count);

    const tdAvg = document.createElement('td');
    tdAvg.className = 'is-num';
    tdAvg.textContent = item.formattedAvg;

    const tdShare = document.createElement('td');
    tdShare.className = 'is-num';
    tdShare.textContent = item.shareFormatted;

    tr.append(tdLabel, tdMins, tdCount, tdAvg, tdShare);
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);

  const totalMins = items.reduce((s, d) => s + Math.max(0, Number(d.minutes) || 0), 0);
  const totalCount = items.reduce((s, d) => s + Math.max(0, Number(d.count) || 0), 0);
  const overallAvg = totalCount > 0 ? Math.round(totalMins / totalCount) : 0;
  const formatTableMins = (mins) => {
    const rounded = Math.max(0, Math.round(mins));
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} h`;
    return `${h} h ${String(m).padStart(2, '0')}`;
  };

  const tfoot = document.createElement('tfoot');
  const footRow = document.createElement('tr');
  const ftLabel = document.createElement('td');
  ftLabel.textContent = items.length > visibleItems.length
    ? `Total (${visibleItems.length}/${items.length} affichés)`
    : `Total (${items.length})`;
  const ftMins = document.createElement('td');
  ftMins.className = 'is-num';
  ftMins.textContent = formatTableMins(totalMins);
  const ftCount = document.createElement('td');
  ftCount.className = 'is-num';
  ftCount.textContent = String(totalCount);
  const ftAvg = document.createElement('td');
  ftAvg.className = 'is-num';
  ftAvg.textContent = formatTableMins(overallAvg);
  const ftShare = document.createElement('td');
  ftShare.className = 'is-num';
  ftShare.textContent = '100.0%';
  footRow.append(ftLabel, ftMins, ftCount, ftAvg, ftShare);
  tfoot.appendChild(footRow);
  table.appendChild(tfoot);

  wrap.appendChild(table);
  container.appendChild(wrap);
}

function formatAgendaDateLabel(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return String(ymd || '');
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return ymd;
  }
}

function hexToRgba(hex, alpha = 0.16) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(63, 112, 104, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function renderAgenda(container, dataset, tooltip, options = {}) {
  const {
    selectedDate = today(),
    refDate = today(),
    availableDates = [],
    startHour = 0,
    endHour = 24,
    fullDay = false,
    nowMinutes = null,
    liveNowMinutes = nowMinutes,
    totalMinutes = 0,
    periodTotalMinutes = totalMinutes,
    formattedTotal = formatDuration(totalMinutes),
    formattedPeriodTotal = formatDuration(periodTotalMinutes),
    sessionCount = 0,
    periodSessionCount = sessionCount,
    liveCount = 0,
    pausedCount = 0,
    items = [],
  } = dataset || {};

  const showDateNav = options.showDateNav !== false;
  const hourHeight = fullDay ? 32 : (options.compact ? 42 : 52);
  const totalHours = Math.max(1, endHour - startHour);
  const trackHeight = totalHours * hourHeight;

  const wrap = document.createElement('div');
  wrap.className = `agenda-chart${options.compact ? ' is-compact' : ''}`;
  wrap.dataset.agendaChart = 'true';
  wrap.dataset.agendaDate = selectedDate;

  const cols = Array.isArray(dataset?.columns) && dataset.columns.length > 0
    ? dataset.columns
    : [{
        date: selectedDate,
        label: formatAgendaDateLabel(selectedDate),
        shortLabel: selectedDate.slice(5).replace('-', '/'),
        totalMinutes,
        formattedMinutes: formattedTotal,
        sessionCount,
        items,
      }];

  const isMultiDay = cols.length > 1;
  const headerBar = document.createElement('div');
  headerBar.className = 'agenda-header-bar';

  if (showDateNav) {
    const navGroup = document.createElement('div');
    navGroup.className = 'agenda-date-nav';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn small secondary agenda-nav-btn';
    prevBtn.dataset.behaviorTarget = 'agenda-prev-day';
    prevBtn.setAttribute('aria-label', 'Jour précédent');
    prevBtn.textContent = '‹';
    prevBtn.onclick = () => options.onDateChange?.(addDays(selectedDate, -1));

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.className = 'agenda-date-input';
    dateInput.value = selectedDate;
    dateInput.dataset.behaviorTarget = 'agenda-date-input';
    dateInput.setAttribute('aria-label', 'Choisir la date de l’agenda');
    dateInput.onchange = () => {
      if (dateInput.value) options.onDateChange?.(dateInput.value);
    };

    const dateReadable = document.createElement('span');
    dateReadable.className = 'agenda-date-readable';
    dateReadable.textContent = selectedDate === refDate
      ? `Aujourd’hui · ${formatAgendaDateLabel(selectedDate)}`
      : formatAgendaDateLabel(selectedDate);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn small secondary agenda-nav-btn';
    nextBtn.dataset.behaviorTarget = 'agenda-next-day';
    nextBtn.setAttribute('aria-label', 'Jour suivant');
    nextBtn.textContent = '›';
    nextBtn.onclick = () => options.onDateChange?.(addDays(selectedDate, 1));

    navGroup.append(prevBtn, dateInput, nextBtn, dateReadable);

    if (selectedDate !== refDate) {
      const todayBtn = document.createElement('button');
      todayBtn.type = 'button';
      todayBtn.className = 'btn small secondary agenda-today-btn';
      todayBtn.dataset.behaviorTarget = 'agenda-today-btn';
      todayBtn.textContent = 'Aujourd’hui';
      todayBtn.onclick = () => options.onDateChange?.(refDate);
      navGroup.appendChild(todayBtn);
    }

    headerBar.appendChild(navGroup);
  } else {
    const dayTitle = document.createElement('span');
    dayTitle.className = 'agenda-date-readable';
    dayTitle.textContent = selectedDate === refDate
      ? `Aujourd’hui · ${formatAgendaDateLabel(selectedDate)}`
      : formatAgendaDateLabel(selectedDate);
    headerBar.appendChild(dayTitle);
  }

  const toolsGroup = document.createElement('div');
  toolsGroup.className = 'agenda-tools-group';

  const summaryTextParts = isMultiDay
    ? [
        formattedPeriodTotal,
        `${periodSessionCount} session${periodSessionCount > 1 ? 's' : ''}`,
        `${cols.length} jours`,
      ]
    : [
        formattedTotal,
        `${sessionCount} session${sessionCount > 1 ? 's' : ''}`,
      ];
  if (liveCount > 0) {
    summaryTextParts.push(`${liveCount} en cours`);
  }
  if (pausedCount > 0) {
    summaryTextParts.push(`${pausedCount} en pause`);
  }
  const summaryEl = document.createElement('span');
  summaryEl.className = 'agenda-day-summary';
  summaryEl.dataset.agendaSummary = 'true';
  summaryEl.textContent = summaryTextParts.join(' · ');

  const rangeBtn = document.createElement('button');
  rangeBtn.type = 'button';
  rangeBtn.className = `btn small secondary agenda-range-toggle${fullDay ? ' active' : ''}`;
  rangeBtn.dataset.behaviorTarget = 'agenda-toggle-fullday';
  rangeBtn.setAttribute('aria-pressed', String(Boolean(fullDay)));
  rangeBtn.textContent = fullDay ? 'Plage active' : '00h–24h';
  rangeBtn.title = fullDay ? 'Recentrer sur la plage horaire active' : 'Afficher toute la journée (00h–24h)';
  rangeBtn.onclick = () => options.onToggleFullDay?.(!fullDay);

  toolsGroup.append(summaryEl, rangeBtn);
  headerBar.appendChild(toolsGroup);
  wrap.appendChild(headerBar);

  if (!items.length) {
    const emptyBox = document.createElement('div');
    emptyBox.className = 'custom-chart-empty agenda-empty-state';
    const msg = document.createElement('p');
    msg.className = 'agenda-empty-msg';
    msg.textContent = `Aucun enregistrement pour le ${formatAgendaDateLabel(selectedDate)}.`;
    emptyBox.appendChild(msg);

    if (showDateNav && availableDates.length > 0) {
      const latest = availableDates[availableDates.length - 1];
      if (latest?.date && latest.date !== selectedDate) {
        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'btn small secondary agenda-jump-btn';
        jumpBtn.dataset.behaviorTarget = 'agenda-jump-latest';
        jumpBtn.textContent = `Voir le ${formatAgendaDateLabel(latest.date)} (${latest.formattedMinutes})`;
        jumpBtn.onclick = () => options.onDateChange?.(latest.date);
        emptyBox.appendChild(jumpBtn);
      }
    }

    wrap.appendChild(emptyBox);
    container.appendChild(wrap);
    return;
  }

  const viewport = document.createElement('div');
  viewport.className = 'agenda-scroll-viewport';

  const board = document.createElement('div');
  board.className = 'agenda-board';
  board.style.setProperty('--agenda-cols', String(cols.length));

  const headerRow = document.createElement('div');
  headerRow.className = 'agenda-days-header-row';

  const emptyHeaderCell = document.createElement('div');
  emptyHeaderCell.className = 'agenda-days-header-empty';
  emptyHeaderCell.textContent = 'Heure';
  headerRow.appendChild(emptyHeaderCell);

  for (const colData of cols) {
    const colHeader = document.createElement('div');
    const isSelected = colData.date === selectedDate;
    const isTodayCol = colData.date === refDate;
    colHeader.className = `agenda-col-header${isSelected ? ' is-selected-col' : ''}${isTodayCol ? ' is-today-col' : ''}`;

    const colBtn = document.createElement('button');
    colBtn.type = 'button';
    colBtn.className = `agenda-col-title-btn${isSelected ? ' is-selected-col' : ''}`;
    colBtn.title = `${colData.label} — Cliquez pour centrer`;
    colBtn.onclick = () => options.onDateChange?.(colData.date);

    const dateSpan = document.createElement('span');
    dateSpan.className = 'agenda-col-date-label';
    dateSpan.textContent = isTodayCol && isMultiDay
      ? `Auj. · ${colData.shortLabel || colData.date}`
      : (colData.shortLabel || colData.date);

    const durSpan = document.createElement('span');
    durSpan.className = 'agenda-col-dur-label';
    const colMins = Number.isFinite(colData.totalMinutes)
      ? colData.totalMinutes
      : (colData.items || []).reduce((acc, it) => acc + (it.isLive ? 0 : (Number(it.mins) || 0)), 0);
    durSpan.textContent = colData.formattedMinutes || formatDuration(colMins);

    colBtn.append(dateSpan, durSpan);
    colHeader.appendChild(colBtn);
    headerRow.appendChild(colHeader);
  }
  board.appendChild(headerRow);

  const grid = document.createElement('div');
  grid.className = 'agenda-grid';
  grid.style.height = `${trackHeight}px`;

  const hoursCol = document.createElement('div');
  hoursCol.className = 'agenda-hours-col';
  hoursCol.setAttribute('aria-hidden', 'true');

  for (let h = startHour; h < endHour; h += 1) {
    const hourTop = (h - startHour) * hourHeight;
    const label = document.createElement('div');
    label.className = `agenda-hour-label${h === startHour ? ' is-start-hour' : ''}${h % 6 === 0 ? ' is-major-hour' : ''}`;
    label.style.top = `${hourTop}px`;
    label.textContent = `${String(h).padStart(2, '0')}:00`;
    hoursCol.appendChild(label);
  }
  const endLabel = document.createElement('div');
  endLabel.className = 'agenda-hour-label is-end-hour';
  endLabel.style.top = `${trackHeight}px`;
  endLabel.textContent = `${String(endHour).padStart(2, '0')}:00`;
  hoursCol.appendChild(endLabel);
  grid.appendChild(hoursCol);

  const startMinBound = startHour * 60;
  const endMinBound = endHour * 60;
  let earliestActiveMin = Infinity;

  for (const [_colIdx, colData] of cols.entries()) {
    const colContainer = document.createElement('div');
    colContainer.className = `agenda-day-column${colData.date === selectedDate ? ' is-selected-col' : ''}${colData.date === refDate ? ' is-today-col' : ''}`;
    colContainer.style.height = `${trackHeight}px`;
    colContainer.dataset.agendaColDate = colData.date;

    const trackCol = document.createElement('div');
    trackCol.className = 'agenda-track-col';
    trackCol.dataset.agendaTrack = 'true';
    trackCol.style.height = `${trackHeight}px`;

    for (let h = startHour; h < endHour; h += 1) {
      const hourTop = (h - startHour) * hourHeight;
      const row = document.createElement('div');
      row.className = `agenda-hour-row${h % 6 === 0 ? ' is-major-hour' : ''}`;
      row.style.top = `${hourTop}px`;
      row.style.height = `${hourHeight}px`;
      row.dataset.agendaHour = String(h);

      const halfLine = document.createElement('div');
      halfLine.className = 'agenda-half-hour-line';
      row.appendChild(halfLine);
      trackCol.appendChild(row);
    }

    const effectiveNowMin = colData.date === refDate
      ? (Number.isFinite(liveNowMinutes) ? liveNowMinutes : nowMinutes)
      : null;
    if (Number.isFinite(effectiveNowMin) && effectiveNowMin >= startMinBound && effectiveNowMin <= endMinBound) {
      const nowTop = ((effectiveNowMin - startMinBound) / 60) * hourHeight;
      const nowLine = document.createElement('div');
      nowLine.className = 'agenda-now-line';
      nowLine.style.top = `${nowTop}px`;
      nowLine.dataset.agendaNowLine = 'true';

      const nowTag = document.createElement('span');
      nowTag.className = `agenda-now-tag${effectiveNowMin < 25 ? ' is-near-top' : ''}`;
      nowTag.textContent = formatTime(effectiveNowMin);
      nowLine.appendChild(nowTag);
      trackCol.appendChild(nowLine);
    }

    for (const item of (colData.items || [])) {
      earliestActiveMin = Math.min(earliestActiveMin, item.startMinutes);
      const clampedStart = Math.max(startMinBound, Math.min(endMinBound - 1, item.startMinutes));
      const rawEnd = Math.max(clampedStart + 1, item.endMinutes);
      const clampedEnd = Math.min(endMinBound, rawEnd);
      const durationPx = ((clampedEnd - clampedStart) / 60) * hourHeight;
      const heightPx = Math.max(20, durationPx);
      const topPx = Math.min(trackHeight - heightPx, ((clampedStart - startMinBound) / 60) * hourHeight);

      const laneCount = Math.max(1, item.laneCount || 1);
      const laneIndex = Math.max(0, Math.min(laneCount - 1, item.laneIndex || 0));
      const leftPct = (laneIndex / laneCount) * 100;
      const widthPct = (1 / laneCount) * 100;

      const spanMins = Math.max(1, clampedEnd - clampedStart);
      const isNonSelectable = Boolean(item.isLive || item.isPaused || item.isUncommitted || !options.onSelectEntry);
      const block = document.createElement(isNonSelectable ? 'div' : 'button');
      if (block.tagName === 'BUTTON') {
        block.type = 'button';
      }
      block.className = `agenda-event-block${item.isLive ? ' is-live' : ''}${item.isPaused ? ' is-paused' : ''}${item.pausedMs > 0 ? ' has-pauses' : ''}${item.isAsync ? ' is-async' : ''}${item.isAppObservation ? ' is-app-observation' : ''}${heightPx < 32 ? ' is-compact-block' : ''}`;
      block.dataset.agendaEventId = item.id;
      block.dataset.agendaActivity = item.activity;
      if (item.isPaused) block.dataset.agendaPaused = 'true';
      block.style.top = `${Math.round(topPx * 10) / 10}px`;
      block.style.height = `${Math.round(heightPx * 10) / 10}px`;
      block.style.left = `calc(${leftPct}% + 2px)`;
      block.style.width = `calc(${widthPct}% - 4px)`;
      block.style.backgroundColor = hexToRgba(item.categoryColor, item.isLive ? 0.24 : (item.isPaused ? 0.12 : 0.16));
      block.style.borderColor = hexToRgba(item.categoryColor, item.isLive ? 0.9 : 0.65);

      if (Array.isArray(item.pauseSegments) && item.pauseSegments.length > 0) {
        for (const pSeg of item.pauseSegments) {
          const pStart = Math.max(clampedStart, pSeg.startMinutes);
          const pEnd = Math.min(clampedEnd, pSeg.endMinutes);
          if (pEnd <= pStart) continue;
          const gapEl = document.createElement('div');
          gapEl.className = `agenda-event-pause-gap${pSeg.isOngoing ? ' is-ongoing' : ''}`;
          gapEl.dataset.agendaPauseSegment = 'true';
          gapEl.style.top = `${Math.max(0, Math.min(100, ((pStart - clampedStart) / spanMins) * 100))}%`;
          gapEl.style.height = `${Math.max(4, Math.min(100, ((pEnd - pStart) / spanMins) * 100))}%`;
          gapEl.title = `Pause ${pSeg.start}–${pSeg.end}`;
          block.appendChild(gapEl);
        }
      }

      const swatch = document.createElement('span');
      swatch.className = 'agenda-event-swatch';
      swatch.style.backgroundColor = item.categoryColor || '#3F7068';
      swatch.setAttribute('aria-hidden', 'true');

      const body = document.createElement('div');
      body.className = 'agenda-event-body';

      const titleLine = document.createElement('div');
      titleLine.className = 'agenda-event-title-line';
      const titleEl = document.createElement('span');
      titleEl.className = 'agenda-event-title';
      titleEl.textContent = item.activity;
      titleLine.append(swatch, titleEl);

      const timeRangeText = `${item.start}–${item.end}`;
      const pauseShort = item.formattedPauseDuration ? `⏸ ${item.formattedPauseDuration}` : (item.isPaused ? '⏸ Pause' : '');

      if (heightPx < 32) {
        const inlineDur = document.createElement('span');
        inlineDur.className = 'agenda-event-inline-dur';
        inlineDur.textContent = pauseShort ? `${item.formattedDuration} · ${pauseShort}` : item.formattedDuration;

        const inlineMeta = document.createElement('span');
        inlineMeta.className = 'agenda-event-inline-meta';
        inlineMeta.textContent = timeRangeText;

        titleLine.append(inlineDur, inlineMeta);
        body.appendChild(titleLine);
      } else {
        const inlineDur = document.createElement('span');
        inlineDur.className = 'agenda-event-inline-dur';
        inlineDur.textContent = item.formattedDuration;
        titleLine.appendChild(inlineDur);
        body.appendChild(titleLine);

        const subRow = document.createElement('div');
        subRow.className = 'agenda-event-subline';

        const subAlways = document.createElement('span');
        subAlways.className = 'agenda-event-cat-label';
        const subParts = [item.categoryLabel];
        if (item.isPaused) subParts.push('En pause');
        else if (item.isLive) subParts.push('En cours');
        if (item.formattedPauseDuration) subParts.push(`⏸ ${item.formattedPauseDuration}`);
        if (item.isAsync) subParts.push('Parallèle');
        subAlways.textContent = subParts.filter(Boolean).join(' · ');

        const metaEl = document.createElement('span');
        metaEl.className = 'agenda-event-meta';
        metaEl.textContent = timeRangeText;

        subRow.append(subAlways, metaEl);
        body.appendChild(subRow);

        if (heightPx >= 68 && item.notes) {
          const noteEl = document.createElement('div');
          noteEl.className = 'agenda-event-note';
          noteEl.textContent = truncateText(item.notes, 70);
          body.appendChild(noteEl);
        }
      }

      block.appendChild(body);

      const tipParts = [
        `${item.activity} (${item.categoryLabel})`,
        `${item.start}–${item.end} · ${item.formattedDuration}`,
      ];
      if (item.isPaused) tipParts.push('En pause');
      else if (item.isLive) tipParts.push('En cours');
      if (item.formattedPauseDuration) tipParts.push(`Pause : ${item.formattedPauseDuration}`);
      if (item.isAsync) tipParts.push('En parallèle');
      if (item.notes) tipParts.push(item.notes);
      const tipText = tipParts.join(' · ');
      block.title = tipText;
      block.setAttribute('aria-label', tipText);

      block.addEventListener('mouseenter', (event) => {
        const hoverParts = [
          `${item.activity} (${item.categoryLabel})`,
          `${item.start}–${item.end} · ${item.formattedDuration}`,
        ];
        if (item.isPaused) hoverParts.push('En pause');
        if (item.formattedPauseDuration) hoverParts.push(`⏸ Pause : ${item.formattedPauseDuration}`);
        if (item.notes) hoverParts.push(truncateText(item.notes, 80));
        tooltip.show(hoverParts.join(' · '), event);
      });
      block.addEventListener('mouseleave', () => tooltip.hide());

      block.onclick = (e) => {
        const isTouch = typeof window !== 'undefined'
          && typeof window.matchMedia === 'function'
          && window.matchMedia('(pointer: coarse)').matches;
        if (isTouch && !block.classList.contains('is-expanded')) {
          e.preventDefault();
          wrap.querySelectorAll('.agenda-event-block.is-expanded').forEach(b => b.classList.remove('is-expanded'));
          block.classList.add('is-expanded');
          return;
        }
        if (!item.isLive && !item.isPaused && !item.isUncommitted && typeof options.onSelectEntry === 'function') {
          options.onSelectEntry(item.id);
        }
      };

      trackCol.appendChild(block);
    }

    colContainer.appendChild(trackCol);
    grid.appendChild(colContainer);
  }

  board.appendChild(grid);
  viewport.appendChild(board);
  wrap.appendChild(viewport);

  // Category legend with cumulative durations (excluding automatic app observations from totals)
  const uniqueCategories = new Map();
  for (const c of cols) {
    for (const it of (c.items || [])) {
      if (it.isAppObservation) continue;
      const catKey = it.categoryId || it.categoryLabel || 'uncat';
      if (!uniqueCategories.has(catKey)) {
        uniqueCategories.set(catKey, {
          id: catKey,
          label: it.categoryLabel || 'Sans catégorie',
          color: it.categoryColor || '#3F7068',
          minutes: 0,
        });
      }
      uniqueCategories.get(catKey).minutes += Math.max(0, Number(it.mins) || 0);
    }
  }
  if (uniqueCategories.size > 0) {
    const legendBar = document.createElement('div');
    legendBar.className = 'agenda-legend-bar';
    for (const cat of [...uniqueCategories.values()].sort((a, b) => b.minutes - a.minutes)) {
      const itemEl = document.createElement('div');
      itemEl.className = 'agenda-legend-item';
      const dot = document.createElement('span');
      dot.className = 'agenda-legend-dot';
      dot.style.backgroundColor = cat.color;
      const label = document.createElement('span');
      label.className = 'agenda-legend-label';
      label.textContent = `${cat.label} · ${formatDuration(cat.minutes)}`;
      itemEl.append(dot, label);
      legendBar.appendChild(itemEl);
    }
    wrap.appendChild(legendBar);
  }

  container.appendChild(wrap);

  // Auto-scroll smoothly to earliest active hour (or 07:00) so midnight empty space doesn't dominate
  const targetStartMin = Number.isFinite(earliestActiveMin)
    ? earliestActiveMin
    : (Number.isFinite(liveNowMinutes) ? Math.max(0, liveNowMinutes - 120) : 7 * 60);
  const focusHour = Math.max(startHour, Math.min(endHour - 4, Math.floor(targetStartMin / 60) - 0.5));
  const targetScrollTop = Math.max(0, Math.round((focusHour - startHour) * hourHeight));
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      viewport.scrollTop = targetScrollTop;
    });
  } else {
    viewport.scrollTop = targetScrollTop;
  }
}

function formatGanttDayHeader(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return String(ymd || '');
  const [y, m, d] = ymd.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dateObj.getTime())) return ymd;
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }).format(dateObj);
  } catch {
    return ymd.slice(5).replace('-', '/');
  }
}

function renderGantt(container, dataset, tooltip, options = {}) {
  const {
    selectedDate = today(),
    refDate = today(),
    availableDates = [],
    columns = [],
    liveNowMinutes = null,
    nowMinutes = null,
    totalMinutes = 0,
    periodTotalMinutes = totalMinutes,
    formattedTotal = formatDuration(totalMinutes),
    formattedPeriodTotal = formatDuration(periodTotalMinutes),
    sessionCount = 0,
    periodSessionCount = sessionCount,
    liveCount = 0,
    pausedCount = 0,
    items = [],
  } = dataset || {};

  const showDateNav = options.showDateNav !== false;
  const allCols = Array.isArray(columns) && columns.length > 0
    ? columns
    : [{ date: selectedDate, label: formatAgendaDateLabel(selectedDate), shortLabel: selectedDate.slice(5).replace('-', '/'), items }];

  let viewScope = allCols.length > 1 ? 'period' : 'day';

  const wrap = document.createElement('div');
  wrap.className = `gantt-chart${options.compact ? ' is-compact' : ''}`;
  wrap.dataset.ganttChart = 'true';
  wrap.dataset.ganttDate = selectedDate;

  const draw = () => {
    wrap.replaceChildren();
    const isMultiDay = viewScope === 'period' && allCols.length > 1;
    const displayedCols = isMultiDay
      ? allCols
      : [allCols.find(c => c.date === selectedDate) || { date: selectedDate, label: formatAgendaDateLabel(selectedDate), shortLabel: selectedDate.slice(5).replace('-', '/'), items }];

    const headerBar = document.createElement('div');
    headerBar.className = 'agenda-header-bar gantt-header-bar';

    if (showDateNav) {
      const navGroup = document.createElement('div');
      navGroup.className = 'agenda-date-nav';

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'btn small secondary agenda-nav-btn';
      prevBtn.dataset.behaviorTarget = 'gantt-prev-day';
      prevBtn.setAttribute('aria-label', 'Jour précédent');
      prevBtn.textContent = '‹';
      prevBtn.onclick = () => options.onDateChange?.(addDays(selectedDate, -1));

      const dateInput = document.createElement('input');
      dateInput.type = 'date';
      dateInput.className = 'agenda-date-input';
      dateInput.value = selectedDate;
      dateInput.dataset.behaviorTarget = 'gantt-date-input';
      dateInput.setAttribute('aria-label', 'Choisir la date du diagramme de Gantt');
      dateInput.onchange = () => {
        if (dateInput.value) options.onDateChange?.(dateInput.value);
      };

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'btn small secondary agenda-nav-btn';
      nextBtn.dataset.behaviorTarget = 'gantt-next-day';
      nextBtn.setAttribute('aria-label', 'Jour suivant');
      nextBtn.textContent = '›';
      nextBtn.onclick = () => options.onDateChange?.(addDays(selectedDate, 1));

      const dateReadable = document.createElement('span');
      dateReadable.className = 'agenda-date-readable';
      if (isMultiDay) {
        const firstD = displayedCols[0]?.date;
        const lastD = displayedCols[displayedCols.length - 1]?.date;
        dateReadable.textContent = firstD === lastD
          ? formatAgendaDateLabel(firstD)
          : `${formatGanttDayHeader(firstD)} → ${formatGanttDayHeader(lastD)}`;
      } else {
        dateReadable.textContent = selectedDate === refDate
          ? `Aujourd’hui · ${formatAgendaDateLabel(selectedDate)}`
          : formatAgendaDateLabel(selectedDate);
      }

      navGroup.append(prevBtn, dateInput, nextBtn, dateReadable);

      if (selectedDate !== refDate) {
        const todayBtn = document.createElement('button');
        todayBtn.type = 'button';
        todayBtn.className = 'btn small secondary agenda-today-btn';
        todayBtn.dataset.behaviorTarget = 'gantt-today-btn';
        todayBtn.textContent = 'Aujourd’hui';
        todayBtn.onclick = () => options.onDateChange?.(refDate);
        navGroup.appendChild(todayBtn);
      }

      headerBar.appendChild(navGroup);
    }

    const totalItemsInScope = displayedCols.reduce((sum, c) => sum + (c.items?.length || 0), 0);
    const displayDuration = isMultiDay ? formattedPeriodTotal : formattedTotal;
    const displayCount = isMultiDay ? periodSessionCount : sessionCount;

    const toolsGroup = document.createElement('div');
    toolsGroup.className = 'agenda-tools-group';

    const summaryParts = [
      displayDuration,
      `${displayCount} session${displayCount > 1 ? 's' : ''}`,
    ];
    if (liveCount > 0) {
      summaryParts.push(`${liveCount} en cours`);
    }
    if (pausedCount > 0) {
      summaryParts.push(`${pausedCount} en pause`);
    }
    const summaryEl = document.createElement('span');
    summaryEl.className = 'agenda-day-summary';
    summaryEl.dataset.ganttSummary = 'true';
    summaryEl.textContent = summaryParts.join(' · ');
    toolsGroup.appendChild(summaryEl);

    if (allCols.length > 1) {
      const scopeBtn = document.createElement('button');
      scopeBtn.type = 'button';
      scopeBtn.className = `btn small secondary agenda-range-toggle${isMultiDay ? ' active' : ''}`;
      scopeBtn.dataset.behaviorTarget = 'gantt-toggle-scope';
      scopeBtn.setAttribute('aria-pressed', String(isMultiDay));
      scopeBtn.textContent = isMultiDay ? 'Jour sélectionné (24h)' : `Toute la période (${allCols.length} j)`;
      scopeBtn.onclick = () => {
        viewScope = isMultiDay ? 'day' : 'period';
        draw();
      };
      toolsGroup.appendChild(scopeBtn);
    }

    headerBar.appendChild(toolsGroup);
    wrap.appendChild(headerBar);

    if (totalItemsInScope === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'custom-chart-empty agenda-empty-state';
      const msg = document.createElement('p');
      msg.className = 'agenda-empty-msg';
      msg.textContent = isMultiDay
        ? 'Aucun enregistrement sur cette période pour le diagramme de Gantt.'
        : `Aucun enregistrement pour le ${formatAgendaDateLabel(selectedDate)}.`;
      emptyBox.appendChild(msg);

      if (showDateNav && availableDates.length > 0) {
        const latest = availableDates[availableDates.length - 1];
        if (latest?.date && latest.date !== selectedDate) {
          const jumpBtn = document.createElement('button');
          jumpBtn.type = 'button';
          jumpBtn.className = 'btn small secondary agenda-jump-btn';
          jumpBtn.dataset.behaviorTarget = 'gantt-jump-latest';
          jumpBtn.textContent = `Voir le ${formatAgendaDateLabel(latest.date)} (${latest.formattedMinutes})`;
          jumpBtn.onclick = () => options.onDateChange?.(latest.date);
          emptyBox.appendChild(jumpBtn);
        }
      }

      wrap.appendChild(emptyBox);
      return;
    }

    // Group sessions into activity rows preserving chronological first-appearance order
    const rowsMap = new Map();
    displayedCols.forEach((col, dayIdx) => {
      for (const item of (col.items || [])) {
        const key = `${item.activity}__${item.categoryId || 'uncat'}`;
        if (!rowsMap.has(key)) {
          rowsMap.set(key, {
            key,
            activity: item.activity,
            categoryId: item.categoryId,
            categoryLabel: item.categoryLabel,
            categoryColor: item.categoryColor || '#3F7068',
            totalMins: 0,
            totalPausedMs: 0,
            sessionCount: 0,
            hasPausedItem: false,
            firstTimelineMin: dayIdx * 1440 + item.startMinutes,
            byDay: new Map(),
          });
        }
        const row = rowsMap.get(key);
        row.totalMins += Math.max(0, Number(item.mins) || 0);
        row.totalPausedMs += Math.max(0, Number(item.pausedMs) || 0);
        if (item.isPaused) row.hasPausedItem = true;
        row.sessionCount += 1;
        row.firstTimelineMin = Math.min(row.firstTimelineMin, dayIdx * 1440 + item.startMinutes);
        if (!row.byDay.has(dayIdx)) row.byDay.set(dayIdx, []);
        row.byDay.get(dayIdx).push(item);
      }
    });

    const activityRows = [...rowsMap.values()]
      .sort((a, b) => a.firstTimelineMin - b.firstTimelineMin || b.totalMins - a.totalMins);

    const totalSpanMinutes = displayedCols.length * 1440;
    const minTrackWidth = isMultiDay
      ? Math.max(620, displayedCols.length * 160)
      : 760;

    const viewport = document.createElement('div');
    viewport.className = 'gantt-scroll-viewport';

    const board = document.createElement('div');
    board.className = 'gantt-board';
    board.style.setProperty('--gantt-track-min-width', `${minTrackWidth}px`);

    // Header row
    const axisHeader = document.createElement('div');
    axisHeader.className = 'gantt-axis-header';

    const cornerCell = document.createElement('div');
    cornerCell.className = 'gantt-corner-cell';
    cornerCell.textContent = 'Activité';
    axisHeader.appendChild(cornerCell);

    const timeHeaderTrack = document.createElement('div');
    timeHeaderTrack.className = 'gantt-time-header-track';

    if (isMultiDay) {
      timeHeaderTrack.style.gridTemplateColumns = `repeat(${displayedCols.length}, minmax(0, 1fr))`;
      for (const col of displayedCols) {
        const dayCell = document.createElement('div');
        dayCell.className = `gantt-day-header-cell${col.date === selectedDate ? ' is-selected' : ''}`;

        const dayBtn = document.createElement('button');
        dayBtn.type = 'button';
        dayBtn.className = 'gantt-day-header-btn';
        dayBtn.textContent = formatGanttDayHeader(col.date);
        dayBtn.title = `${col.label} — Cliquez pour sélectionner ce jour`;
        dayBtn.onclick = () => {
          if (options.onDateChange) {
            options.onDateChange(col.date);
          } else {
            viewScope = 'day';
            draw();
          }
        };

        const subTicks = document.createElement('div');
        subTicks.className = 'gantt-day-subticks';
        subTicks.setAttribute('aria-hidden', 'true');
        for (const hLabel of ['00h', '06h', '12h', '18h']) {
          const tick = document.createElement('span');
          tick.textContent = hLabel;
          subTicks.appendChild(tick);
        }

        dayCell.append(dayBtn, subTicks);
        timeHeaderTrack.appendChild(dayCell);
      }
    } else {
      timeHeaderTrack.style.gridTemplateColumns = 'repeat(24, minmax(0, 1fr))';
      for (let h = 0; h < 24; h += 1) {
        const hourCell = document.createElement('div');
        hourCell.className = 'gantt-hour-header-cell';
        hourCell.dataset.ganttHour = String(h);
        hourCell.textContent = `${String(h).padStart(2, '0')}h`;
        timeHeaderTrack.appendChild(hourCell);
      }
    }

    axisHeader.appendChild(timeHeaderTrack);
    board.appendChild(axisHeader);

    // Rows
    const laneHeight = 26;
    const rowPaddingY = 6;
    const effectiveNowMin = Number.isFinite(liveNowMinutes) ? liveNowMinutes : nowMinutes;
    const nowDayIdx = displayedCols.findIndex(c => c.date === refDate);

    for (const row of activityRows) {
      let maxSubLanes = 1;
      const laidOutByDay = new Map();
      for (const [dayIdx, dayItems] of row.byDay.entries()) {
        const laidOut = assignAgendaOverlapLanes(dayItems);
        laidOutByDay.set(dayIdx, laidOut);
        for (const it of laidOut) {
          maxSubLanes = Math.max(maxSubLanes, it.laneCount || 1);
        }
      }

      const rowHeight = Math.max(38, maxSubLanes * laneHeight + rowPaddingY * 2);

      const rowEl = document.createElement('div');
      rowEl.className = 'gantt-row';
      rowEl.dataset.ganttRow = row.activity;
      rowEl.style.minHeight = `${rowHeight}px`;

      const labelCell = document.createElement('div');
      labelCell.className = 'gantt-row-label';

      const swatch = document.createElement('span');
      swatch.className = 'gantt-row-swatch';
      swatch.style.backgroundColor = row.categoryColor;
      swatch.setAttribute('aria-hidden', 'true');

      const labelTextWrap = document.createElement('div');
      labelTextWrap.className = 'gantt-row-text';

      const nameEl = document.createElement('span');
      nameEl.className = 'gantt-row-name';
      nameEl.textContent = row.activity;
      nameEl.title = `${row.activity} (${row.categoryLabel})`;

      const subEl = document.createElement('span');
      subEl.className = 'gantt-row-meta';
      const rowMetaParts = [formatDuration(row.totalMins), String(row.sessionCount)];
      if (row.totalPausedMs > 0) {
        const pSecs = Math.max(1, Math.floor(row.totalPausedMs / 1000));
        rowMetaParts.push(`⏸ ${formatDuration(Math.floor(row.totalPausedMs / 60000), { durationSecs: pSecs })}`);
      } else if (row.hasPausedItem) {
        rowMetaParts.push('En pause');
      }
      subEl.textContent = rowMetaParts.join(' · ');

      labelTextWrap.append(nameEl, subEl);
      labelCell.append(swatch, labelTextWrap);

      const trackCell = document.createElement('div');
      trackCell.className = 'gantt-row-track';
      trackCell.style.height = `${rowHeight}px`;

      // Grid lines
      const gridLinesLayer = document.createElement('div');
      gridLinesLayer.className = 'gantt-gridlines-layer';
      gridLinesLayer.setAttribute('aria-hidden', 'true');
      if (isMultiDay) {
        gridLinesLayer.style.gridTemplateColumns = `repeat(${displayedCols.length}, minmax(0, 1fr))`;
        for (let i = 0; i < displayedCols.length; i += 1) {
          const lineCell = document.createElement('div');
          lineCell.className = `gantt-gridline-day${displayedCols[i].date === selectedDate ? ' is-selected' : ''}`;
          gridLinesLayer.appendChild(lineCell);
        }
      } else {
        gridLinesLayer.style.gridTemplateColumns = 'repeat(24, minmax(0, 1fr))';
        for (let h = 0; h < 24; h += 1) {
          const lineCell = document.createElement('div');
          lineCell.className = `gantt-gridline-hour${h % 6 === 0 ? ' is-major' : ''}`;
          gridLinesLayer.appendChild(lineCell);
        }
      }
      trackCell.appendChild(gridLinesLayer);

      // Now line
      if (nowDayIdx >= 0 && Number.isFinite(effectiveNowMin)) {
        const nowLeftPct = ((nowDayIdx * 1440 + effectiveNowMin) / totalSpanMinutes) * 100;
        const nowLine = document.createElement('div');
        nowLine.className = 'gantt-now-line';
        nowLine.dataset.ganttNowLine = 'true';
        nowLine.style.left = `${nowLeftPct}%`;
        trackCell.appendChild(nowLine);
      }

      // Gantt bars
      for (const [dayIdx, laidOutItems] of laidOutByDay.entries()) {
        for (const item of laidOutItems) {
          const clampedStart = Math.max(0, Math.min(1439, item.startMinutes));
          const clampedEnd = Math.min(1440, Math.max(clampedStart + 1, item.endMinutes));
          const absStart = dayIdx * 1440 + clampedStart;
          const durationMin = clampedEnd - clampedStart;

          const leftPct = (absStart / totalSpanMinutes) * 100;
          const widthPct = (durationMin / totalSpanMinutes) * 100;

          const isNonSelectable = Boolean(item.isLive || item.isPaused || item.isUncommitted || !options.onSelectEntry);
          const bar = document.createElement(isNonSelectable ? 'div' : 'button');
          if (bar.tagName === 'BUTTON') {
            bar.type = 'button';
          }
          bar.className = `gantt-bar${item.isLive ? ' is-live' : ''}${item.isPaused ? ' is-paused' : ''}${item.pausedMs > 0 ? ' has-pauses' : ''}${item.isAsync ? ' is-async' : ''}`;
          bar.dataset.ganttBarId = item.id;
          bar.dataset.ganttActivity = item.activity;
          if (item.isPaused) bar.dataset.ganttPaused = 'true';
          bar.style.left = `${leftPct}%`;
          bar.style.width = `max(${widthPct}%, 8px)`;
          bar.style.top = `${rowPaddingY + (item.laneIndex || 0) * laneHeight}px`;
          bar.style.height = `${laneHeight - 4}px`;
          bar.style.backgroundColor = hexToRgba(item.categoryColor, item.isLive ? 0.28 : (item.isPaused ? 0.14 : 0.2));
          bar.style.borderColor = item.categoryColor || '#3F7068';

          if (Array.isArray(item.pauseSegments) && item.pauseSegments.length > 0) {
            for (const pSeg of item.pauseSegments) {
              const pStart = Math.max(clampedStart, pSeg.startMinutes);
              const pEnd = Math.min(clampedEnd, pSeg.endMinutes);
              if (pEnd <= pStart) continue;
              const gapEl = document.createElement('span');
              gapEl.className = `gantt-bar-pause-gap${pSeg.isOngoing ? ' is-ongoing' : ''}`;
              gapEl.dataset.ganttPauseSegment = 'true';
              gapEl.style.left = `${Math.max(0, Math.min(100, ((pStart - clampedStart) / durationMin) * 100))}%`;
              gapEl.style.width = `${Math.max(4, Math.min(100, ((pEnd - pStart) / durationMin) * 100))}%`;
              bar.appendChild(gapEl);
            }
          }

          const barLabel = document.createElement('span');
          barLabel.className = 'gantt-bar-label';
          barLabel.textContent = item.isPaused
            ? `⏸ ${item.formattedDuration}${item.formattedPauseDuration ? ` (+${item.formattedPauseDuration})` : ''}`
            : (item.formattedPauseDuration ? `${item.formattedDuration} · ⏸ ${item.formattedPauseDuration}` : item.formattedDuration);

          const barHoverTime = document.createElement('span');
          barHoverTime.className = 'gantt-bar-hover-time';
          barHoverTime.textContent = `${item.start}–${item.end}`;

          bar.append(barLabel, barHoverTime);

          const tipParts = [
            item.activity,
            formatGanttDayHeader(displayedCols[dayIdx].date),
            `${item.start}–${item.end}`,
            item.formattedDuration,
          ];
          if (item.isPaused) tipParts.push('En pause');
          else if (item.isLive) tipParts.push('En cours');
          if (item.formattedPauseDuration) tipParts.push(`Pause : ${item.formattedPauseDuration}`);
          if (item.isAsync) tipParts.push('Parallèle');
          if (item.notes) tipParts.push(item.notes);
          const tipText = tipParts.join(' · ');
          bar.title = tipText;
          bar.setAttribute('aria-label', tipText);

          bar.addEventListener('mouseenter', (event) => {
            tooltip.show(tipText, event);
          });
          bar.addEventListener('mouseleave', () => tooltip.hide());

          bar.onclick = (e) => {
            const isTouch = typeof window !== 'undefined'
              && typeof window.matchMedia === 'function'
              && window.matchMedia('(pointer: coarse)').matches;
            if (isTouch && !bar.classList.contains('is-expanded')) {
              e.preventDefault();
              wrap.querySelectorAll('.gantt-bar.is-expanded').forEach(b => b.classList.remove('is-expanded'));
              bar.classList.add('is-expanded');
              return;
            }
            if (!item.isLive && !item.isPaused && !item.isUncommitted && typeof options.onSelectEntry === 'function') {
              options.onSelectEntry(item.id);
            }
          };

          trackCell.appendChild(bar);
        }
      }

      rowEl.append(labelCell, trackCell);
      board.appendChild(rowEl);
    }

    viewport.appendChild(board);
    wrap.appendChild(viewport);

    // Category legend bar
    const uniqueCategories = new Map();
    for (const c of displayedCols) {
      for (const it of (c.items || [])) {
        if (it.categoryId && it.categoryLabel) {
          uniqueCategories.set(it.categoryId, { id: it.categoryId, label: it.categoryLabel, color: it.categoryColor });
        }
      }
    }
    if (uniqueCategories.size > 0) {
      const legendBar = document.createElement('div');
      legendBar.className = 'agenda-legend-bar';
      for (const cat of uniqueCategories.values()) {
        const itemEl = document.createElement('div');
        itemEl.className = 'agenda-legend-item';
        const dot = document.createElement('span');
        dot.className = 'agenda-legend-dot';
        dot.style.backgroundColor = cat.color || '#3F7068';
        const label = document.createElement('span');
        label.className = 'agenda-legend-label';
        label.textContent = cat.label;
        itemEl.append(dot, label);
        legendBar.appendChild(itemEl);
      }
      wrap.appendChild(legendBar);
    }
  };

  draw();
  container.appendChild(wrap);
}

function renderEvolutionSummaryBar(container, dataset) {
  const summary = dataset?.evolutionSummary;
  if (!summary || !summary.sessionCount) return;

  const bar = document.createElement('div');
  bar.className = 'custom-chart-evolution-bar';
  bar.dataset.evolutionSummary = 'true';

  const makeItem = (metricKey, labelText, valueText, subText = '', toneClass = '') => {
    const item = document.createElement('div');
    item.className = `custom-chart-evolution-item${toneClass ? ` ${toneClass}` : ''}`;
    item.dataset.evolutionMetric = metricKey;

    const lbl = document.createElement('span');
    lbl.className = 'custom-chart-evolution-label';
    lbl.textContent = labelText;

    const val = document.createElement('strong');
    val.className = `custom-chart-evolution-value${toneClass ? ` ${toneClass}` : ''}`;
    val.textContent = valueText;

    item.append(lbl, val);
    if (subText) {
      const sub = document.createElement('span');
      sub.className = 'custom-chart-evolution-sub';
      sub.textContent = subText;
      item.appendChild(sub);
    }
    return item;
  };

  const avgSub = summary.sessionCount >= 2 && summary.formattedMin && summary.formattedMax
    ? `${summary.averageLabel} · ${summary.formattedMin}–${summary.formattedMax}`
    : summary.averageLabel;
  bar.appendChild(makeItem('average', 'Moyenne', summary.formattedAverage, avgSub));

  const evoTone = summary.trendDirection === 'up'
    ? 'is-up'
    : (summary.trendDirection === 'down'
        ? 'is-down'
        : (summary.trendDirection === 'flat' ? 'is-flat' : 'is-none'));
  const evoSub = summary.sessionCount >= 2 && summary.firstTime && summary.lastTime
    ? `${summary.firstTime.shortDate || summary.firstTime.date} → ${summary.lastTime.shortDate || summary.lastTime.date}`
    : 'Min. 2 mesures';
  bar.appendChild(makeItem('evolution', 'Évolution', summary.formattedEvolution, evoSub, evoTone));

  const lastVal = summary.lastTime ? summary.lastTime.formatted : '—';
  const lastSub = summary.lastTime
    ? [summary.lastTime.shortDate || summary.lastTime.date, summary.lastTime.start, summary.lastTime.activity]
        .filter(Boolean)
        .join(' · ')
    : '';
  bar.appendChild(makeItem('last', 'Dernier temps', lastVal, lastSub));

  const totalSub = `${summary.sessionCount} session${summary.sessionCount > 1 ? 's' : ''}`;
  bar.appendChild(makeItem('total', 'Total période', summary.formattedTotal, totalSub));

  container.appendChild(bar);
}

/**
 * Renders any customizable dashboard chart widget into `container`.
 */
export function renderCustomChart(container, dataset, chartType = 'bar', options = {}) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add('custom-chart-host');

  if (chartType === 'agenda') {
    const tooltip = createTooltip(container);
    renderAgenda(container, dataset || {}, tooltip, options);
    return;
  }

  if (chartType === 'gantt') {
    const tooltip = createTooltip(container);
    renderGantt(container, dataset || {}, tooltip, options);
    return;
  }

  if (!dataset || dataset.empty) {
    renderEmpty(container);
    return;
  }

  if (dataset.evolutionSummary) {
    renderEvolutionSummaryBar(container, dataset);
  }

  const tooltip = createTooltip(container);

  switch (chartType) {
    case 'stackedBar':
      renderStackedBars(container, dataset, tooltip);
      break;
    case 'horizontalBar':
      renderHorizontalBars(container, dataset);
      break;
    case 'line':
    case 'area':
      renderLineOrArea(container, dataset, chartType, tooltip);
      break;
    case 'donut':
      renderDonut(container, dataset, tooltip);
      break;
    case 'radar':
      renderRadar(container, dataset, tooltip);
      break;
    case 'heatmap':
      renderHeatmap(container, dataset, tooltip);
      break;
    case 'treemap':
      renderTreemap(container, dataset, tooltip);
      break;
    case 'table':
      renderDataTable(container, dataset);
      break;
    case 'bar':
    default:
      renderVerticalBars(container, dataset, tooltip);
      break;
  }
}
