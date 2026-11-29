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

export default function MonthlySalesChart({ data = [], loading = false }) {
  const plotData = useMemo(() => {
    if (!data || data.length === 0) return [];
    const labels = data.map(d => d.month_label);
    const sales = data.map(d => d.sales);
    const profit = data.map(d => d.profit);
    const orders = data.map(d => d.orders);

    return [
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Sales',
        x: labels,
        y: sales,
        fill: 'tozeroy',
        fillcolor: 'rgba(20, 184, 166, 0.12)',
        line: { color: '#14b8a6', width: 2.5, shape: 'spline' },
        marker: { color: '#14b8a6', size: 6 },
        hovertemplate: '<b>%{x}</b><br>Sales: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Orders: %{customdata[2]}<extra></extra>',
        customdata: data.map(d => [formatINR(d.sales), formatINR(d.profit), d.orders]),
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Profit',
        x: labels,
        y: profit,
        line: { color: '#10b981', width: 2, dash: 'dot', shape: 'spline' },
        marker: { color: '#10b981', size: 5 },
        hovertemplate: '<b>%{x}</b><br>Profit: %{customdata}<extra></extra>',
        customdata: profit.map(p => formatINR(p)),
      },
    ];
  }, [data]);

  const layout = useMemo(() => ({
    xaxis: {
      color: '#94a3b8',
      gridcolor: 'rgba(30,41,59,0.6)',
      tickfont: { size: 10, color: '#94a3b8' },
      showgrid: false,
    },
    yaxis: {
      color: '#94a3b8',
      gridcolor: 'rgba(30,41,59,0.4)',
      tickfont: { size: 10, color: '#94a3b8' },
      tickformat: '.3s',
      tickprefix: '₹',
      showgrid: true,
    },
    legend: {
      orientation: 'h',
      x: 0,
      y: 1.12,
      font: { color: '#94a3b8', size: 11 },
      bgcolor: 'transparent',
    },
    margin: { l: 55, r: 20, t: 20, b: 40 },
  }), []);

  if ((!data || data.length === 0) && !loading) {
    return (
      <div className="flex items-center justify-center h-full text-navy-500 text-sm">
        No monthly trend data available
      </div>
    );
  }

  return <PlotlyChart data={plotData} layout={layout} loading={loading} />;
}
