import React, { useMemo } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Info,
  Lightbulb,
  Percent,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import GlassCard from '../common/GlassCard';
import FilterBar from './FilterBar';
import KPICard from './KPICard';
import PlotlyChart from '../charts/PlotlyChart';
import usePhase4Analytics from '../../hooks/usePhase4Analytics';

const EMPTY_FILTERS = {
  start_date: null,
  end_date: null,
  regions: [],
  categories: [],
  customer_segments: [],
  payment_methods: [],
  products: [],
};

const CHART_COLORS = {
  sales: '#14b8a6',
  profit: '#10b981',
  gold: '#fbbf24',
  rose: '#fb7185',
};

const CURRENCY_FORMAT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const NUMBER_FORMAT = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

function formatValue(value, unit) {
  if (value === null || value === undefined || value === '') return 'Unavailable';
  if (unit === 'currency') return CURRENCY_FORMAT.format(Number(value));
  if (unit === 'percent' || unit === 'percent_points') {
    return `${NUMBER_FORMAT.format(Number(value))}%`;
  }
  if (unit === 'correlation') return Number(value).toFixed(4);
  if (typeof value === 'number') return NUMBER_FORMAT.format(value);
  return String(value);
}

function formatDenominator(value, label) {
  if (value === null || value === undefined) return 'Not applicable';
  if (/sales|profit/i.test(label || '')) return CURRENCY_FORMAT.format(Number(value));
  return NUMBER_FORMAT.format(Number(value));
}

function metricValue(evidence, name) {
  return evidence?.metrics?.find(metric => metric.name === name)?.value ?? null;
}

function metricObject(evidence, name) {
  return evidence?.metrics?.find(metric => metric.name === name) ?? null;
}

function humanize(value) {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
}

function anchorId(id) {
  return `insight-${id.replace(/[^A-Za-z0-9_-]/g, '-')}`;
}

