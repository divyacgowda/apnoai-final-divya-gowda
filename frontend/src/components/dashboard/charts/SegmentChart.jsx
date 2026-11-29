import React, { useMemo } from 'react';
import PlotlyChart from '../../charts/PlotlyChart';

function formatINR(value) {
  if (!value && value !== 0) return '₹0';
  const absVal = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const str = Math.round(absVal).toString();
  if (str.length <= 3) return `${sign}₹${str}`;
  const last3 = str.slice(-3);
  const rest = str.slice(0, -3);
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}₹${grouped},${last3}`;
}

// Distinct enterprise color palette for segments
const SEGMENT_COLORS = ['#14b8a6', '#10b981', '#f59e0b', '#1e3a5f'];

export default function SegmentChart({ data = [], selectedSegment, onSegmentClick, loading = false }) {
  const plotData = useMemo(() => {
    if (!data || data.length === 0) return [];
    const labels = data.map(d => d.segment);
    const values = data.map(d => d.sales);

    return [{
      type: 'pie',
      hole: 0.60,
      labels,
      values,
      marker: {
        colors: SEGMENT_COLORS.slice(0, labels.length),
        line: { color: '#0a0f1e', width: 2 },
      },
      textinfo: 'label+percent',
      textfont: { color: '#e2e8f0', size: 11 },
      hovertemplate: '<b>%{label}</b><br>Sales: %{customdata}<br>Share: %{percent}<extra></extra>',
      customdata: values.map(v => formatINR(v)),
      pull: data.map(d => d.segment === selectedSegment ? 0.06 : 0),
    }];
  }, [data, selectedSegment]);

  const totalSales = useMemo(() => data.reduce((sum, d) => sum + (d.sales || 0), 0), [data]);

  const layout = useMemo(() => ({
    showlegend: true,
    legend: {
      orientation: 'h',
      x: 0.5,
      xanchor: 'center',
      y: -0.15,
      font: { color: '#94a3b8', size: 11 },
      bgcolor: 'transparent',
    },
    annotations: [
      {
        text: `<b>${formatINR(totalSales)}</b>`,
        x: 0.5,
        y: 0.5,
        font: { size: 13, color: '#e2e8f0', family: 'Inter, sans-serif' },
        showarrow: false,
        xanchor: 'center',
        yanchor: 'middle',
      },
      {
        text: 'Total Sales',
        x: 0.5,
        y: 0.42,
        font: { size: 10, color: '#64748b', family: 'Inter, sans-serif' },
        showarrow: false,
        xanchor: 'center',
        yanchor: 'middle',
      },
    ],
    margin: { l: 10, r: 10, t: 10, b: 40 },
  }), [totalSales]);

  const handleClick = (event) => {
    if (!onSegmentClick || !event?.points?.[0]) return;
    const clicked = event.points[0].label;
    onSegmentClick(clicked === selectedSegment ? null : clicked);
  };

  if ((!data || data.length === 0) && !loading) {
    return (
      <div className="flex items-center justify-center h-full text-navy-500 text-sm">
        No segment data available
      </div>
    );
  }

  return <PlotlyChart data={plotData} layout={layout} onClick={handleClick} loading={loading} />;
}
