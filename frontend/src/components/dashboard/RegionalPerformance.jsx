import React, { useMemo } from 'react';
import {
  AlertCircle,
  Building2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import GlassCard from '../common/GlassCard';
import FilterBar from './FilterBar';
import KPICard from './KPICard';
import PlotlyChart from '../charts/PlotlyChart';
import usePhase4Analytics from '../../hooks/usePhase4Analytics';

function formatINR(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const absVal = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const str = Math.round(absVal).toString();
  if (str.length <= 3) return `${sign}₹${str}`;
  const last3 = str.slice(-3);
  const rest = str.slice(0, -3);
  return `${sign}₹${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`;
}

function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <GlassCard className={`min-w-0 p-4 sm:p-5 ${className}`}>
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {subtitle && <p className="mt-1 text-xs leading-relaxed text-navy-500">{subtitle}</p>}
      </div>
      {children}
    </GlassCard>
  );
}

function EmptyChart({ children = 'No data available for the selected filters.' }) {
  return (
    <div className="flex h-full items-center justify-center px-4 text-center text-sm text-navy-500">
      {children}
    </div>
  );
}

function CapabilityMessages({ messages = [] }) {
  if (!messages.length) return null;
  return (
    <GlassCard className="border-gold-400/20 bg-gold-400/5 p-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gold-300">Data capabilities</h3>
      <ul className="space-y-1 text-xs leading-relaxed text-navy-300">
        {messages.map(message => <li key={message}>{message}</li>)}
      </ul>
    </GlassCard>
  );
}

