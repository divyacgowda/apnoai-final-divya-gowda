import React, { useEffect, useMemo, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { useTheme } from '../../theme/ThemeProvider';

const Plot = createPlotlyComponent(Plotly);

function rgbChannels(hex) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map(channel => channel + channel).join('') : value;
  return [0, 2, 4].map(index => Number.parseInt(full.slice(index, index + 2), 16));
}

function themeColor(color, theme) {
  if (typeof color !== 'string') return color;

  // Normalize existing chart palettes at the Plotly boundary without changing data calculations.
  const palette = theme.chart.series;
  const hexColors = {
    '#14b8a6': theme.chart.sales,
    '#10b981': theme.chart.profit,
    '#059669': theme.tokens.positiveStrong,
    '#f59e0b': theme.chart.selection,
    '#fbbf24': theme.tokens.warningSoft,
    '#f43f5e': theme.chart.negative,
    '#fb7185': theme.tokens.negativeSoft,
    '#38bdf8': palette[3],
    '#a78bfa': palette[4],
    '#f472b6': palette[5],
    '#1e3a5f': theme.chart.seriesAccent,
    '#0a0f1e': theme.chart.outline,
    '#0f172a': theme.chart.heatmapSequential[0][1],
    '#0f766e': theme.chart.heatmapSequential[1][1],
    '#1e293b': theme.tokens.divider,
    '#334155': theme.tokens.border,
    '#64748b': theme.tokens.textSubtle,
    '#94a3b8': theme.chart.axis,
    '#cbd5e1': theme.tokens.textTertiary,
    '#e2e8f0': theme.chart.axisLabel,
    '#f8fafc': theme.tokens.textBright,
    '#ffffff': theme.tokens.textPrimary,
  };
  const normalized = color.toLowerCase();
  if (hexColors[normalized]) return hexColors[normalized];

  const rgba = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (!rgba) return color;

  const source = `${rgba[1]},${rgba[2]},${rgba[3]}`;
  const channelMap = {
    '20,184,166': theme.chart.sales,
    '16,185,129': theme.chart.profit,
    '30,41,59': theme.tokens.divider,
    '51,65,85': theme.tokens.border,
    '100,116,139': theme.tokens.textSubtle,
    '148,163,184': theme.chart.axis,
    '226,232,240': theme.chart.axisLabel,
    '255,255,255': theme.tokens.textPrimary,
  };
  const replacement = channelMap[source];
  if (!replacement) return color;
  if (!rgba[4]) return replacement;

  const [red, green, blue] = rgbChannels(replacement);
  return `rgba(${red}, ${green}, ${blue}, ${rgba[4]})`;
}

function themePlotlyColors(value, theme) {
  if (Array.isArray(value)) return value.map(item => themePlotlyColors(item, theme));
  if (!value || typeof value !== 'object') return themeColor(value, theme);
  if (ArrayBuffer.isView(value) || value instanceof Date) return value;

  const transformed = Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, themePlotlyColors(item, theme)]),
  );

  // Keep outside donut labels legible on light cards while letting Plotly auto-contrast inside slices.
  if (
    theme.id === 'light'
    && transformed.type === 'pie'
    && transformed.textfont
    && !transformed.outsidetextfont
    && !transformed.insidetextfont
  ) {
    const { color: _unusedColor, ...sharedFont } = transformed.textfont;
    transformed.outsidetextfont = { ...sharedFont, color: theme.chart.axisLabel };
    transformed.textfont = sharedFont;
  }

  return transformed;
}

export default function PlotlyChart({ data = [], layout, config, onClick, className = '', loading = false }) {
  const { theme } = useTheme();
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  const layoutKey = JSON.stringify(layout || {});
  const configKey = JSON.stringify(config || {});
  const memoizedLayout = useMemo(() => layout || {}, [layoutKey]);
  const memoizedConfig = useMemo(() => config || {}, [configKey]);
  const themedData = useMemo(() => themePlotlyColors(data, theme), [data, theme]);
  const themedLayout = useMemo(() => themePlotlyColors(memoizedLayout, theme), [memoizedLayout, theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mediaQuery) return undefined;

    const updatePreference = (event) => setPrefersReducedMotion(event.matches);
    setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener?.('change', updatePreference);
    return () => mediaQuery.removeEventListener?.('change', updatePreference);
  }, []);

  const defaultLayout = useMemo(() => ({
    autosize: true,
    paper_bgcolor: theme.chart.background,
    plot_bgcolor: theme.chart.background,
    font: {
      family: 'Inter, system-ui, -apple-system, sans-serif',
      color: theme.chart.axis,
      size: 11,
    },
    margin: { l: 45, r: 25, t: 30, b: 40 },
    hoverlabel: {
      bgcolor: theme.chart.tooltipBackground,
      bordercolor: theme.chart.tooltipBorder,
      font: {
        family: 'Inter, monospace',
        color: theme.chart.tooltipText,
        size: 11,
      },
    },
    ...themedLayout,
    transition: prefersReducedMotion
      ? { duration: 0 }
      : themedLayout.transition || { duration: 320, easing: 'cubic-in-out' },
  }), [theme, themedLayout, prefersReducedMotion]);

  const defaultConfig = useMemo(() => ({
    responsive: true,
    displayModeBar: false,
    displaylogo: false,
    ...memoizedConfig,
  }), [memoizedConfig]);

  return (
    <div className={`w-full h-full relative ${className}`} aria-busy={loading || undefined}>
      {loading && (
        <div
          className="analytics-chart-skeleton absolute inset-0 z-10 rounded-lg"
          role="status"
          aria-label="Loading chart data"
        />
      )}
      {!(loading && data.length === 0) && (
        <Plot
          data={themedData}
          layout={defaultLayout}
          config={defaultConfig}
          onClick={onClick}
          style={{ width: '100%', height: '100%', visibility: loading ? 'hidden' : 'visible' }}
          useResizeHandler={true}
        />
      )}
    </div>
  );
}
