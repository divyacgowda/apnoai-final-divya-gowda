import React, { useMemo } from 'react';
import {
  AlertCircle,
  CreditCard,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import GlassCard from '../common/GlassCard';
import FilterBar from './FilterBar';
import KPICard from './KPICard';
import PlotlyChart from '../charts/PlotlyChart';
import usePhase4Analytics from '../../hooks/usePhase4Analytics';

const CHART_COLORS = ['#14b8a6', '#10b981', '#f59e0b', '#38bdf8', '#a78bfa', '#f472b6'];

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

export default function CustomerIntelligence({
  activeSession,
  datasetProfile,
  filters,
  onFilterChange,
  onReset,
}) {
  const { data, loading, error, refresh } = usePhase4Analytics(
    '/api/analytics/customer-intelligence',
    activeSession,
    filters,
  );

  const segmentData = data?.segment_performance || [];
  const categoryData = data?.segment_category_performance || [];
  const paymentData = data?.segment_payment_preferences || [];
  const weekdayData = data?.weekday_purchasing || [];
  const productData = data?.segment_product_performance || [];
  const filterMetadata = data?.filter_metadata;
  const capabilityMessages = data?.capability_messages || [];
  const isLoading = loading || !data;
  const noFilteredRows = filterMetadata?.filtered_rows === 0;
  const paymentOrdersAvailable = paymentData.some(
    point => point.order_share_pct !== null && point.order_share_pct !== undefined,
  );

  const segmentSales = segmentData.reduce((sum, point) => sum + point.sales, 0);
  const segmentProfit = segmentData.reduce((sum, point) => sum + point.profit, 0);
  const segmentMargin = segmentSales ? (segmentProfit / segmentSales) * 100 : null;

  const segmentChart = useMemo(() => {
    const sorted = [...segmentData].sort((a, b) => a.sales - b.sales);
    return [{
      type: 'bar',
      orientation: 'h',
      x: sorted.map(point => point.sales),
      y: sorted.map(point => point.segment),
      marker: { color: sorted.map((_, index) => CHART_COLORS[index % CHART_COLORS.length]) },
      customdata: sorted.map(point => [
        formatINR(point.profit),
        `${point.profit_margin}%`,
        point.orders ?? 'Unavailable',
        `${point.sales_contribution_pct}%`,
      ]),
      hovertemplate: '<b>%{y}</b><br>Sales: %{x:,.2f}<br>Profit: %{customdata[0]}<br>Weighted margin: %{customdata[1]}<br>Distinct orders: %{customdata[2]}<br>Sales contribution: %{customdata[3]}<extra></extra>',
    }];
  }, [segmentData]);

  const categoryTraces = useMemo(() => {
    const segments = [...new Set(categoryData.map(point => point.segment))];
    const categories = [...new Set(categoryData.map(point => point.category))].sort();
    return categories.map((category, index) => {
      const points = segments.map(segment => categoryData.find(
        point => point.segment === segment && point.category === category,
      ));
      return {
        type: 'bar',
        name: category,
        x: segments,
        y: points.map(point => point?.sales ?? null),
        marker: { color: CHART_COLORS[index % CHART_COLORS.length] },
        customdata: points.map(point => point ? [
          category,
          formatINR(point.profit),
          `${point.profit_margin}%`,
          point.orders ?? 'Unavailable',
        ] : [category, null, null, null]),
        hovertemplate: '<b>%{x} · %{customdata[0]}</b><br>Sales: %{y:,.2f}<br>Profit: %{customdata[1]}<br>Weighted margin: %{customdata[2]}<br>Distinct orders: %{customdata[3]}<extra></extra>',
      };
    });
  }, [categoryData]);

  const paymentTraces = useMemo(() => {
    const segments = [...new Set(paymentData.map(point => point.segment))];
    const methods = [...new Set(paymentData.map(point => point.payment_method))].sort();
    return methods.map((method, index) => {
      const points = segments.map(segment => paymentData.find(
        point => point.segment === segment && point.payment_method === method,
      ));
      return {
        type: 'bar',
        name: method,
        x: segments,
        y: points.map(point => point?.order_share_pct ?? null),
        marker: { color: CHART_COLORS[index % CHART_COLORS.length] },
        customdata: points.map(point => point ? [
          method,
          point.orders ?? 'Unavailable',
          formatINR(point.sales),
        ] : [method, null, null]),
        hovertemplate: '<b>%{x} · %{customdata[0]}</b><br>Share of segment orders: %{y:.1f}%<br>Distinct orders: %{customdata[1]}<br>Sales: %{customdata[2]}<extra></extra>',
      };
    });
  }, [paymentData]);

  const weekdayTraces = useMemo(() => {
    const segments = [...new Set(weekdayData.map(point => point.segment))];
    const days = [...new Set(weekdayData.map(point => point.day_of_week))];
    return segments.map((segment, index) => {
      const points = days.map(day => weekdayData.find(
        point => point.segment === segment && point.day_of_week === day,
      ));
      return {
        type: 'bar',
        name: segment,
        x: days,
        y: points.map(point => point?.sales ?? null),
        marker: { color: CHART_COLORS[index % CHART_COLORS.length] },
        customdata: points.map(point => point ? [
          segment,
          formatINR(point.profit),
          `${point.profit_margin}%`,
          point.orders ?? 'Unavailable',
        ] : [segment, null, null, null]),
        hovertemplate: '<b>%{x} · %{customdata[0]}</b><br>Sales: %{y:,.2f}<br>Profit: %{customdata[1]}<br>Weighted margin: %{customdata[2]}<br>Distinct orders: %{customdata[3]}<extra></extra>',
      };
    });
  }, [weekdayData]);

  const topProducts = useMemo(() => {
    const bySegment = new Map();
    productData.forEach(point => {
      const current = bySegment.get(point.segment) || [];
      current.push(point);
      bySegment.set(point.segment, current);
    });
    return [...bySegment.entries()].flatMap(([segment, points]) => (
      points
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 5)
        .map(point => ({ ...point, segment }))
    ));
  }, [productData]);

  const productTrace = useMemo(() => {
    const sorted = [...topProducts].sort((a, b) => a.sales - b.sales);
    return [{
      type: 'bar',
      orientation: 'h',
      x: sorted.map(point => point.sales),
      y: sorted.map(point => `${point.product} · ${point.segment}`),
      marker: { color: sorted.map(point => {
        const segmentIndex = [...new Set(topProducts.map(item => item.segment))].indexOf(point.segment);
        return CHART_COLORS[segmentIndex % CHART_COLORS.length];
      }) },
      customdata: sorted.map(point => [
        point.product,
        formatINR(point.profit),
        `${point.profit_margin}%`,
        point.orders ?? 'Unavailable',
      ]),
      hovertemplate: '<b>%{y}</b><br>Sales: %{x:,.2f}<br>Profit: %{customdata[1]}<br>Weighted margin: %{customdata[2]}<br>Distinct orders: %{customdata[3]}<extra></extra>',
    }];
  }, [topProducts]);

  const toggleSingleFilter = (key, value, selected = []) => {
    onFilterChange(key, selected.includes(value) ? [] : [value]);
  };

  if (error) {
    return (
      <div className="flex min-h-72 items-center justify-center py-12">
        <GlassCard className="max-w-lg border-rose-500/30 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-9 w-9 text-rose-400" />
          <h2 className="mb-2 font-semibold text-white">Customer Intelligence unavailable</h2>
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
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Customer Intelligence</p>
          <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">Segment behavior & preferences</h1>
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
          <p className="mt-1 text-xs text-navy-500">Adjust or reset the filters to view segment performance.</p>
        </GlassCard>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
        <KPICard title="Observed segments" value={isLoading ? null : segmentData.length || null} subtitle="Distinct values in the filtered result" icon={Users} color="teal" format="number" loading={isLoading} />
        <KPICard title="Segment-attributed sales" value={isLoading || !segmentData.length ? null : segmentSales} subtitle="Sum across detected segments" icon={ShoppingBag} color="gold" format="currency" loading={isLoading} />
        <KPICard title="Segment-attributed profit" value={isLoading || !segmentData.length ? null : segmentProfit} subtitle="Sum across detected segments" icon={TrendingUp} color="emerald" format="currency" loading={isLoading} />
        <KPICard title="Weighted segment margin" value={isLoading || !segmentSales ? null : segmentMargin} subtitle="Σ segment profit ÷ Σ segment sales" icon={CreditCard} color="teal" format="percent" loading={isLoading} />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="Customer Segment Performance" subtitle="Sales contribution with profit, weighted margin and distinct orders in the tooltip">
          <div className="h-72 min-w-0">
            {isLoading || segmentData.length ? (
              <PlotlyChart
                data={segmentChart}
                layout={{
                  xaxis: { tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                  yaxis: { autorange: 'reversed', automargin: true },
                  margin: { l: 115, r: 16, t: 10, b: 42 },
                }}
                loading={isLoading}
                onClick={event => {
                  const segment = event?.points?.[0]?.y;
                  if (segment) toggleSingleFilter('customer_segments', segment, filters.customer_segments || []);
                }}
              />
            ) : <EmptyChart>No customer-segment rows are available for this filter.</EmptyChart>}
          </div>
        </ChartCard>

        <ChartCard title="Segment-wise Category Preferences" subtitle="Grouped sales by the observed segment and category values">
          <div className="h-72 min-w-0">
            {isLoading || categoryTraces.length ? (
              <PlotlyChart
                data={categoryTraces}
                layout={{
                  barmode: 'group',
                  xaxis: { automargin: true, tickfont: { size: 10 } },
                  yaxis: { tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                  legend: { orientation: 'h', y: -0.28, font: { size: 9 } },
                  margin: { l: 60, r: 12, t: 10, b: 72 },
                }}
                loading={isLoading}
                onClick={event => {
                  const category = event?.points?.[0]?.data?.name;
                  if (category) toggleSingleFilter('categories', category, filters.categories || []);
                }}
              />
            ) : <EmptyChart>No segment/category combinations are available.</EmptyChart>}
          </div>
        </ChartCard>

        <ChartCard title="Payment Method Preferences" subtitle="Share of distinct orders within each segment">
          <div className="h-72 min-w-0">
            {isLoading || paymentTraces.length && paymentOrdersAvailable ? (
              <PlotlyChart
                data={paymentTraces}
                layout={{
                  barmode: 'stack',
                  xaxis: { automargin: true, tickfont: { size: 10 } },
                  yaxis: { title: 'Share of segment orders (%)', rangemode: 'tozero', gridcolor: 'rgba(30,41,59,0.4)' },
                  legend: { orientation: 'h', y: -0.28, font: { size: 9 } },
                  margin: { l: 65, r: 12, t: 10, b: 72 },
                }}
                loading={isLoading}
                onClick={event => {
                  const method = event?.points?.[0]?.data?.name;
                  if (method) toggleSingleFilter('payment_methods', method, filters.payment_methods || []);
                }}
              />
            ) : <EmptyChart>
              {paymentData.length
                ? 'Distinct Order_ID values are unavailable, so payment-method order preferences cannot be calculated.'
                : 'No payment-method preferences are available for the selected filters.'}
            </EmptyChart>}
          </div>
        </ChartCard>

        <ChartCard title="Day-of-Week Purchasing Patterns" subtitle="Sales by observed weekday and segment; order counts in the tooltip are distinct Order_ID values">
          <div className="h-72 min-w-0">
            {isLoading || weekdayTraces.length ? (
              <PlotlyChart
                data={weekdayTraces}
                layout={{
                  barmode: 'group',
                  xaxis: { automargin: true, tickfont: { size: 9 } },
                  yaxis: { tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                  legend: { orientation: 'h', y: -0.28, font: { size: 9 } },
                  margin: { l: 60, r: 12, t: 10, b: 72 },
                }}
                loading={isLoading}
                onClick={event => {
                  const segment = event?.points?.[0]?.data?.name;
                  if (segment) toggleSingleFilter('customer_segments', segment, filters.customer_segments || []);
                }}
              />
            ) : <EmptyChart>No weekday purchasing data is available.</EmptyChart>}
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Segment-level Product Performance" subtitle="Top five products per observed segment, ranked by sales. Select a bar to apply the shared Product filter.">
        <div className="h-[480px] min-w-0">
          {isLoading || productTrace[0].y.length ? (
            <PlotlyChart
              data={productTrace}
              layout={{
                xaxis: { tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.4)' },
                yaxis: { autorange: 'reversed', automargin: true, tickfont: { size: 9 } },
                margin: { l: 150, r: 16, t: 10, b: 42 },
              }}
              loading={isLoading}
              onClick={event => {
                const product = event?.points?.[0]?.customdata?.[0];
                if (product) toggleSingleFilter('products', product, filters.products || []);
              }}
            />
          ) : <EmptyChart>No segment/product performance is available.</EmptyChart>}
        </div>
      </ChartCard>
    </div>
  );
}
