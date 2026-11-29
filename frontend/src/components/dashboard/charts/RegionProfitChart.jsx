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

export default function RegionProfitChart({ data = [], selectedRegion, onRegionClick, loading = false }) {
  const sorted = useMemo(() => [...data].sort((a, b) => a.profit - b.profit), [data]);

  const plotData = useMemo(() => {
    if (!sorted || sorted.length === 0) return [];
    const labels = sorted.map(d => d.region);
    const profits = sorted.map(d => d.profit);
    const colors = sorted.map(d => {
      if (d.region === selectedRegion) return '#f59e0b'; // gold highlight
      return d.profit >= 0 ? '#10b981' : '#f43f5e';
    });

    return [{
      type: 'bar',
      orientation: 'h',
      x: profits,
      y: labels,
      marker: { color: colors },
      hovertemplate: '<b>%{y}</b><br>Profit: %{customdata}<extra></extra>',
      customdata: profits.map(p => formatINR(p)),
    }];
  }, [sorted, selectedRegion]);

  const layout = useMemo(() => ({
    xaxis: {
      color: '#94a3b8',
      gridcolor: 'rgba(30,41,59,0.4)',
      tickfont: { size: 10, color: '#94a3b8' },
      tickformat: '.2s',
      tickprefix: '₹',
      showgrid: true,
      zeroline: true,
      zerolinecolor: 'rgba(100,116,139,0.3)',
    },
    yaxis: {
      color: '#94a3b8',
      tickfont: { size: 10, color: '#e2e8f0' },
      showgrid: false,
      automargin: true,
    },
    margin: { l: 10, r: 20, t: 15, b: 40 },
    bargap: 0.3,
  }), []);

  const handleClick = (event) => {
    if (!onRegionClick || !event?.points?.[0]) return;
    const clicked = event.points[0].y;
    onRegionClick(clicked === selectedRegion ? null : clicked);
  };

  if ((!data || data.length === 0) && !loading) {
    return (
      <div className="flex items-center justify-center h-full text-navy-500 text-sm">
        No regional data available
      </div>
    );
  }

  return <PlotlyChart data={plotData} layout={layout} onClick={handleClick} loading={loading} />;
}
