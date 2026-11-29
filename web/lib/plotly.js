// Loads the chart library once and shares it with every chart.
//
// We use Plotly's "cartesian" build (1.4 MB) instead of the full one (4.7 MB): it contains every chart
// type we draw (lines, bars, heatmap). The page calls loadPlotly() as soon as it opens, so the
// download runs at the same time as the data request instead of after it.
let promise = null;

export function loadPlotly() {
  if (!promise) {
    promise = import('plotly.js-cartesian-dist-min').then((mod) => mod.default || mod);
  }
  return promise;
}
