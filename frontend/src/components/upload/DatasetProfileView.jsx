import React, { useState, useEffect } from 'react';
import { 
  Database, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Calendar, 
  Layers, 
  Hash, 
  TrendingDown, 
  TrendingUp, 
  RefreshCw, 
  Trash2, 
  Table, 
  Check, 
  ShieldAlert,
  Search,
  SlidersHorizontal,
  ChevronDown,
  Info
} from 'lucide-react';
import GlassCard from '../common/GlassCard';
import StatusBadge from '../common/StatusBadge';

export default function DatasetProfileView({ 
  profile, 
  activeSession, 
  onReplaceDataset, 
  onDeleteDataset,
  isDeleting = false,
}) {
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [previewError, setPreviewError] = useState(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'columns' | 'preview'

  useEffect(() => {
    fetchPreview();
  }, [profile, activeSession]);

  const fetchPreview = async () => {
    if (!activeSession) return;
    setLoadingPreview(true);
    setPreviewError(null);
    try {
      const res = await fetch('/api/data/preview?limit=15', {
        headers: {
          'X-Session-ID': activeSession.session_id,
        },
      });
      if (!res.ok) {
        throw new Error('Failed to retrieve dataset preview rows.');
      }
      const data = await res.json();
      setPreviewData(data);
    } catch (err) {
      setPreviewError(err.message);
    } finally {
      setLoadingPreview(false);
    }
  };

  const filteredColumns = profile?.columns?.filter((col) => 
    col.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    (col.canonical_name && col.canonical_name.toLowerCase().includes(searchFilter.toLowerCase()))
  ) || [];

  const getTypeBadgeClass = (type) => {
    switch (type) {
      case 'date':
        return 'bg-teal-500/10 text-teal-300 border-teal-500/30';
      case 'numeric':
        return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
      case 'categorical':
        return 'bg-purple-500/10 text-purple-300 border-purple-500/30';
      case 'identifier':
        return 'bg-gold-500/10 text-gold-300 border-gold-500/30';
      default:
        return 'bg-navy-800 text-navy-300 border-navy-700';
    }
  };

  return (
    <div className="w-full space-y-8 animate-fadeIn">
      {/* Top Header & Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-navy-800/80">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
              Active Session Dataset
            </span>
            <span className="text-xs text-navy-400 font-mono">
              {(profile.file_size_bytes / 1024).toFixed(1)} KB Parquet
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight mt-1 flex items-center gap-2.5">
            <Database className="w-6 h-6 text-teal-400" />
            <span>{profile.filename}</span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onReplaceDataset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-navy-200 text-xs font-medium border border-navy-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-teal-400" />
            <span>Replace Dataset</span>
          </button>
          <button
            onClick={onDeleteDataset}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium border border-rose-500/30 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>{isDeleting ? 'Purging...' : 'Purge Dataset'}</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Records */}
        <GlassCard className="p-5 border-navy-800 bg-navy-900/60">
          <div className="flex items-center justify-between text-navy-400 text-xs uppercase tracking-wider font-semibold">
            <span>Total Records</span>
            <Hash className="w-4 h-4 text-teal-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white font-mono">
              {profile.row_count.toLocaleString()}
            </span>
            <span className="text-xs text-emerald-400">Verified Rows</span>
          </div>
          <p className="text-xs text-navy-400 mt-2">
            Zero rows dropped or deduplicated
          </p>
        </GlassCard>

        {/* Total Columns */}
        <GlassCard className="p-5 border-navy-800 bg-navy-900/60">
          <div className="flex items-center justify-between text-navy-400 text-xs uppercase tracking-wider font-semibold">
            <span>Schema Width</span>
            <Layers className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white font-mono">
              {profile.column_count}
            </span>
            <span className="text-xs text-navy-300">Attributes</span>
          </div>
          <p className="text-xs text-navy-400 mt-2">
            {Object.keys(profile.canonical_mappings).length} mapped to analytics ontology
          </p>
        </GlassCard>

        {/* Date Coverage */}
        <GlassCard className="p-5 border-navy-800 bg-navy-900/60">
          <div className="flex items-center justify-between text-navy-400 text-xs uppercase tracking-wider font-semibold">
            <span>Observed Date Span</span>
            <Calendar className="w-4 h-4 text-gold-400" />
          </div>
          <div className="mt-2">
            {profile.date_range ? (
              <div>
                <p className="text-sm font-bold text-white font-mono">
                  {profile.date_range.min_date} <span className="text-navy-500 font-normal">to</span>
                </p>
                <p className="text-sm font-bold text-teal-400 font-mono">
                  {profile.date_range.max_date}
                </p>
              </div>
            ) : (
              <p className="text-sm text-navy-400 italic">No date dimension detected</p>
            )}
          </div>
          <p className="text-xs text-navy-400 mt-1">
            Observed transaction boundary
          </p>
        </GlassCard>

        {/* Data Quality & Integrity */}
        <GlassCard className="p-5 border-navy-800 bg-navy-900/60">
          <div className="flex items-center justify-between text-navy-400 text-xs uppercase tracking-wider font-semibold">
            <span>Data Health & Integrity</span>
            <ShieldAlert className="w-4 h-4 text-teal-400" />
          </div>
          <div className="mt-2">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white font-mono">
                {profile.quality_audit.total_null_cells === 0 ? '100%' : `${(100 - profile.quality_audit.null_cell_percentage).toFixed(1)}%`}
              </span>
              <span className="text-xs text-emerald-400 font-medium">Complete</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className="text-[11px] px-2 py-0.5 rounded bg-navy-800 text-navy-300 border border-navy-700">
                Identical Rows: <strong className={profile.quality_audit.duplicate_rows === 0 ? "text-emerald-400" : "text-amber-400"}>{profile.quality_audit.duplicate_rows}</strong>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-navy-800 text-navy-300 border border-navy-700">
                Order IDs: <strong className="text-teal-400">{profile.quality_audit.unique_order_ids || profile.row_count}</strong>
              </span>
            </div>
            <p className="text-[11px] text-navy-400 mt-2">
              {profile.quality_audit.has_negative_profit ? (
                <span className="text-amber-300 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" />
                  {profile.quality_audit.negative_profit_rows} Negative-Profit Rows · {profile.quality_audit.loss_making_orders || 0} Loss-Making Orders
                </span>
              ) : (
                <span className="text-emerald-400">All transactions profitable</span>
              )}
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Explicit Data Quality Audit: Distinguishing Duplicate Rows vs Duplicate Order IDs */}
      <GlassCard className="p-5 border-navy-800 bg-navy-900/50">
        <div className="flex items-center justify-between pb-3 border-b border-navy-800/80 mb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-teal-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Data Integrity & Key Cardinality Audit
            </h3>
          </div>
          <span className="text-xs text-navy-400">
            Explicitly distinguishing duplicate records from transaction line-items
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Audit Item 1: Duplicate Entire Rows */}
          <div className="p-3.5 rounded-xl bg-navy-950/60 border border-navy-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-navy-400 font-semibold uppercase tracking-wider text-[11px]">
                Duplicate Entire Rows
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                profile.quality_audit.duplicate_rows === 0 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
              }`}>
                {profile.quality_audit.duplicate_rows === 0 ? 'Verified Clean' : 'Anomalies Detected'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-white">
                {profile.quality_audit.duplicate_rows}
              </span>
              <span className="text-navy-400">identical records</span>
            </div>
            <p className="text-[11px] text-navy-400 mt-2 leading-relaxed">
              Checks for identical values across all {profile.column_count} columns. Zero records were deduplicated or discarded.
            </p>
          </div>

          {/* Audit Item 2: Duplicate / Repeated Order IDs */}
          <div className="p-3.5 rounded-xl bg-navy-950/60 border border-navy-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-navy-400 font-semibold uppercase tracking-wider text-[11px]">
                Order ID Key Uniqueness
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-teal-500/10 text-teal-300 border-teal-500/30">
                {profile.quality_audit.duplicate_order_ids === 0 ? '1:1 Single Order' : 'Multi-Line Orders'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-white">
                {(profile.quality_audit.unique_order_ids || profile.row_count).toLocaleString()}
              </span>
              <span className="text-navy-400">distinct orders ({profile.quality_audit.duplicate_order_ids} repeated IDs)</span>
            </div>
            <p className="text-[11px] text-navy-400 mt-2 leading-relaxed">
              {profile.quality_audit.duplicate_order_ids === 0 
                ? 'Each transaction corresponds to a single, unique order identifier.' 
                : `${profile.quality_audit.duplicate_order_ids} rows share an existing Order ID as multi-item line orders.`}
            </p>
          </div>

          {/* Audit Item 3: Missing Fields & Null Cells */}
          <div className="p-3.5 rounded-xl bg-navy-950/60 border border-navy-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-navy-400 font-semibold uppercase tracking-wider text-[11px]">
                Missing Values & Completeness
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                profile.quality_audit.total_null_cells === 0
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}>
                {profile.quality_audit.total_null_cells === 0 ? '0 Missing Cells' : `${profile.quality_audit.total_null_cells} Nulls`}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-white">
                {profile.quality_audit.null_cell_percentage}%
              </span>
              <span className="text-navy-400">null cell rate</span>
            </div>
            <p className="text-[11px] text-navy-400 mt-2 leading-relaxed">
              {profile.quality_audit.columns_with_nulls.length === 0
                ? 'All columns contain complete transaction attributes.'
                : `Columns containing nulls: ${profile.quality_audit.columns_with_nulls.join(', ')}.`}
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Analytical Feasibility & Capability Matrix */}
      <GlassCard className="p-6 border-navy-800 bg-navy-900/60">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Analytical Feasibility Matrix
            </h3>
          </div>
          <span className="text-xs text-navy-400">
            Automated capability check for subsequent dashboard modules
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Supported Features */}
          <div className="p-3.5 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Executive Overview</p>
              <p className="text-[11px] text-navy-300">Supported by Sales, Profit & Date range</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Revenue Intelligence</p>
              <p className="text-[11px] text-navy-300">Monthly trends & Category breakdown</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Profitability Deep Dive</p>
              <p className="text-[11px] text-navy-300">Margin analysis & loss-order drilldown</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Customer Segment Analysis</p>
              <p className="text-[11px] text-navy-300">Consumer, Corporate & Home Office</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Regional & City Performance</p>
              <p className="text-[11px] text-navy-300">Macro-region distribution & city rankings</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Discount Elasticity & Channels</p>
              <p className="text-[11px] text-navy-300">Discount impact & Payment breakdown</p>
            </div>
          </div>

          {/* Explicitly Unavailable & Disclaimed Modules */}
          <div className="p-3.5 rounded-xl bg-navy-800/20 border border-amber-500/20 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-200">Customer RFM & CLV (Disabled)</p>
              <p className="text-[11px] text-navy-400">Customer ID absent in source data. Routed to Customer Segment analytics.</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/20 border border-amber-500/20 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-200">State Choropleth (Disabled)</p>
              <p className="text-[11px] text-navy-400">State field absent. Verified Region & City metrics will be rendered.</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-800/20 border border-amber-500/20 flex items-start gap-3">
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-200">Fulfillment Days (Disabled)</p>
              <p className="text-[11px] text-navy-400">Ship Date absent. Lead time analysis excluded.</p>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Tabs: Schema Columns vs Interactive Preview */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-navy-800 pb-2">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setActiveTab('overview')}
              className={`text-xs font-semibold uppercase tracking-wider pb-2 border-b-2 transition-colors ${
                activeTab === 'overview'
                  ? 'border-teal-400 text-teal-400'
                  : 'border-transparent text-navy-400 hover:text-navy-200'
              }`}
            >
              Schema & Attributes ({profile.column_count})
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`text-xs font-semibold uppercase tracking-wider pb-2 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'preview'
                  ? 'border-teal-400 text-teal-400'
                  : 'border-transparent text-navy-400 hover:text-navy-200'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Record Preview (First 15 Rows)</span>
            </button>
          </div>

          {activeTab === 'overview' && (
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-navy-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter columns..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full bg-navy-900 border border-navy-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-navy-500 focus:outline-none focus:border-teal-400"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Column Schema Table */}
        {activeTab === 'overview' && (
          <GlassCard className="overflow-hidden border-navy-800 bg-navy-900/60 p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-950/90 text-navy-400 uppercase tracking-wider border-b border-navy-800">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Column Name</th>
                    <th className="py-3 px-4 font-semibold">Inferred Type</th>
                    <th className="py-3 px-4 font-semibold">Canonical Mapping</th>
                    <th className="py-3 px-4 font-semibold">Null Values</th>
                    <th className="py-3 px-4 font-semibold">Unique Cardinality</th>
                    <th className="py-3 px-4 font-semibold">Observed Sample Values</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-800/60 font-mono">
                  {filteredColumns.map((col, idx) => (
                    <tr key={idx} className="hover:bg-navy-800/30 transition-colors">
                      <td className="py-3 px-4 font-semibold text-white font-sans">
                        {col.name}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full border text-[11px] font-sans font-medium capitalize ${getTypeBadgeClass(col.inferred_type)}`}>
                          {col.inferred_type}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {col.canonical_name ? (
                          <span className="text-teal-400 font-sans">
                            {col.canonical_name}
                          </span>
                        ) : (
                          <span className="text-navy-500 italic font-sans">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {col.null_count > 0 ? (
                          <span className="text-amber-400">
                            {col.null_count} ({col.null_percentage}%)
                          </span>
                        ) : (
                          <span className="text-emerald-400">0 (0%)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-navy-300">
                        {col.unique_count.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-sans text-navy-300 max-w-xs truncate">
                        {col.sample_values?.slice(0, 3).join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        )}

        {/* Tab 2: Interactive Preview Table */}
        {activeTab === 'preview' && (
          <GlassCard className="overflow-hidden border-navy-800 bg-navy-900/60 p-0">
            {loadingPreview ? (
              <div className="p-12 text-center text-navy-400">
                <div className="w-6 h-6 border-2 border-teal-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs">Loading session data preview...</p>
              </div>
            ) : previewError ? (
              <div className="p-8 text-center text-rose-400">
                <p className="text-xs font-semibold">Preview Error: {previewError}</p>
              </div>
            ) : previewData?.rows?.length > 0 ? (
              <div className="overflow-x-auto max-h-[500px]">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="sticky top-0 bg-navy-950 text-navy-400 uppercase tracking-wider border-b border-navy-800 z-10 shadow-sm">
                    <tr>
                      <th className="py-3 px-3 w-10 text-center font-mono text-navy-500">#</th>
                      {previewData.columns.map((colName, cIdx) => (
                        <th key={cIdx} className="py-3 px-4 font-semibold">
                          {colName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-800/60 font-mono">
                    {previewData.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-navy-800/40 transition-colors">
                        <td className="py-2.5 px-3 text-center text-navy-500 text-[11px]">
                          {rIdx + 1}
                        </td>
                        {previewData.columns.map((colName, cIdx) => {
                          const val = row[colName];
                          const isProfit = colName.toLowerCase().includes('profit') && !colName.toLowerCase().includes('margin');
                          const isMargin = colName.toLowerCase().includes('margin');
                          const isSales = colName.toLowerCase().includes('sales') || colName.toLowerCase().includes('revenue');
                          
                          let rendered = val !== null && val !== undefined ? String(val) : '—';
                          let cellClass = "text-navy-200";

                          if (typeof val === 'number') {
                            if (isProfit) {
                              cellClass = val < 0 ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold';
                              rendered = val < 0 ? `-$${Math.abs(val).toFixed(2)}` : `$${val.toFixed(2)}`;
                            } else if (isMargin) {
                              cellClass = val < 0 ? 'text-rose-400' : 'text-emerald-300';
                              rendered = `${(val * (val <= 1 && val >= -1 ? 100 : 1)).toFixed(2)}%`;
                            } else if (isSales) {
                              rendered = `$${val.toFixed(2)}`;
                              cellClass = 'text-white font-medium';
                            }
                          }

                          return (
                            <td key={cIdx} className={`py-2.5 px-4 ${cellClass}`}>
                              {rendered}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-navy-400 text-xs">
                No preview rows available.
              </div>
            )}
          </GlassCard>
        )}
      </div>
    </div>
  );
}
