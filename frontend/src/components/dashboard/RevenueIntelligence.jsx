import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  IndianRupee,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Package,
  Percent,
  X,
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

function TrendChart({ data = [], weekly = false, loading = false }) {
  const traceData = useMemo(() => {
    if (!data.length) return [];
    return [
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Sales',
        x: data.map(point => weekly ? point.period_label : point.period_label),
        y: data.map(point => point.sales),
        fill: 'tozeroy',
        fillcolor: 'rgba(20, 184, 166, 0.12)',
        line: { color: '#14b8a6', width: 2.5, shape: 'spline' },
        marker: { color: '#14b8a6', size: 6 },
        customdata: data.map(point => [formatINR(point.sales), formatINR(point.profit), point.orders, `${point.profit_margin}%`]),
        hovertemplate: '<b>%{x}</b><br>Sales: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Orders: %{customdata[2]}<br>Margin: %{customdata[3]}<extra></extra>',
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Profit',
        x: data.map(point => point.period_label),
        y: data.map(point => point.profit),
        line: { color: '#10b981', width: 2, dash: 'dot', shape: 'spline' },
        marker: { color: '#10b981', size: 5 },
        customdata: data.map(point => formatINR(point.profit)),
        hovertemplate: '<b>%{x}</b><br>Profit: %{customdata}<extra></extra>',
      },
    ];
  }, [data, weekly]);

  if (!data.length && !loading) {
    return <div className="h-full flex items-center justify-center text-navy-500 text-sm">No trend data available</div>;
  }

  return (
    <PlotlyChart
      data={traceData}
      layout={{
        yaxis: { tickformat: '.3s', tickprefix: '₹', gridcolor: 'rgba(30,41,59,0.4)' },
        xaxis: { tickfont: { size: 9 }, tickangle: weekly ? -35 : 0, automargin: true },
        legend: { orientation: 'h', x: 0, y: 1.12, font: { size: 10 } },
        margin: { l: 55, r: 20, t: 24, b: weekly ? 75 : 45 },
      }}
      loading={loading}
    />
  );
}

function HorizontalBarChart({ data, nameKey, valueKey, color, onClick, selectedKey, loading = false }) {
  const traceData = useMemo(() => {
    if (!data.length) return [];
    const sorted = [...data].sort((a, b) => a[valueKey] - b[valueKey]);
    return [{
      type: 'bar',
      orientation: 'h',
      x: sorted.map(point => point[valueKey]),
      y: sorted.map(point => point[nameKey]),
      marker: {
        color: sorted.map(point => point[nameKey] === selectedKey ? '#f59e0b' : color),
      },
      customdata: sorted.map(point => [
        formatINR(point.sales),
        formatINR(point.profit),
        `${point.profit_margin ?? 0}%`,
      ]),
      hovertemplate: '<b>%{y}</b><br>Value: %{customdata[0]}<br>Profit: %{customdata[1]}<br>Margin: %{customdata[2]}<extra></extra>',
    }];
  }, [data, nameKey, valueKey, color, selectedKey]);

  if (!data.length && !loading) {
    return <div className="h-full flex items-center justify-center text-navy-500 text-sm">No data available</div>;
  }

  return (
    <PlotlyChart
      data={traceData}
      layout={{
        xaxis: { tickformat: '.3s', tickprefix: '₹', gridcolor: 'rgba(30,41,59,0.35)' },
        yaxis: { automargin: true, tickfont: { size: 10 } },
        margin: { l: 110, r: 20, t: 10, b: 40 },
      }}
      loading={loading}
      onClick={(event) => {
        if (onClick && event?.points?.[0]) onClick(event.points[0].y);
      }}
    />
  );
}