function CityRankingList({ title, cities, emptyMessage }) {
  return (
    <ChartCard title={title} subtitle="Ranked by aggregate city profit; values are informational and do not filter the dashboard.">
      {cities.length ? (
        <div className="max-h-80 overflow-auto">
          <table className="w-full min-w-[380px] text-left text-xs">
            <thead className="sticky top-0 bg-navy-900 text-[10px] uppercase tracking-wide text-navy-500">
              <tr>
                <th className="px-2 py-2">City</th>
                <th className="px-2 py-2 text-right">Sales</th>
                <th className="px-2 py-2 text-right">Profit</th>
                <th className="px-2 py-2 text-right">Margin</th>
                <th className="px-2 py-2 text-right">Orders</th>
              </tr>
            </thead>
            <tbody>
              {cities.map(city => (
                <tr key={city.city} className="border-t border-navy-800/80">
                  <td className="px-2 py-2.5 font-medium text-navy-200">{city.city}</td>
                  <td className="px-2 py-2.5 text-right text-navy-300">{formatINR(city.sales)}</td>
                  <td className={`px-2 py-2.5 text-right ${city.profit < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>{formatINR(city.profit)}</td>
                  <td className="px-2 py-2.5 text-right text-navy-400">{city.profit_margin}%</td>
                  <td className="px-2 py-2.5 text-right text-navy-400">{city.orders ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="flex h-40 items-center justify-center text-center text-sm text-navy-500">{emptyMessage}</div>}
    </ChartCard>
  );
}

export default function RegionalPerformance({
  activeSession,
  datasetProfile,
  filters,
  onFilterChange,
  onReset,
}) {
  const { data, loading, error, refresh } = usePhase4Analytics(
    '/api/analytics/regional-performance',
    activeSession,
    filters,
  );

  const regionData = data?.region_performance || [];
  const citySalesData = data?.city_sales_ranking || [];
  const cityProfitData = data?.city_profitability_ranking || [];
  const matrixData = data?.region_category_performance || [];
  const filterMetadata = data?.filter_metadata;
  const capabilityMessages = data?.capability_messages || [];
  const isLoading = loading || !data;
  const noFilteredRows = filterMetadata?.filtered_rows === 0;

  const regionSales = regionData.reduce((sum, point) => sum + point.sales, 0);
  const regionProfit = regionData.reduce((sum, point) => sum + point.profit, 0);
  const regionMargin = regionSales ? (regionProfit / regionSales) * 100 : null;
  const topCities = cityProfitData.slice(0, 5);
  const underperformingCities = [...cityProfitData].slice(-5).reverse();

  const regionTraces = useMemo(() => {
    const sorted = [...regionData].sort((a, b) => a.sales - b.sales);
    return [
      {
        type: 'bar',
        name: 'Sales',
        x: sorted.map(point => point.region),
        y: sorted.map(point => point.sales),
        text: sorted.map(point => `${point.revenue_contribution_pct}%`),
        textposition: 'outside',
        textfont: { color: '#fbbf24', size: 9 },
        cliponaxis: false,
        marker: { color: '#14b8a6' },
        customdata: sorted.map(point => [
          formatINR(point.profit),
          `${point.profit_margin}%`,
          point.orders ?? 'Unavailable',
          `${point.revenue_contribution_pct}%`,
        ]),
        hovertemplate: '<b>%{x}</b><br>Sales: %{y:,.2f}<br>Profit: %{customdata[0]}<br>Weighted margin: %{customdata[1]}<br>Distinct orders: %{customdata[2]}<br>Revenue contribution: %{customdata[3]}<extra></extra>',
      },
      {
        type: 'scatter',
        name: 'Weighted margin',
        mode: 'lines+markers',
        x: sorted.map(point => point.region),
        y: sorted.map(point => point.profit_margin),
        yaxis: 'y2',
        line: { color: '#f59e0b', width: 2 },
        marker: { color: '#f59e0b', size: 7 },
        customdata: sorted.map(point => [
          formatINR(point.sales),
          formatINR(point.profit),
          point.orders ?? 'Unavailable',
        ]),
        hovertemplate: '<b>%{x}</b><br>Weighted margin: %{y:.2f}%<br>Sales: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Distinct orders: %{customdata[2]}<extra></extra>',
      },
    ];
  }, [regionData]);

  const cityTrace = useMemo(() => [{
    type: 'scatter',
    mode: 'markers',
    x: citySalesData.map(city => city.sales),
    y: citySalesData.map(city => city.profit),
    text: citySalesData.map(city => city.city),
    marker: {
      size: 11,
      color: citySalesData.map(city => city.profit_margin),
      colorscale: [[0, '#f43f5e'], [0.5, '#f59e0b'], [1, '#10b981']],
      showscale: true,
      colorbar: { title: 'Margin %', tickfont: { color: '#94a3b8', size: 9 } },
      line: { color: '#0f172a', width: 1 },
    },
    customdata: citySalesData.map(city => [
      formatINR(city.sales),
      formatINR(city.profit),
      `${city.profit_margin}%`,
      city.orders ?? 'Unavailable',
    ]),
    hovertemplate: '<b>%{text}</b><br>Sales: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Weighted margin: %{customdata[2]}<br>Distinct orders: %{customdata[3]}<extra></extra>',
  }], [citySalesData]);

  const matrix = useMemo(() => {
    const regions = [...new Set(matrixData.map(point => point.region))].sort();
    const categories = [...new Set(matrixData.map(point => point.category))].sort();
    const pointByCell = new Map(matrixData.map(point => [`${point.region}\u0000${point.category}`, point]));
    const z = regions.map(region => categories.map(category => (
      pointByCell.get(`${region}\u0000${category}`)?.sales ?? null
    )));
    const customdata = regions.map(region => categories.map(category => {
      const point = pointByCell.get(`${region}\u0000${category}`);
      return point ? [
        formatINR(point.profit),
        `${point.profit_margin}%`,
        point.orders ?? 'Unavailable',
      ] : [null, null, null];
    }));
    return { regions, categories, z, customdata };
  }, [matrixData]);

  const matrixTrace = useMemo(() => ([{
    type: 'heatmap',
    x: matrix.categories,
    y: matrix.regions,
    z: matrix.z,
    customdata: matrix.customdata,
    colorscale: [[0, '#0f172a'], [0.45, '#0f766e'], [1, '#10b981']],
    hovertemplate: '<b>%{y} · %{x}</b><br>Sales: %{z:,.2f}<br>Profit: %{customdata[0]}<br>Weighted margin: %{customdata[1]}<br>Distinct orders: %{customdata[2]}<extra></extra>',
    colorbar: { title: 'Sales (₹)', tickfont: { color: '#94a3b8', size: 9 } },
  }]), [matrix]);

  const toggleSingleFilter = (key, value, selected = []) => {
    onFilterChange(key, selected.includes(value) ? [] : [value]);
  };

  const handleMatrixClick = (event) => {
    const point = event?.points?.[0];
    if (!point || point.z === null || point.z === undefined) return;
    const region = point.y;
    const category = point.x;
    const selectedRegion = filters.regions || [];
    const selectedCategory = filters.categories || [];
    const clearCellFilters = selectedRegion.length === 1
      && selectedRegion[0] === region
      && selectedCategory.length === 1
      && selectedCategory[0] === category;
    onFilterChange('regions', clearCellFilters ? [] : [region]);
    onFilterChange('categories', clearCellFilters ? [] : [category]);
  };

  if (error) {
    return (
      <div className="flex min-h-72 items-center justify-center py-12">
        <GlassCard className="max-w-lg border-rose-500/30 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-9 w-9 text-rose-400" />
          <h2 className="mb-2 font-semibold text-white">Regional Performance unavailable</h2>
          <p className="mb-5 text-sm text-navy-400">{error}</p>
          <button onClick={refresh} className="inline-flex items-center gap-2 rounded-lg border border-teal-500/30 bg-teal-500/10 px-4 py-2 text-sm text-teal-300">
            <RefreshCw className="h-4 w-4" /> Retry
          </button>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-400">Regional Performance</p>
          <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">Region & City Intelligence</h1>
          {datasetProfile?.filename && <p className="mt-1 break-all text-xs text-navy-500">{datasetProfile.filename}</p>}
        </div>
        <button onClick={refresh} disabled={loading} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs text-navy-300 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 text-teal-400 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <FilterBar
        filters={filters}
        filterMetadata={filterMetadata}
        availablePaymentMethods={filterMetadata?.available_payment_methods || []}
        availableProducts={filterMetadata?.available_products || []}
        onUpdateFilter={onFilterChange}
        onReset={onReset}
        loading={loading}
      />

      <CapabilityMessages messages={capabilityMessages} />

      {noFilteredRows && (
        <GlassCard className="p-5 text-center">
          <p className="text-sm text-navy-300">No transaction rows match the selected filters.</p>
          <p className="mt-1 text-xs text-navy-500">Adjust or reset the filters to view regional performance.</p>
        </GlassCard>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
        <KPICard title="Region-attributed sales" value={isLoading || !regionData.length ? null : regionSales} subtitle="Sum across observed regions" icon={Building2} color="teal" format="currency" loading={isLoading} />
        <KPICard title="Region-attributed profit" value={isLoading || !regionData.length ? null : regionProfit} subtitle="Sum across observed regions" icon={TrendingUp} color="emerald" format="currency" loading={isLoading} />
        <KPICard title="Weighted regional margin" value={isLoading || !regionSales ? null : regionMargin} subtitle="Σ regional profit ÷ Σ regional sales" icon={TrendingDown} color="gold" format="percent" loading={isLoading} />
        <KPICard title="Observed cities" value={isLoading ? null : citySalesData.length || null} subtitle="Rankings are informational only" icon={Building2} color="teal" format="number" loading={isLoading} />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="Regional Sales, Profit & Weighted Margin" subtitle="Select a region to cross-filter all modules">
          <div className="h-72 min-w-0">
            {isLoading || regionData.length ? (
              <PlotlyChart
                data={regionTraces}
                layout={{
                  xaxis: { automargin: true, tickfont: { size: 10 } },
                  yaxis: { title: 'Sales (₹)', tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                  yaxis2: { title: 'Weighted margin (%)', overlaying: 'y', side: 'right', showgrid: false },
                  legend: { orientation: 'h', y: -0.25, font: { size: 9 } },
                  margin: { l: 68, r: 58, t: 10, b: 62 },
                }}
                loading={isLoading}
                onClick={event => {
                  const region = event?.points?.[0]?.x;
                  if (region) toggleSingleFilter('regions', region, filters.regions || []);
                }}
              />
            ) : <EmptyChart>No regional performance is available.</EmptyChart>}
          </div>
        </ChartCard>

        <ChartCard title="City Sales & Profitability" subtitle="City-level comparison only; city points do not change global filters and no map is inferred.">
          <div className="h-72 min-w-0">
            {isLoading || cityTrace[0].x.length ? (
              <PlotlyChart
                data={cityTrace}
                layout={{
                  xaxis: { title: 'Sales (₹)', tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                  yaxis: { title: 'Profit (₹)', tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                  margin: { l: 70, r: 65, t: 10, b: 55 },
                }}
                loading={isLoading}
              />
            ) : <EmptyChart>No city-level data is available.</EmptyChart>}
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Region × Category Performance" subtitle="Cell color represents sales; hover for profit, weighted margin and distinct orders. Click a cell to filter by both dimensions.">
        <div className="h-80 min-w-0">
          {isLoading || matrix.categories.length && matrix.regions.length ? (
            <PlotlyChart
              data={matrixTrace}
              layout={{
                xaxis: { automargin: true, tickfont: { size: 10 } },
                yaxis: { automargin: true, tickfont: { size: 10 } },
                margin: { l: 95, r: 70, t: 10, b: 75 },
              }}
              loading={isLoading}
              onClick={handleMatrixClick}
            />
          ) : <EmptyChart>No region/category combinations are available.</EmptyChart>}
        </div>
      </ChartCard>

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
        <CityRankingList
          title="Top-Performing Cities"
          cities={topCities}
          emptyMessage="No city profitability ranking is available."
        />
        <CityRankingList
          title="Underperforming Cities"
          cities={underperformingCities}
          emptyMessage="No city profitability ranking is available."
        />
      </div>
    </div>
  );
}
