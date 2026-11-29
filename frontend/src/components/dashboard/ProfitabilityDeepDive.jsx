import React, { useMemo } from 'react';
import {
  AlertCircle,
  IndianRupee,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Percent,
  ShoppingCart,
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
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}₹${grouped},${last3}`;
}

function ProfitBarChart({
  data = [],
  nameKey,
  valueKey,
  valuePrefix = '₹',
  onClick,
  selectedKey,
  marginMode = false,
  loading = false,
}) {
  const plotData = useMemo(() => {
    if (!data.length) return [];
    const sorted = [...data].sort((a, b) => a[valueKey] - b[valueKey]);
    return [{
      type: 'bar',
      orientation: 'h',
      x: sorted.map(point => point[valueKey]),
      y: sorted.map(point => point[nameKey]),
      marker: {
        color: sorted.map(point => {
          if (point[nameKey] === selectedKey) return '#f59e0b';
          if (marginMode) return point[valueKey] >= 0 ? '#10b981' : '#f43f5e';
          return point[valueKey] >= 0 ? '#14b8a6' : '#f43f5e';
        }),
      },
      customdata: sorted.map(point => [
        formatINR(point.sales),
        formatINR(point.profit),
        `${point.profit_margin ?? point[valueKey] ?? 0}%`,
        point.orders,
      ]),
      hovertemplate: '<b>%{y}</b><br>Value: %{x}<br>Sales: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Margin: %{customdata[2]}<br>Orders: %{customdata[3]}<extra></extra>',
    }];
  }, [data, nameKey, valueKey, selectedKey, marginMode]);

  if (!data.length && !loading) {
    return <div className="h-full flex items-center justify-center text-navy-500 text-sm">No profitability data available</div>;
  }

  return (
    <PlotlyChart
      data={plotData}
      layout={{
        xaxis: {
          tickprefix: valuePrefix,
          tickformat: marginMode ? '.1f' : '.3s',
          zeroline: true,
          zerolinecolor: 'rgba(148,163,184,0.35)',
          gridcolor: 'rgba(30,41,59,0.35)',
        },
        yaxis: { automargin: true, tickfont: { size: 10 } },
        margin: { l: 110, r: 20, t: 10, b: 45 },
      }}
      loading={loading}
      onClick={(event) => {
        if (onClick && event?.points?.[0]) onClick(event.points[0].y);
      }}
    />
  );
}

function NegativeProfitTransactionsChart({ data, onClick, loading = false }) {
  const plotData = useMemo(() => {
    const sorted = [...data].sort((a, b) => (
      b.negative_profit_transaction_rows - a.negative_profit_transaction_rows
      || a.product.localeCompare(b.product)
    ));

    return [{
      type: 'bar',
      orientation: 'h',
      x: sorted.map(point => point.negative_profit_transaction_rows),
      y: sorted.map(point => point.product),
      marker: { color: '#f43f5e' },
      customdata: sorted.map(point => [
        formatINR(point.profit),
        formatINR(point.sales),
        `${point.profit_margin}%`,
        point.orders,
      ]),
      hovertemplate: '<b>%{y}</b><br>Negative-profit transaction rows: %{x}<br>Aggregate profit: %{customdata[0]}<br>Total sales: %{customdata[1]}<br>Weighted profit margin: %{customdata[2]}<br>Distinct orders (context): %{customdata[3]}<extra></extra>',
    }];
  }, [data]);

  return (
    <PlotlyChart
      data={plotData}
      layout={{
        xaxis: {
          title: 'Negative-profit transaction rows',
          tickformat: 'd',
          rangemode: 'tozero',
          gridcolor: 'rgba(30,41,59,0.35)',
        },
        yaxis: { autorange: 'reversed', automargin: true, tickfont: { size: 10 } },
        margin: { l: 110, r: 20, t: 10, b: 55 },
      }}
      loading={loading}
      onClick={(event) => {
        if (onClick && event?.points?.[0]) onClick(event.points[0].y);
      }}
    />
  );
}

export default function ProfitabilityDeepDive({
  activeSession,
  datasetProfile,
  filters,
  onFilterChange,
  onReset,
}) {
  const { data, loading, error, refresh } = usePhase4Analytics(
    '/api/analytics/profitability',
    activeSession,
    filters,
  );

  const isLoading = loading || !data;
  const kpis = data?.kpis;
  const categoryMarginData = data?.profit_margin_by_category || [];
  const productProfitData = data?.profit_by_product || [];
  const mostProfitable = data?.most_profitable_products || [];
  const lossProducts = data?.loss_making_products || [];
  const negativeProfitTransactionProducts = useMemo(
    () => productProfitData.filter(point => point.negative_profit_transaction_rows > 0),
    [productProfitData],
  );
  const discountData = data?.discount_profitability || [];
  const regionalData = data?.regional_profitability || [];
  const lossOrders = data?.loss_making_orders || [];

  const categoryMarginPlot = useMemo(() => categoryMarginData.map(point => ({
    ...point,
    profit_margin: point.profit_margin,
  })), [categoryMarginData]);
  const productProfitPlot = useMemo(() => productProfitData.map(point => ({
    ...point,
  })), [productProfitData]);

  const discountPlot = useMemo(() => {
    if (!discountData.length) return [];
    return [{
      type: 'bar',
      x: discountData.map(point => point.discount_bucket),
      y: discountData.map(point => point.profit_margin),
      marker: {
        color: discountData.map(point => point.profit_margin >= 0 ? '#10b981' : '#f43f5e'),
      },
      customdata: discountData.map(point => [
        formatINR(point.sales),
        formatINR(point.profit),
        point.orders,
        `${point.average_discount}%`,
      ]),
      hovertemplate: '<b>%{x}</b><br>Weighted margin: %{y:.2f}%<br>Sales: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Orders: %{customdata[2]}<br>Average discount: %{customdata[3]}<extra></extra>',
    }];
  }, [discountData]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <GlassCard className="p-8 max-w-md text-center border-rose-500/30">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
          <h3 className="text-white font-semibold mb-2">Profitability Analytics Unavailable</h3>
          <p className="text-navy-400 text-sm mb-5">{error}</p>
          <button onClick={refresh} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-300 text-sm">
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest">Profitability Deep Dive</p>
          <h2 className="text-xl font-bold text-white mt-1">Margin and Profitability Analysis</h2>
          {datasetProfile?.filename && (
            <p className="text-xs text-navy-500 mt-1">{datasetProfile.filename}</p>
          )}
        </div>
        <button onClick={refresh} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-700 text-navy-300 text-xs disabled:opacity-50">
          <RefreshCw className={`w-3 h-3 text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <FilterBar
        filters={filters}
        filterMetadata={data?.filter_metadata}
        availablePaymentMethods={data?.filter_metadata?.available_payment_methods || []}
        availableProducts={data?.filter_metadata?.available_products || []}
        onUpdateFilter={onFilterChange}
        onReset={onReset}
        loading={isLoading}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <KPICard title="Net Profit" value={kpis?.total_profit} subtitle="Sum of profit" icon={TrendingUp} color="emerald" format="currency" loading={isLoading} />
        <KPICard title="Profit Margin" value={kpis?.overall_profit_margin} subtitle="Σ Profit ÷ Σ Sales" icon={Percent} color="gold" format="percent" loading={isLoading} />
        <KPICard title="Loss Orders" value={kpis?.loss_making_order_count} subtitle="Aggregated by Order_ID" icon={TrendingDown} color="rose" format="number" loading={isLoading} />
        <KPICard title="Profitable Orders" value={kpis?.profitable_order_count} subtitle="Aggregated by Order_ID" icon={ShoppingCart} color="teal" format="number" loading={isLoading} />
        <KPICard title="Loss Rows" value={kpis?.loss_making_row_count} subtitle="Transaction-row count" icon={TrendingDown} color="rose" format="number" loading={isLoading} />
        <KPICard title="Sales" value={kpis?.total_sales} subtitle="Filtered revenue" icon={IndianRupee} color="teal" format="currency" loading={isLoading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Profit Margin by Category</h3>
          <p className="text-xs text-navy-500 mb-3">Weighted category margin</p>
          <div className="h-80">
            <ProfitBarChart data={categoryMarginPlot} nameKey="category" valueKey="profit_margin" valuePrefix="" marginMode onClick={category => onFilterChange('categories', filters.categories.includes(category) ? [] : [category])} selectedKey={null} loading={isLoading} />
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Profit by Product</h3>
          <p className="text-xs text-navy-500 mb-3">Click a product to filter it across modules</p>
          <div className="h-80">
            <ProfitBarChart data={productProfitPlot} nameKey="product" valueKey="profit" onClick={product => onFilterChange('products', filters.products?.includes(product) ? [] : [product])} selectedKey={filters.products?.[0]} loading={isLoading} />
          </div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Most Profitable Products</h3>
          <p className="text-xs text-navy-500 mb-3">Ranked by aggregate profit</p>
          {isLoading ? (
            <div className="h-64 animate-pulse bg-navy-800/40 rounded-lg" />
          ) : mostProfitable.length ? (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {mostProfitable.map((point, index) => (
                <button key={point.product} onClick={() => onFilterChange('products', filters.products?.includes(point.product) ? [] : [point.product])} className="w-full flex items-center justify-between p-3 rounded-lg bg-navy-900 border border-navy-800 hover:border-emerald-500/30 transition-colors text-left">
                  <div className="flex items-center gap-3"><span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 text-xs flex items-center justify-center font-bold">{index + 1}</span><div><p className="text-sm text-white">{point.product}</p><p className="text-xs text-navy-500">{point.orders} orders · {point.quantity} units</p></div></div>
                  <div className="text-right"><p className="text-sm text-emerald-400">{formatINR(point.profit)}</p><p className="text-xs text-navy-500">{point.profit_margin}% margin</p></div>
                </button>
              ))}
            </div>
          ) : <div className="h-64 flex items-center justify-center text-navy-500 text-sm">No profitable products available</div>}
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Loss-Making Products</h3>
          <p className="text-xs text-navy-500 mb-3">Aggregate profit below zero</p>
          {isLoading ? (
            <div className="h-64 animate-pulse bg-navy-800/40 rounded-lg" />
          ) : lossProducts.length ? (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {lossProducts.map(point => (
                <button key={point.product} onClick={() => onFilterChange('products', filters.products?.includes(point.product) ? [] : [point.product])} className="w-full flex items-center justify-between p-3 rounded-lg bg-navy-900 border border-navy-800 hover:border-rose-500/30 transition-colors text-left">
                  <div><p className="text-sm text-white">{point.product}</p><p className="text-xs text-navy-500">{point.orders} orders · {point.quantity} units</p></div>
                  <div className="text-right"><p className="text-sm text-rose-400">{formatINR(point.profit)}</p><p className="text-xs text-navy-500">{point.profit_margin}% margin</p></div>
                </button>
              ))}
            </div>
          ) : <div className="h-64 flex items-center justify-center text-center text-navy-400 text-sm px-6">No products have negative overall profit in the selected period. However, individual transactions may still record losses.</div>}
        </GlassCard>
      </div>

      <GlassCard className="p-5">
        <h3 className="text-sm font-semibold text-white mb-1">Negative-Profit Transactions by Product</h3>
        <p className="text-xs text-navy-500 mb-3">Transaction-row count where Profit &lt; 0; this is not a count of loss-making products or distinct orders.</p>
        <div className="h-96">
          {isLoading || negativeProfitTransactionProducts.length ? (
            <NegativeProfitTransactionsChart
              data={negativeProfitTransactionProducts}
              loading={isLoading}
              onClick={product => onFilterChange('products', filters.products?.includes(product) ? [] : [product])}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-center text-navy-500 text-sm">
              No negative-profit transaction rows in the selected filters.
            </div>
          )}
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Loss-Making Orders</h3>
          <p className="text-xs text-navy-500 mb-3">Aggregated by Order_ID, highest losses first</p>
          {isLoading ? (
            <div className="h-64 animate-pulse bg-navy-800/40 rounded-lg" />
          ) : lossOrders.length ? (
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-xs">
                <thead className="text-navy-500 uppercase tracking-wider"><tr><th className="text-left pb-2">Order</th><th className="text-right pb-2">Sales</th><th className="text-right pb-2">Profit</th><th className="text-right pb-2">Margin</th></tr></thead>
                <tbody>{lossOrders.map(order => (
                  <tr key={order.order_id} className="border-t border-navy-800"><td className="py-2 text-navy-300 font-mono">{order.order_id}</td><td className="py-2 text-right text-navy-300">{formatINR(order.sales)}</td><td className="py-2 text-right text-rose-400">{formatINR(order.profit)}</td><td className="py-2 text-right text-navy-400">{order.profit_margin}%</td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="h-64 flex items-center justify-center text-navy-500 text-sm">No loss-making orders in the active filter</div>}
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Discount versus Profitability</h3>
          <p className="text-xs text-navy-500 mb-3">Observed weighted margin by discount bucket</p>
          <div className="h-64">
            {isLoading || discountPlot.length ? (
              <PlotlyChart data={discountPlot} loading={isLoading} layout={{ yaxis: { title: 'Profit margin %', zeroline: true, zerolinecolor: 'rgba(148,163,184,0.35)', gridcolor: 'rgba(30,41,59,0.35)' }, xaxis: { tickangle: -25, automargin: true }, margin: { l: 65, r: 20, t: 15, b: 75 } }} />
            ) : <div className="h-full flex items-center justify-center text-navy-500 text-sm">No discount data available</div>}
          </div>
          {data?.discount_association_note && (
            <p className="mt-3 text-[11px] leading-relaxed text-navy-500 border-t border-navy-800 pt-3">{data.discount_association_note}</p>
          )}
        </GlassCard>
      </div>

      <GlassCard className="p-5">
        <h3 className="text-sm font-semibold text-white mb-1">Regional Profitability</h3>
        <p className="text-xs text-navy-500 mb-3">Profit and weighted margin by region</p>
        <div className="h-80">
          <ProfitBarChart data={regionalData} nameKey="region" valueKey="profit" onClick={region => onFilterChange('regions', filters.regions.includes(region) ? [] : [region])} selectedKey={filters.regions[0]} loading={isLoading} />
        </div>
      </GlassCard>
    </div>
  );
}
