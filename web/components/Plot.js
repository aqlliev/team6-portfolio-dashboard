'use client';
// A tiny wrapper around Plotly.js (the same chart library the notebook and Dash app use).
// Plotly needs the browser's `window`, so we load it only after the component is on screen (useEffect),
// never during Next.js server rendering.
import { useEffect, useRef } from 'react';
import { GREY, INK, INK_SOFT, RULE } from '@/lib/theme';
import { loadPlotly } from '@/lib/plotly';

// Plotly cannot read CSS variables, so we ask the page which font family next/font created.
function cssFont(name, fallback) {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function baseLayout() {
  const mono = cssFont('--font-mono', 'monospace');
  const sans = cssFont('--font-sans', 'sans-serif');
  return {
    font: { family: sans, size: 12, color: INK_SOFT },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    xaxis: { gridcolor: RULE, zeroline: false, showline: true, linecolor: INK, tickfont: { family: mono, size: 11 } },
    yaxis: { gridcolor: RULE, zeroline: false, showline: false, tickfont: { family: mono, size: 11 } },
    margin: { l: 56, r: 16, t: 28, b: 40 },
    legend: { orientation: 'h', yanchor: 'bottom', y: 1.02, x: 0, font: { size: 11 } },
    hoverlabel: { bgcolor: INK, bordercolor: INK, font: { family: mono, color: '#F3F0E8', size: 12 } },
    colorway: [INK, GREY],
  };
}

function merge(base, layout) {
  return {
    ...base,
    ...layout,
    xaxis: { ...base.xaxis, ...(layout.xaxis || {}) },
    yaxis: { ...base.yaxis, ...(layout.yaxis || {}) },
  };
}

export default function Plot({ data, layout = {}, height = 380, label }) {
  const ref = useRef(null);

  useEffect(() => {
    let cancelled = false;
    loadPlotly().then((Plotly) => {
      if (cancelled || !ref.current) return;
      // Plotly.react redraws efficiently when data changes.
      Plotly.react(ref.current, data, merge(baseLayout(), layout), { displayModeBar: false, responsive: true });
    });
    return () => { cancelled = true; };
  }, [data, layout]);

  // Free Plotly's memory when the chart is removed from the page.
  useEffect(() => {
    const el = ref.current;
    return () => { loadPlotly().then((Plotly) => Plotly.purge(el)); };
  }, []);

  // role="img" + aria-label gives screen-reader users a one-line description of the chart.
  // The fixed height reserves the space while the library loads, so the page does not jump.
  return <div ref={ref} role="img" aria-label={label} className="plot-box" style={{ width: '100%', height }} />;
}

export { INK };