function InsightEvidence({ evidence, anomalyCandidates = [] }) {
  if (!evidence) return null;
  const scope = evidence.date_scope || {};
  const dateRange = scope.selected_start_date || scope.selected_end_date
    ? `${scope.selected_start_date || '—'} to ${scope.selected_end_date || '—'}`
    : 'All available dates';
  const observedRange = scope.observed_start_date || scope.observed_end_date
    ? `${scope.observed_start_date || '—'} to ${scope.observed_end_date || '—'}`
    : 'No observed dates';

  return (
    <details className="group mt-4 border-t border-navy-800 pt-3">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold text-teal-300 outline-none focus-visible:ring-2 focus-visible:ring-teal-400 [&::-webkit-details-marker]:hidden">
        <span>View Evidence</span>
        <span className="flex items-center gap-1 text-navy-500 group-open:text-teal-400">
          <span className="group-open:hidden">Calculation details</span>
          <span className="hidden group-open:inline">Hide details</span>
          <span aria-hidden="true" className="text-sm">⌄</span>
        </span>
      </summary>
      <div className="mt-3 space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-navy-800 bg-navy-950/50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-500">Sample</p>
            <p className="mt-1 font-medium text-white">
              {NUMBER_FORMAT.format(evidence.sample_size)} {evidence.sample_unit}
            </p>
          </div>
          <div className="rounded-lg border border-navy-800 bg-navy-950/50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-500">Calculation</p>
            <p className="mt-1 leading-relaxed text-navy-300">{evidence.calculation_method}</p>
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-navy-500">Metrics and denominators</h4>
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {evidence.metrics?.map(metric => (
              <div key={metric.name} className="min-w-0 rounded-lg border border-navy-800/80 bg-navy-950/35 p-3">
                <dt className="break-words text-[10px] uppercase tracking-wide text-navy-500">{humanize(metric.name)}</dt>
                <dd className="mt-1 break-words font-semibold text-navy-100">
                  {formatValue(metric.value, metric.unit)}
                </dd>
                {metric.denominator !== null && metric.denominator !== undefined && (
                  <dd className="mt-1 break-words text-[10px] leading-relaxed text-navy-500">
                    Denominator: {formatDenominator(metric.denominator, metric.denominator_label)}
                    {metric.denominator_label ? ` · ${metric.denominator_label}` : ''}
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-navy-500">Formula</h4>
            <p className="break-words rounded-lg border border-navy-800/80 bg-navy-950/35 p-3 font-mono text-[10px] leading-relaxed text-navy-300">
              {evidence.formula}
            </p>
          </div>
          <div className="min-w-0">
            <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-navy-500">Supporting dimensions</h4>
            {Object.keys(evidence.supporting_dimensions || {}).length ? (
              <dl className="space-y-1 rounded-lg border border-navy-800/80 bg-navy-950/35 p-3">
                {Object.entries(evidence.supporting_dimensions).map(([key, value]) => (
                  <div key={key} className="flex min-w-0 justify-between gap-3">
                    <dt className="shrink-0 text-navy-500">{key}</dt>
                    <dd className="min-w-0 break-words text-right text-navy-200">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="rounded-lg border border-navy-800/80 bg-navy-950/35 p-3 text-navy-500">Overall filtered dataset</p>
            )}
          </div>
        </div>

        <div>
          <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-navy-500">Date scope</h4>
          <div className="grid grid-cols-1 gap-2 rounded-lg border border-navy-800/80 bg-navy-950/35 p-3 sm:grid-cols-2">
            <p className="break-words text-navy-300"><span className="text-navy-500">Selected:</span> {dateRange}</p>
            <p className="break-words text-navy-300"><span className="text-navy-500">Observed:</span> {observedRange}</p>
            {(scope.period_start_date || scope.period_end_date) && (
              <p className="break-words text-navy-300 sm:col-span-2">
                <span className="text-navy-500">Insight period:</span> {scope.period_start_date || '—'} to {scope.period_end_date || '—'}
              </p>
            )}
            {scope.partial_months?.length > 0 && (
              <p className="break-words text-gold-300 sm:col-span-2">
                Partial month coverage: {scope.partial_months.join(', ')}
              </p>
            )}
          </div>
        </div>

        {evidence.limitations?.length > 0 && (
          <div>
            <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gold-300">Limitations</h4>
            <ul className="list-inside list-disc space-y-1 rounded-lg border border-gold-500/15 bg-gold-500/5 p-3 leading-relaxed text-navy-300">
              {evidence.limitations.map((limitation, index) => <li key={`${index}-${limitation}`}>{limitation}</li>)}
            </ul>
          </div>
        )}

        {anomalyCandidates.length > 0 && (
          <div>
            <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-rose-300">
              Flagged order candidates ({anomalyCandidates.length})
            </h4>
            <ul className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {anomalyCandidates.map(candidate => (
                <li key={`${candidate.metric}-${candidate.order_id}`} className="min-w-0 rounded-lg border border-rose-500/15 bg-rose-500/5 p-3">
                  <p className="break-all font-mono text-navy-100">{candidate.order_id}</p>
                  <p className="mt-1 text-rose-200">
                    {candidate.metric}: {formatValue(candidate.value, 'currency')}
                  </p>
                  <p className="mt-1 break-words text-[10px] leading-relaxed text-navy-500">
                    Order Sales {formatValue(candidate.order_sales, 'currency')} · Profit {formatValue(candidate.order_profit, 'currency')}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

function InsightCard({
  insight,
  priority,
  children,
  accent = 'teal',
  anomalyCandidates,
}) {
  const highlight = accent === 'rose' ? 'rose' : accent === 'gold' ? 'gold' : accent === 'emerald' ? 'emerald' : 'teal';
  const summaryMetricNames = [
    'sales',
    'aggregate_profit',
    'profit',
    'weighted_profit_margin',
    'sales_contribution_pct',
    'negative_profit_transaction_rows',
    'candidate_count',
    'spearman_rho',
  ];
  const summaryMetrics = (insight.evidence?.metrics || [])
    .filter(metric => summaryMetricNames.includes(metric.name))
    .slice(0, 3);

  return (
    <div id={anchorId(insight.id)} className="min-w-0 scroll-mt-24">
      <GlassCard className="min-w-0 p-4 sm:p-5" highlight={highlight}>
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-teal-500/20 bg-teal-500/10 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-teal-300">
                {humanize(insight.category || 'insight')}
              </span>
              {priority && (
                <span className={`rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-wider ${
                  priority === 'high'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                    : priority === 'medium'
                    ? 'border-gold-500/30 bg-gold-500/10 text-gold-300'
                    : 'border-navy-700 bg-navy-800/60 text-navy-300'
                }`}>
                  {priority} priority
                </span>
              )}
            </div>
            <h3 className="break-words text-sm font-semibold leading-snug text-white">{insight.title}</h3>
          </div>
          <Sparkles className="mt-1 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
        </div>

        <p className="mt-3 break-words text-xs leading-relaxed text-navy-300">{insight.explanation}</p>

        {summaryMetrics.length > 0 && (
          <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {summaryMetrics.map(metric => (
              <div key={metric.name} className="min-w-0 rounded-lg border border-navy-800/80 bg-navy-950/40 p-3">
                <dt className="break-words text-[9px] uppercase tracking-wide text-navy-500">{humanize(metric.name)}</dt>
                <dd className="mt-1 break-words text-xs font-semibold text-navy-100">
                  {formatValue(metric.value, metric.unit)}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {children}
        <InsightEvidence evidence={insight.evidence} anomalyCandidates={anomalyCandidates || insight.anomaly_candidates} />
      </GlassCard>
    </div>
  );
}

function SectionHeading({ id, eyebrow, title, description, icon: Icon }) {
  return (
    <div className="mb-4 flex min-w-0 items-start gap-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-500/20 bg-teal-500/10">
        <Icon className="h-4 w-4 text-teal-300" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-emerald-400">{eyebrow}</p>
        <h2 id={id} className="mt-1 text-base font-semibold text-white sm:text-lg">{title}</h2>
        {description && <p className="mt-1 max-w-3xl text-xs leading-relaxed text-navy-500">{description}</p>}
      </div>
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div className="flex min-h-28 items-center justify-center rounded-xl border border-dashed border-navy-700 bg-navy-900/30 px-4 py-6 text-center text-xs leading-relaxed text-navy-500">
      {children}
    </div>
  );
}

function CapabilityMessages({ messages }) {
  if (!messages.length) return null;
  return (
    <GlassCard className="border-gold-500/20 bg-gold-500/5 p-4">
      <div className="flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-gold-200">Data coverage and capabilities</h2>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-navy-300">
            {messages.map(message => <li key={message}>{message}</li>)}
          </ul>
        </div>
      </div>
    </GlassCard>
  );
}

function LoadingPanel() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading business insights" aria-live="polite">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="min-h-32 rounded-xl border border-navy-800 bg-navy-900/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="analytics-skeleton h-3 w-1/2 rounded" />
              <div className="analytics-skeleton h-7 w-7 rounded-lg" />
            </div>
            <div className="analytics-skeleton mb-2 h-7 w-3/4 rounded" />
            <div className="analytics-skeleton h-2.5 w-2/3 rounded" />
          </div>
        ))}
      </div>
      <div className="analytics-chart-skeleton h-72 rounded-xl border border-navy-800" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="analytics-chart-skeleton h-52 rounded-xl border border-navy-800" />
        <div className="analytics-chart-skeleton h-52 rounded-xl border border-navy-800" />
      </div>
    </div>
  );
}

function PartialPeriodNotice({ months }) {
  if (!months.length) return null;
  return (
    <div className="mb-3 flex items-start gap-2 rounded-lg border border-gold-500/20 bg-gold-500/5 px-3 py-2.5 text-xs leading-relaxed text-gold-200">
      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        Partial boundary period{months.length > 1 ? 's' : ''}: {months.join(', ')}.
        Period-over-period percentages are shown only when the backend marks both months comparable.
      </p>
    </div>
  );
}

function InsightCollection({ items, initialCount = 4, emptyMessage }) {
  if (!items.length) return <EmptyState>{emptyMessage}</EmptyState>;
  const visible = items.slice(0, initialCount);
  const remaining = items.slice(initialCount);
  return (
    <div className="space-y-3">
      <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-2">
        {visible.map(item => (
          <InsightCard key={item.id} insight={item} accent={item.category === 'anomaly' ? 'rose' : 'teal'} />
        ))}
      </div>
      {remaining.length > 0 && (
        <details className="rounded-xl border border-navy-800 bg-navy-900/30 p-3">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-teal-300 [&::-webkit-details-marker]:hidden">
            Show {remaining.length} more findings
            <span className="text-navy-500">⌄</span>
          </summary>
          <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-2">
            {remaining.map(item => (
              <InsightCard key={item.id} insight={item} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

export default function AIBusinessInsights({
  activeSession,
  datasetProfile,
  filters,
  onFilterChange,
  onReset,
}) {
  const activeFilters = filters || EMPTY_FILTERS;
  const { data, loading, error, refresh } = usePhase4Analytics(
    '/api/analytics/ai-insights',
    activeSession,
    activeFilters,
  );

  const filterMetadata = data?.filter_metadata;
  const summary = data?.executive_summary;
  const summaryEvidence = summary?.evidence;
  const summaryMetric = name => metricValue(summaryEvidence, name);
  const isLoading = loading || (!data && Boolean(activeSession?.session_id));
  const noFilteredRows = filterMetadata?.filtered_rows === 0;
  const allCapabilityMessages = [...new Set([
    ...(data?.capability_messages || []),
    ...(filterMetadata?.capability_messages || []),
  ])];
  const discoveries = data?.key_discoveries || [];
  const trends = data?.revenue_profit_trends || [];
  const risks = data?.opportunities_and_risks || [];
  const anomalyInsights = data?.anomaly_detection || [];
  const discountInsights = data?.discount_analysis || [];
  const recommendations = data?.recommendations || [];

  const aggregateLosses = risks.filter(item => item.id.includes('.aggregate_loss.'));
  const transactionLosses = useMemo(
    () => risks
      .filter(item => item.id.includes('.negative_rows.'))
      .sort((left, right) => (
        Number(metricValue(right.evidence, 'negative_profit_transaction_rows') || 0)
        - Number(metricValue(left.evidence, 'negative_profit_transaction_rows') || 0)
      )),
    [risks],
  );
  const highSalesLowMargin = risks.filter(item => item.id.includes('.high_sales_low_margin.'));
  const discountBuckets = discountInsights.filter(item => item.id.startsWith('discount.bucket.'));
  const discountAssociations = discountInsights.filter(item => item.id.startsWith('discount.spearman.'));

  const insightLookup = useMemo(() => {
    const map = new Map();
    [
      summary,
      ...discoveries,
      ...trends,
      ...risks,
      ...anomalyInsights,
      ...discountInsights,
    ].filter(Boolean).forEach(item => map.set(item.id, item));
    return map;
  }, [summary, discoveries, trends, risks, anomalyInsights, discountInsights]);

  const monthlyChartData = useMemo(() => {
    if (!trends.length) return [];
    const chartRows = trends.map(insight => {
      const period = insight.evidence?.supporting_dimensions?.Month
        || insight.evidence?.date_scope?.period_start_date?.slice(0, 7)
        || insight.title;
      return {
        period,
        sales: Number(metricValue(insight.evidence, 'sales') || 0),
        profit: Number(metricValue(insight.evidence, 'profit') || 0),
        margin: metricValue(insight.evidence, 'weighted_profit_margin'),
        salesChange: metricValue(insight.evidence, 'sales_change_pct'),
        profitChange: metricValue(insight.evidence, 'profit_change_pct'),
      };
    });
    const hoverData = chartRows.map(row => [
      formatValue(row.profit, 'currency'),
      row.margin === null ? 'Unavailable' : formatValue(row.margin, 'percent'),
      row.salesChange === null ? 'Not supplied' : formatValue(row.salesChange, 'percent'),
      row.profitChange === null ? 'Not supplied' : formatValue(row.profitChange, 'percent'),
    ]);
    return [
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Sales',
        x: chartRows.map(row => row.period),
        y: chartRows.map(row => row.sales),
        line: { color: CHART_COLORS.sales, width: 2.5 },
        marker: { color: CHART_COLORS.sales, size: 7 },
        customdata: hoverData,
        hovertemplate: '<b>%{x}</b><br>Sales: %{y:,.2f}<br>Profit: %{customdata[0]}<br>Weighted margin: %{customdata[1]}<br>Sales change: %{customdata[2]}<br>Profit change: %{customdata[3]}<extra></extra>',
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Profit',
        x: chartRows.map(row => row.period),
        y: chartRows.map(row => row.profit),
        line: { color: CHART_COLORS.profit, width: 2, dash: 'dot' },
        marker: { color: CHART_COLORS.profit, size: 6 },
        customdata: chartRows.map(row => [
          formatValue(row.sales, 'currency'),
          row.margin === null ? 'Unavailable' : formatValue(row.margin, 'percent'),
        ]),
        hovertemplate: '<b>%{x}</b><br>Profit: %{y:,.2f}<br>Sales: %{customdata[0]}<br>Weighted margin: %{customdata[1]}<extra></extra>',
      },
    ];
  }, [trends]);

  const discountChartData = useMemo(() => {
    if (!discountBuckets.length) return [];
    return [{
      type: 'bar',
      name: 'Sales by discount bucket',
      x: discountBuckets.map(item => item.evidence?.supporting_dimensions?.['Discount bucket'] || item.title),
      y: discountBuckets.map(item => Number(metricValue(item.evidence, 'sales') || 0)),
      marker: { color: CHART_COLORS.gold },
      customdata: discountBuckets.map(item => [
        formatValue(metricValue(item.evidence, 'weighted_profit_margin'), 'percent'),
        formatValue(metricValue(item.evidence, 'profit'), 'currency'),
        formatValue(metricValue(item.evidence, 'average_discount'), 'percent'),
        `${formatValue(metricValue(item.evidence, 'distinct_orders'), 'number')} orders`,
      ]),
      hovertemplate: '<b>%{x}</b><br>Sales: %{y:,.2f}<br>Profit: %{customdata[1]}<br>Weighted margin: %{customdata[0]}<br>Average discount: %{customdata[2]}<br>%{customdata[3]}<extra></extra>',
    }];
  }, [discountBuckets]);

  const executiveSummaryText = useMemo(() => {
    if (!summaryEvidence) return '';
    const getSummaryMetric = name => metricValue(summaryEvidence, name);
    if (filterMetadata?.filtered_rows === 0) {
      return 'No transaction rows match the current filter combination. Clear or adjust filters to evaluate another scope.';
    }
    const orders = getSummaryMetric('distinct_orders');
    const rowCount = summaryEvidence.sample_size;
    const sales = getSummaryMetric('total_sales');
    const profit = getSummaryMetric('total_profit');
    const firstDiscovery = discoveries.find(item => item.id.includes('.sales.leader'));
    const lossRows = Number(getSummaryMetric('negative_profit_transaction_rows') || 0);
    const orderLabel = orders === null ? `${NUMBER_FORMAT.format(rowCount)} transaction rows` : `${NUMBER_FORMAT.format(orders)} distinct orders`;
    let text = `Across ${orderLabel}, the filtered data records ${formatValue(sales, 'currency')} in Sales and ${formatValue(profit, 'currency')} in Profit.`;
    if (firstDiscovery) text += ` ${firstDiscovery.explanation}`;
    if (lossRows > 0) {
      text += ` It also contains ${NUMBER_FORMAT.format(lossRows)} negative-profit transaction rows; row-level losses do not by themselves mean a product has negative aggregate Profit.`;
    }
    return text;
  }, [summaryEvidence, filterMetadata, discoveries]);

  const partialMonths = summaryEvidence?.date_scope?.partial_months || [];

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400">AI Business Insights</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-gold-500/20 bg-gold-500/5 px-2 py-1 text-[9px] font-medium text-gold-200">
              <Sparkles className="h-3 w-3" aria-hidden="true" /> Evidence-led analytics
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">Business signals, grounded in your data</h1>
          {datasetProfile?.filename && (
            <p className="mt-1 break-all text-xs text-navy-500">{datasetProfile.filename}</p>
          )}
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading || !activeSession?.session_id}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs font-medium text-navy-300 transition-colors hover:border-teal-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-teal-400 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <FilterBar
        filters={activeFilters}
        filterMetadata={filterMetadata}
        availablePaymentMethods={filterMetadata?.available_payment_methods || []}
        availableProducts={filterMetadata?.available_products || []}
        onUpdateFilter={onFilterChange}
        onReset={onReset}
        loading={loading}
      />

      <CapabilityMessages messages={allCapabilityMessages} />

      {error && (
        <GlassCard className="border-rose-500/30 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">Insights unavailable</h2>
              <p className="mt-1 break-words text-xs leading-relaxed text-navy-300">{error}</p>
              <button
                type="button"
                onClick={refresh}
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry request
              </button>
            </div>
          </div>
        </GlassCard>
      )}

      {!activeSession?.session_id && !error && (
        <GlassCard className="border-gold-500/20 p-5">
          <p className="text-sm font-semibold text-white">Secure session unavailable</p>
          <p className="mt-1 text-xs leading-relaxed text-navy-400">Load or restore a dataset session before requesting its insights.</p>
        </GlassCard>
      )}

      {!error && isLoading && !data && <LoadingPanel />}

      {!error && data && (
        <>
          {noFilteredRows && (
            <GlassCard className="border-gold-500/20 bg-gold-500/5 p-4">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-navy-200">
                  No transaction rows match the selected filters. Summary totals are zero where source columns are available; no findings are inferred from an empty result.
                </p>
              </div>
            </GlassCard>
          )}

          <section aria-labelledby="executive-summary-title">
            <SectionHeading
              id="executive-summary-title"
              eyebrow="Executive business summary"
              title="A clear view of the selected data"
              description="Every KPI and narrative below reflects the authenticated dataset and the current shared filters."
              icon={Sparkles}
            />
            <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              <KPICard
                title="Total Sales"
                value={summaryMetric('total_sales')}
                subtitle="Sum of filtered Sales"
                icon={Wallet}
                color="teal"
                format="currency"
                loading={loading}
              />
              <KPICard
                title="Total Profit"
                value={summaryMetric('total_profit')}
                subtitle="Sum of filtered Profit"
                icon={TrendingUp}
                color="emerald"
                format="currency"
                loading={loading}
              />
              <KPICard
                title="Total Orders"
                value={summaryMetric('distinct_orders')}
                subtitle="Distinct Order_ID count"
                icon={ShoppingCart}
                color="gold"
                format="number"
                loading={loading}
              />
              <KPICard
                title="Weighted Profit Margin"
                value={summaryMetric('weighted_profit_margin')}
                subtitle="Σ Profit ÷ Σ Sales"
                icon={Percent}
                color="teal"
                format="percent"
                loading={loading}
              />
              <KPICard
                title="Average Order Value"
                value={summaryMetric('average_order_value')}
                subtitle="Sales ÷ distinct orders"
                icon={Activity}
                color="gold"
                format="currency"
                loading={loading}
              />
            </div>

            <GlassCard className="mt-3 overflow-hidden border-teal-500/20 p-4 sm:p-5">
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-teal-500/10 p-2">
                  <Lightbulb className="h-4 w-4 text-gold-300" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                    Executive readout
                  </h3>
                  <p className="mt-1 break-words text-sm leading-relaxed text-navy-200">{executiveSummaryText}</p>
                  <p className="mt-3 break-words text-[10px] leading-relaxed text-navy-500">
                    Selected scope: {summaryEvidence?.date_scope?.selected_start_date || 'earliest available'}
                    {' — '}
                    {summaryEvidence?.date_scope?.selected_end_date || 'latest available'}
                    {' · '}Observed: {summaryEvidence?.date_scope?.observed_start_date || '—'}
                    {' — '}
                    {summaryEvidence?.date_scope?.observed_end_date || '—'}
                  </p>
                  <InsightEvidence evidence={summaryEvidence} />
                </div>
              </div>
            </GlassCard>
          </section>

          <section aria-labelledby="discoveries-heading">
            <SectionHeading
              id="discoveries-heading"
              eyebrow="Key business discoveries"
              title="Leaders across the observed dimensions"
              description="Sales, Profit and weighted profit margin leaders are ranked from the filtered records; comparisons include supporting sample counts."
              icon={BarChart3}
            />
            <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
              {discoveries.length ? discoveries.map(item => (
                <InsightCard key={item.id} insight={item} />
              )) : (
                <div className="lg:col-span-2">
                  <EmptyState>
                    {noFilteredRows
                      ? 'No discoveries are available for an empty filtered result.'
                      : 'No comparable dimension groups are available for these filters.'}
                  </EmptyState>
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="trends-heading">
            <SectionHeading
              id="trends-heading"
              eyebrow="Revenue and profit trends"
              title="Monthly performance"
              description="Period changes are shown only when the backend has comparable complete calendar months."
              icon={TrendingUp}
            />
            <PartialPeriodNotice months={partialMonths} />
            <GlassCard className="min-w-0 p-3 sm:p-5">
              {monthlyChartData.length ? (
                <div className="h-72 min-w-0 sm:h-80">
                  <PlotlyChart
                    data={monthlyChartData}
                    loading={loading}
                    layout={{
                      xaxis: { automargin: true, tickangle: -20, tickfont: { size: 10 } },
                      yaxis: { tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.45)', zerolinecolor: 'rgba(148,163,184,0.2)' },
                      legend: { orientation: 'h', x: 0, y: 1.14, font: { size: 10 } },
                      margin: { l: 58, r: 12, t: 34, b: 55 },
                    }}
                  />
                </div>
              ) : (
                <EmptyState>
                  {noFilteredRows
                    ? 'No monthly trend can be calculated for the empty filtered result.'
                    : 'Monthly trends are unavailable for this data scope or the date dimension is not available.'}
                </EmptyState>
              )}
              {trends.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                  {trends.map(item => {
                    const month = item.evidence?.supporting_dimensions?.Month
                      || item.evidence?.date_scope?.period_start_date?.slice(0, 7)
                      || item.title;
                    const salesChange = metricObject(item.evidence, 'sales_change_pct');
                    const profitChange = metricObject(item.evidence, 'profit_change_pct');
                    const isPartial = partialMonths.includes(month);
                    return (
                      <div key={item.id} className="min-w-0 rounded-lg border border-navy-800 bg-navy-950/40 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[10px] font-semibold text-navy-200">{month}</span>
                          {isPartial && <span className="rounded bg-gold-500/10 px-1.5 py-0.5 text-[8px] font-semibold text-gold-300">Partial</span>}
                        </div>
                        <p className="mt-2 break-words text-[10px] text-teal-200">
                          Sales {formatValue(metricValue(item.evidence, 'sales'), 'currency')}
                        </p>
                        <p className="mt-1 break-words text-[10px] text-emerald-200">
                          Profit {formatValue(metricValue(item.evidence, 'profit'), 'currency')}
                        </p>
                        {(salesChange || profitChange) && (
                          <div className="mt-2 space-y-1 border-t border-navy-800 pt-2">
                            {salesChange && (
                              <p className={`flex items-center gap-1 text-[9px] ${Number(salesChange.value) >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                                {Number(salesChange.value) >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                                Sales {formatValue(salesChange.value, 'percent')}
                              </p>
                            )}
                            {profitChange && (
                              <p className={`flex items-center gap-1 text-[9px] ${Number(profitChange.value) >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                                {Number(profitChange.value) >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                                Profit {formatValue(profitChange.value, 'percent')}
                              </p>
                            )}
                          </div>
                        )}
                        <InsightEvidence evidence={item.evidence} />
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
          </section>

          <section aria-labelledby="risks-heading">
            <SectionHeading
              id="risks-heading"
              eyebrow="Opportunities and risks"
              title="Separate transaction exposure from aggregate performance"
              description="Negative transaction rows, negative aggregate profit and high-sales/low-margin comparisons are separate evidence types."
              icon={ShieldAlert}
            />
            <div className="space-y-5">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-300" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-white">Aggregate loss-making groups</h3>
                </div>
                <InsightCollection
                  items={aggregateLosses}
                  initialCount={4}
                  emptyMessage="No products, categories, regions or segments have negative aggregate Profit in this filtered scope."
                />
              </div>

              <div>
                <div className="mb-2 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-gold-300" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-white">Negative-profit transaction rows</h3>
                </div>
                <p className="mb-3 text-[10px] leading-relaxed text-navy-500">
                  Counts are transaction rows (not loss-making products or distinct orders). Groups across different dimensions overlap and should not be added together.
                </p>
                <InsightCollection
                  items={transactionLosses}
                  initialCount={6}
                  emptyMessage="No negative-profit transaction rows were found under the selected filters."
                />
              </div>

              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Percent className="h-4 w-4 text-gold-300" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-white">High sales, comparatively low margin</h3>
                </div>
                <InsightCollection
                  items={highSalesLowMargin}
                  initialCount={4}
                  emptyMessage="No groups met the backend's peer-median high-sales/low-margin rule for this filtered scope."
                />
              </div>
            </div>
          </section>

          <section aria-labelledby="anomalies-heading">
            <SectionHeading
              id="anomalies-heading"
              eyebrow="Anomaly detection"
              title="Order-level candidates for review"
              description="Transaction lines are first aggregated by distinct Order_ID. The transparent Tukey IQR method flags unusual values; it does not identify fraud or prove data errors."
              icon={AlertCircle}
            />
            <GlassCard className="mb-3 border-rose-500/20 bg-rose-500/5 p-3 sm:p-4">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-navy-200">
                  Anomaly candidates are statistical outliers for review—not confirmed fraud, mistakes, or explanations for business outcomes.
                </p>
              </div>
            </GlassCard>
            <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-2">
              {anomalyInsights.length ? anomalyInsights.map(item => (
                <InsightCard
                  key={item.id}
                  insight={item}
                  accent="rose"
                  anomalyCandidates={item.anomaly_candidates || []}
                />
              )) : (
                <div className="xl:col-span-2">
                  <EmptyState>
                    {noFilteredRows
                      ? 'Anomaly detection is not run on an empty filtered result.'
                      : 'IQR candidates require at least 20 distinct valid orders and available Sales and Profit values.'}
                  </EmptyState>
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="discount-heading">
            <SectionHeading
              id="discount-heading"
              eyebrow="Discount analysis"
              title="Observed discount buckets and associations"
              description="Bucket margins use aggregate Profit ÷ aggregate Sales. Correlations are observational and do not establish that discounts caused a change."
              icon={Percent}
            />
            <GlassCard className="mb-3 border-gold-500/20 bg-gold-500/5 p-3 sm:p-4">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-navy-200">
                  Discount-to-profit associations may reflect other differences in the observed transactions. Correlation does not establish causation or price elasticity.
                </p>
              </div>
            </GlassCard>

            {discountBuckets.length > 0 && (
              <GlassCard className="mb-3 min-w-0 p-3 sm:p-5">
                <h3 className="mb-2 text-sm font-semibold text-white">Sales by discount bucket</h3>
                <div className="h-64 min-w-0 sm:h-72">
                  <PlotlyChart
                    data={discountChartData}
                    loading={loading}
                    layout={{
                      xaxis: { automargin: true, tickfont: { size: 10 } },
                      yaxis: { tickprefix: '₹', tickformat: '.3s', gridcolor: 'rgba(30,41,59,0.45)' },
                      margin: { l: 58, r: 12, t: 12, b: 55 },
                    }}
                  />
                </div>
                <div className="mt-3 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                  {discountBuckets.map(item => (
                    <div key={item.id} className="min-w-0 rounded-lg border border-navy-800 bg-navy-950/40 p-3">
                      <p className="break-words text-[10px] font-semibold text-gold-200">
                        {item.evidence?.supporting_dimensions?.['Discount bucket'] || item.title}
                      </p>
                      <p className="mt-2 break-words text-[10px] text-navy-300">
                        Sales {formatValue(metricValue(item.evidence, 'sales'), 'currency')}
                      </p>
                      <p className="mt-1 break-words text-[10px] text-navy-300">
                        Weighted margin {formatValue(metricValue(item.evidence, 'weighted_profit_margin'), 'percent')}
                      </p>
                      <p className="mt-1 break-words text-[9px] text-navy-500">
                        {formatValue(metricValue(item.evidence, 'transaction_rows'), 'number')} transaction rows
                      </p>
                      <InsightEvidence evidence={item.evidence} />
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}

            <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
              {discountAssociations.map(item => (
                <InsightCard key={item.id} insight={item} accent="gold" />
              ))}
            </div>
            {!discountBuckets.length && !discountAssociations.length && (
              <EmptyState>
                {noFilteredRows
                  ? 'Discount analysis is unavailable for an empty filtered result.'
                  : 'Discount analysis is unavailable or there are not enough valid observations and variation under these filters.'}
              </EmptyState>
            )}
          </section>

          <section aria-labelledby="recommendations-heading">
            <SectionHeading
              id="recommendations-heading"
              eyebrow="Actionable business recommendations"
              title="Evidence-linked next steps"
              description="Priorities reflect explicit backend rules and observed evidence. No profit uplift or ROI is projected."
              icon={Lightbulb}
            />
            <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-2">
              {recommendations.length ? recommendations.map(item => {
                const related = item.supporting_insight_ids
                  .map(id => insightLookup.get(id))
                  .filter(Boolean);
                return (
                  <InsightCard
                    key={item.id}
                    insight={item}
                    priority={item.priority}
                    accent={item.priority === 'high' ? 'rose' : item.priority === 'medium' ? 'gold' : 'teal'}
                  >
                    <div className="mt-3 rounded-lg border border-navy-800 bg-navy-950/40 p-3">
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-navy-500">Priority rule</p>
                      <p className="mt-1 break-words text-[10px] leading-relaxed text-navy-300">{item.priority_rule}</p>
                      {related.length > 0 && (
                        <div className="mt-2 border-t border-navy-800 pt-2">
                          <p className="text-[9px] font-semibold uppercase tracking-wider text-navy-500">Supporting findings</p>
                          <ul className="mt-1 space-y-1">
                            {related.map(reference => (
                              <li key={reference.id}>
                                <a
                                  href={`#${anchorId(reference.id)}`}
                                  className="break-words text-[10px] text-teal-300 underline decoration-teal-500/40 underline-offset-2 hover:text-teal-100"
                                >
                                  {reference.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </InsightCard>
                );
              }) : (
                <div className="xl:col-span-2">
                  <EmptyState>
                    {noFilteredRows
                      ? 'No recommendations are generated for an empty filtered result.'
                      : 'No recommendation rule was met for the selected data. This does not imply that business risks are absent.'}
                  </EmptyState>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