export default function RevenueIntelligence({
  activeSession,
  datasetProfile,
  filters,
  onFilterChange,
  onReset,
}) {
  const { data, loading, error, refresh } = usePhase4Analytics(
    '/api/analytics/revenue',
    activeSession,
    filters,
  );
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productDetail, setProductDetail] = useState(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);

  useEffect(() => {
    if (!selectedProduct || !activeSession?.session_id) {
      setProductDetail(null);
      return;
    }

    let cancelled = false;
    setDrilldownLoading(true);
    const body = {
      product: selectedProduct,
      start_date: filters.start_date || null,
      end_date: filters.end_date || null,
      regions: filters.regions.length ? filters.regions : null,
      categories: filters.categories.length ? filters.categories : null,
      customer_segments: filters.customer_segments.length ? filters.customer_segments : null,
      payment_methods: filters.payment_methods?.length ? filters.payment_methods : null,
      products: filters.products,
    };

    fetch('/api/analytics/product-drilldown', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-ID': activeSession.session_id,
      },
      body: JSON.stringify(body),
    })
      .then(async res => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || 'Unable to load product detail');
        }
        return res.json();
      })
      .then(detail => {
        if (!cancelled) setProductDetail(detail);
      })
      .catch(detailError => {
        if (!cancelled) setProductDetail({ error: detailError.message });
      })
      .finally(() => {
        if (!cancelled) setDrilldownLoading(false);
      });

    return () => { cancelled = true; };
  }, [selectedProduct, activeSession?.session_id, filters]);

  const kpis = data?.kpis;
  const isLoading = loading || !data;
  const paymentOptions = data?.payment_performance?.map(point => point.payment_method) || [];

  const quantityTrace = useMemo(() => {
    const points = data?.quantity_revenue || [];
    if (!points.length) return [];
    return [{
      type: 'scatter',
      mode: 'markers',
      x: points.map(point => point.quantity),
      y: points.map(point => point.sales),
      text: points.map(point => point.product),
      marker: {
        size: points.map(point => Math.min(28, Math.max(10, point.orders * 2))),
        color: points.map(point => point.profit_margin),
        colorscale: [[0, '#f43f5e'], [0.5, '#f59e0b'], [1, '#10b981']],
        showscale: true,
        colorbar: { title: 'Margin %', tickfont: { color: '#94a3b8' } },
      },
      customdata: points.map(point => [
        point.product,
        formatINR(point.sales),
        formatINR(point.profit),
        `${point.profit_margin}%`,
        point.orders,
      ]),
      hovertemplate: '<b>%{customdata[0]}</b><br>Quantity: %{x}<br>Sales: %{customdata[1]}<br>Profit: %{customdata[2]}<br>Margin: %{customdata[3]}<br>Orders: %{customdata[4]}<extra></extra>',
    }];
  }, [data]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <GlassCard className="p-8 max-w-md text-center border-rose-500/30">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
          <h3 className="text-white font-semibold mb-2">Revenue Analytics Unavailable</h3>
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
          <p className="text-xs font-semibold text-teal-400 uppercase tracking-widest">Revenue Intelligence</p>
          <h2 className="text-xl font-bold text-white mt-1">Revenue and Sales Performance</h2>
          {datasetProfile?.filename && (
            <p className="text-xs text-navy-500 mt-1">{datasetProfile.filename}</p>
          )}
        </div>
        <button onClick={refresh} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-700 text-navy-300 text-xs disabled:opacity-50">
          <RefreshCw className={`w-3 h-3 text-teal-400 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <FilterBar
        filters={filters}
        filterMetadata={data?.filter_metadata}
        availablePaymentMethods={paymentOptions}
        availableProducts={data?.filter_metadata?.available_products || []}
        onUpdateFilter={onFilterChange}
        onReset={onReset}
        loading={loading}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <KPICard title="Total Sales" value={kpis?.total_sales} subtitle="Filtered gross revenue" icon={IndianRupee} color="teal" format="currency" loading={isLoading} />
        <KPICard title="Total Profit" value={kpis?.total_profit} subtitle="Filtered net profit" icon={TrendingUp} color="emerald" format="currency" loading={isLoading} />
        <KPICard title="Orders" value={kpis?.total_orders} subtitle="Distinct order count" icon={ShoppingCart} color="gold" format="number" loading={isLoading} />
        <KPICard title="Quantity" value={kpis?.total_quantity} subtitle="Units sold" icon={Package} color="teal" format="number" loading={isLoading} />
        <KPICard title="Profit Margin" value={kpis?.overall_profit_margin} subtitle="Σ Profit ÷ Σ Sales" icon={Percent} color="emerald" format="percent" loading={isLoading} />
        <KPICard title="Avg Order Value" value={kpis?.average_order_value} subtitle="Sales ÷ distinct orders" icon={IndianRupee} color="gold" format="currency" loading={isLoading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Monthly Revenue Trend</h3>
          <p className="text-xs text-navy-500 mb-3">Actual sales and profit by month</p>
          <div className="h-72"><TrendChart data={data?.monthly_trend || []} loading={isLoading} /></div>
        </GlassCard>
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Weekly Revenue Trend</h3>
          <p className="text-xs text-navy-500 mb-3">Monday-based year-week periods</p>
          <div className="h-72"><TrendChart data={data?.weekly_trend || []} weekly loading={isLoading} /></div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Top 10 Products by Sales</h3>
          <p className="text-xs text-navy-500 mb-3">Click a product to open the drill-down</p>
          <div className="h-96"><HorizontalBarChart data={data?.top_products || []} nameKey="product" valueKey="sales" color="#14b8a6" onClick={setSelectedProduct} selectedKey={selectedProduct} loading={isLoading} /></div>
        </GlassCard>
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Category Revenue Contribution</h3>
          <p className="text-xs text-navy-500 mb-3">Weighted sales share and profit</p>
          <div className="h-96"><HorizontalBarChart data={data?.category_contribution || []} nameKey="category" valueKey="sales" color="#10b981" onClick={category => onFilterChange('categories', filters.categories.includes(category) ? [] : [category])} selectedKey={null} loading={isLoading} /></div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Payment Method Performance</h3>
          <p className="text-xs text-navy-500 mb-3">Sales by verified payment method</p>
          <div className="h-72"><HorizontalBarChart data={data?.payment_performance || []} nameKey="payment_method" valueKey="sales" color="#f59e0b" onClick={payment => onFilterChange('payment_methods', filters.payment_methods?.includes(payment) ? [] : [payment])} selectedKey={filters.payment_methods?.[0]} loading={isLoading} /></div>
        </GlassCard>
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Quantity versus Revenue</h3>
          <p className="text-xs text-navy-500 mb-3">Product-level quantity, sales and weighted margin</p>
          <div className="h-72">
            {isLoading || quantityTrace.length ? (
              <PlotlyChart data={quantityTrace} loading={isLoading} layout={{ xaxis: { title: 'Quantity', gridcolor: 'rgba(30,41,59,0.4)' }, yaxis: { title: 'Sales', tickformat: '.3s', tickprefix: '₹', gridcolor: 'rgba(30,41,59,0.4)' }, margin: { l: 70, r: 30, t: 20, b: 50 } }} onClick={event => event?.points?.[0] && setSelectedProduct(event.points[0].text)} />
            ) : <div className="h-full flex items-center justify-center text-navy-500 text-sm">No quantity data available</div>}
          </div>
        </GlassCard>
      </div>

      {selectedProduct && (
        <div className="fixed inset-0 z-[80] bg-navy-950/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedProduct(null)}>
          <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border border-navy-700 bg-navy-950 shadow-glass-card" onClick={event => event.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-navy-800 bg-navy-950/95 backdrop-blur-md">
              <div>
                <p className="text-xs uppercase tracking-widest text-teal-400">Product Drill-down</p>
                <h3 className="text-lg font-bold text-white">{selectedProduct}</h3>
              </div>
              <button onClick={() => setSelectedProduct(null)} className="p-2 rounded-lg border border-navy-700 text-navy-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {drilldownLoading ? (
              <div className="p-8 h-64"><div className="analytics-chart-skeleton h-full rounded-xl" /></div>
            ) : productDetail?.error ? (
              <div className="p-8 text-center text-rose-400">{productDetail.error}</div>
            ) : productDetail ? (
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <KPICard title="Sales" value={productDetail.kpis?.total_sales} format="currency" color="teal" />
                  <KPICard title="Profit" value={productDetail.kpis?.total_profit} format="currency" color="emerald" />
                  <KPICard title="Margin" value={productDetail.kpis?.overall_profit_margin} format="percent" color="gold" />
                  <KPICard title="Orders" value={productDetail.kpis?.total_orders} format="number" color="gold" />
                  <KPICard title="Quantity" value={productDetail.kpis?.total_quantity} format="number" color="teal" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <GlassCard className="p-5">
                    <h4 className="text-sm font-semibold text-white mb-3">Monthly Trend</h4>
                    <div className="h-64"><TrendChart data={productDetail.monthly_trend || []} /></div>
                  </GlassCard>
                  <GlassCard className="p-5">
                    <h4 className="text-sm font-semibold text-white mb-3">Regional Performance</h4>
                    {productDetail.regional_breakdown?.length ? (
                      <div className="space-y-2">
                        {productDetail.regional_breakdown.map(point => (
                          <div key={point.region} className="flex items-center justify-between p-3 rounded-lg bg-navy-900 border border-navy-800">
                            <div><p className="text-sm text-white">{point.region}</p><p className="text-xs text-navy-500">{point.orders} orders</p></div>
                            <div className="text-right"><p className="text-sm text-teal-300">{formatINR(point.sales)}</p><p className={`text-xs ${point.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{point.profit_margin}% margin</p></div>
                          </div>
                        ))}
                      </div>
                    ) : <div className="h-64 flex items-center justify-center text-navy-500 text-sm">No regional data available</div>}
                  </GlassCard>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
