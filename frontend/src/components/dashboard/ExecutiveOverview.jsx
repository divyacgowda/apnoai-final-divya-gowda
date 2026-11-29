import React, { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, Database, FileBarChart2 } from 'lucide-react';
import GlassCard from '../common/GlassCard';
import KPICard from './KPICard';
import FilterBar from './FilterBar';
import MonthlySalesChart from './charts/MonthlySalesChart';
import CategorySalesChart from './charts/CategorySalesChart';
import RegionProfitChart from './charts/RegionProfitChart';
import SegmentChart from './charts/SegmentChart';
import useAnalytics from '../../hooks/useAnalytics';

import {
  IndianRupee,
  TrendingUp,
  ShoppingCart,
  Percent,
  Layers,
} from 'lucide-react';

export default function ExecutiveOverview({
  activeSession,
  datasetProfile,
  filters: externalFilters,
  onFilterChange,
  onResetFilters,
}) {
  const {
    analyticsData,
    loading,
    error,
    filters,
    fetchAnalytics,
    updateFilter,
    resetFilters,
  } = useAnalytics(externalFilters, onFilterChange, onResetFilters);

  // Cross-filter state: selected items from chart clicks
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [selectedSegment, setSelectedSegment] = useState(null);

  // Initial load on mount (or when session changes)
  useEffect(() => {
    if (activeSession?.session_id) {
      fetchAnalytics(activeSession, filters);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession?.session_id]);

  const handleUpdateFilter = (key, value) => {
    updateFilter(activeSession, key, value);
  };

  const handleResetFilters = () => {
    setSelectedCategory(null);
    setSelectedRegion(null);
    setSelectedSegment(null);
    resetFilters(activeSession);
  };

  // Cross-filter: clicking a category updates the category filter
  const handleCategoryClick = (cat) => {
    setSelectedCategory(cat);
    const newCategories = cat ? [cat] : [];
    updateFilter(activeSession, 'categories', newCategories);
  };

  const handleRegionClick = (region) => {
    setSelectedRegion(region);
    const newRegions = region ? [region] : [];
    updateFilter(activeSession, 'regions', newRegions);
  };

  const handleSegmentClick = (segment) => {
    setSelectedSegment(segment);
    const newSegments = segment ? [segment] : [];
    updateFilter(activeSession, 'customer_segments', newSegments);
  };

  // Keep cross-filter state in sync with the filter state
  useEffect(() => {
    if (filters.categories.length === 0) setSelectedCategory(null);
    if (filters.regions.length === 0) setSelectedRegion(null);
    if (filters.customer_segments.length === 0) setSelectedSegment(null);
  }, [filters]);

  const kpi = analyticsData?.kpis;
  const isLoading = loading || !analyticsData;
  const filterMeta = analyticsData?.filter_metadata;
  const monthlyData = analyticsData?.monthly_trend || [];
  const categoryData = analyticsData?.sales_by_category || [];
  const regionData = analyticsData?.profit_by_region || [];
  const segmentData = analyticsData?.segment_performance || [];

  const filteredRows = analyticsData?.kpis?.total_orders ?? null;
  const totalRows = datasetProfile?.row_count ?? null;

  // ---- Render: Error State ----
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <GlassCard className="p-8 max-w-md text-center border-rose-500/30">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
          <h3 className="text-white font-semibold mb-2">Analytics Unavailable</h3>
          <p className="text-navy-400 text-sm mb-5">{error}</p>
          <button
            onClick={() => fetchAnalytics(activeSession, filters)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-300 text-sm hover:bg-teal-500/20 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dataset status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2 text-xs text-navy-400">
          <Database className="w-3.5 h-3.5 text-teal-400" />
          <span className="font-medium text-navy-300">{datasetProfile?.filename || 'Dataset'}</span>
          {totalRows && (
            <span className="text-navy-500">
              {filteredRows !== null
                ? `${filteredRows.toLocaleString('en-IN')} of ${totalRows.toLocaleString('en-IN')} orders shown`
                : `${totalRows.toLocaleString('en-IN')} total orders`}
            </span>
          )}
          {filterMeta?.max_date_available && (
            <span className="text-navy-600 hidden sm:inline">
              • Data through {filterMeta.max_date_available}
            </span>
          )}
        </div>
        <button
          onClick={() => fetchAnalytics(activeSession, filters)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-700 hover:border-navy-600 text-navy-300 text-xs transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 text-teal-400 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filter Bar */}
      <FilterBar
        filters={filters}
        filterMetadata={filterMeta}
        availablePaymentMethods={filterMeta?.available_payment_methods || []}
        availableProducts={filterMeta?.available_products || []}
        onUpdateFilter={handleUpdateFilter}
        onReset={handleResetFilters}
        loading={isLoading}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KPICard
          title="Total Sales"
          value={kpi?.total_sales}
          subtitle="Gross revenue across all orders"
          icon={IndianRupee}
          color="teal"
          format="currency"
          loading={isLoading}
        />
        <KPICard
          title="Total Profit"
          value={kpi?.total_profit}
          subtitle="Net profit after discounts"
          icon={TrendingUp}
          color="emerald"
          format="currency"
          loading={isLoading}
        />
        <KPICard
          title="Total Orders"
          value={kpi?.total_orders}
          subtitle="Distinct order count"
          icon={ShoppingCart}
          color="gold"
          format="number"
          loading={isLoading}
        />
        <KPICard
          title="Profit Margin"
          value={kpi?.overall_profit_margin}
          subtitle="Weighted: Σ Profit / Σ Sales"
          icon={Percent}
          color="teal"
          format="percent"
          loading={isLoading}
        />
        <KPICard
          title="Avg Order Value"
          value={kpi?.average_order_value}
          subtitle="Sales ÷ Distinct orders"
          icon={Layers}
          color="gold"
          format="currency"
          loading={isLoading}
        />
      </div>

      {/* Empty result state */}
      {!isLoading && analyticsData && kpi?.total_orders === 0 && (
        <GlassCard className="p-10 text-center">
          <FileBarChart2 className="w-10 h-10 text-navy-600 mx-auto mb-3" />
          <p className="text-navy-400 text-sm">No data matches the current filters.</p>
          <button
            onClick={handleResetFilters}
            className="mt-4 text-teal-400 text-xs hover:underline"
          >
            Clear all filters
          </button>
        </GlassCard>
      )}

      {/* Charts Grid */}
      {(isLoading || analyticsData) && (kpi?.total_orders ?? 1) > 0 && (
        <div className="space-y-5">
          {/* Row 1: Monthly Trend — full width */}
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Monthly Sales & Profit Trend</h3>
                <p className="text-xs text-navy-500 mt-0.5">Sales (teal fill) vs. Profit (emerald dashed)</p>
              </div>
            </div>
            <div className="h-64">
              <MonthlySalesChart data={monthlyData} loading={isLoading} />
            </div>
          </GlassCard>

          {/* Row 2: Category + Region side by side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <GlassCard className="p-5">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Sales by Category</h3>
                <p className="text-xs text-navy-500 mt-0.5">Click a bar to cross-filter all metrics</p>
              </div>
              <div className="h-56">
                <CategorySalesChart
                  data={categoryData}
                  selectedCategory={selectedCategory}
                  onCategoryClick={handleCategoryClick}
                  loading={isLoading}
                />
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Profit by Region</h3>
                <p className="text-xs text-navy-500 mt-0.5">Click a bar to cross-filter — green: profit, red: loss</p>
              </div>
              <div className="h-56">
                <RegionProfitChart
                  data={regionData}
                  selectedRegion={selectedRegion}
                  onRegionClick={handleRegionClick}
                  loading={isLoading}
                />
              </div>
            </GlassCard>
          </div>

          {/* Row 3: Segment Donut */}
          <GlassCard className="p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-white">Customer Segment Performance</h3>
              <p className="text-xs text-navy-500 mt-0.5">Sales share by segment — click to cross-filter</p>
            </div>
            <div className="h-64">
              <SegmentChart
                data={segmentData}
                selectedSegment={selectedSegment}
                onSegmentClick={handleSegmentClick}
                loading={isLoading}
              />
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
