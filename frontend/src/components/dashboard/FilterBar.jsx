import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, X, SlidersHorizontal, RotateCcw } from 'lucide-react';

function MultiSelectDropdown({ label, options = [], selected = [], onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggle = (val) => {
    if (selected.includes(val)) {
      onChange(selected.filter(v => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const count = selected.length;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap
          ${count > 0
            ? 'border-teal-500/50 bg-teal-500/10 text-teal-300'
            : 'border-navy-700 bg-navy-900 text-navy-300 hover:border-navy-600'
          }`}
      >
        <span>{label}</span>
        {count > 0 && (
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-teal-500 text-[color:var(--theme-on-accent)] text-[10px] font-bold">
            {count}
          </span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full mt-1.5 left-0 z-50 bg-navy-900 border border-navy-700 rounded-lg shadow-glass-card min-w-[160px] py-1 overflow-hidden">
          {options.length === 0 ? (
            <p className="px-3 py-2 text-xs text-navy-500">No options available</p>
          ) : (
            options.map(opt => (
              <button
                key={opt}
                onClick={() => toggle(opt)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left transition-colors
                  ${selected.includes(opt) ? 'bg-teal-500/10 text-teal-300' : 'text-navy-300 hover:bg-navy-800'}`}
              >
                <span className={`w-3.5 h-3.5 rounded flex-shrink-0 border ${selected.includes(opt) ? 'bg-teal-500 border-teal-500' : 'border-navy-600'}`} />
                {opt}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function FilterBar({
  filters,
  filterMetadata,
  availablePaymentMethods = [],
  availableProducts = [],
  onUpdateFilter,
  onReset,
  loading = false,
}) {
  const availableRegions = filterMetadata?.available_regions || [];
  const availableCategories = filterMetadata?.available_categories || [];
  const availableSegments = filterMetadata?.available_segments || [];
  const availablePayments = availablePaymentMethods;
  const minDate = filterMetadata?.min_date_available || '';
  const maxDate = filterMetadata?.max_date_available || '';

  const hasActive =
    filters.start_date ||
    filters.end_date ||
    filters.regions.length > 0 ||
    filters.categories.length > 0 ||
    filters.customer_segments.length > 0 ||
    (filters.payment_methods?.length || 0) > 0 ||
    (filters.products?.length || 0) > 0;

  // Active chips for display
  const chips = [
    ...(filters.start_date ? [{ key: 'start_date', label: `From: ${filters.start_date}`, clear: () => onUpdateFilter('start_date', null) }] : []),
    ...(filters.end_date ? [{ key: 'end_date', label: `To: ${filters.end_date}`, clear: () => onUpdateFilter('end_date', null) }] : []),
    ...filters.regions.map(r => ({ key: `r-${r}`, label: `Region: ${r}`, clear: () => onUpdateFilter('regions', filters.regions.filter(x => x !== r)) })),
    ...filters.categories.map(c => ({ key: `c-${c}`, label: `Category: ${c}`, clear: () => onUpdateFilter('categories', filters.categories.filter(x => x !== c)) })),
    ...filters.customer_segments.map(s => ({ key: `s-${s}`, label: `Segment: ${s}`, clear: () => onUpdateFilter('customer_segments', filters.customer_segments.filter(x => x !== s)) })),
    ...(filters.payment_methods || []).map(p => ({ key: `p-${p}`, label: `Payment: ${p}`, clear: () => onUpdateFilter('payment_methods', filters.payment_methods.filter(x => x !== p)) })),
    ...(filters.products || []).map(p => ({ key: `pr-${p}`, label: `Product: ${p}`, clear: () => onUpdateFilter('products', filters.products.filter(x => x !== p)) })),
  ];

  return (
    <div className="bg-navy-900/60 border border-navy-800 rounded-xl p-4 space-y-3">
      {/* Top row: filter controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 mr-1">
          <SlidersHorizontal className="w-3.5 h-3.5 text-teal-400" />
          <span className="text-xs font-semibold text-navy-400 uppercase tracking-wider">Filters</span>
        </div>

        {/* Date Range */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <input
            type="date"
            value={filters.start_date || ''}
            min={minDate}
            max={filters.end_date || maxDate}
            onChange={e => onUpdateFilter('start_date', e.target.value || null)}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg bg-navy-900 border border-navy-700 text-navy-300 text-xs focus:outline-none focus:border-teal-500/50 transition-colors disabled:opacity-50"
            title="Start date"
          />
          <span className="text-navy-600 text-xs">—</span>
          <input
            type="date"
            value={filters.end_date || ''}
            min={filters.start_date || minDate}
            max={maxDate}
            onChange={e => onUpdateFilter('end_date', e.target.value || null)}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg bg-navy-900 border border-navy-700 text-navy-300 text-xs focus:outline-none focus:border-teal-500/50 transition-colors disabled:opacity-50"
            title="End date"
          />
        </div>

        {/* Multi-selects */}
        <MultiSelectDropdown
          label="Region"
          options={availableRegions}
          selected={filters.regions}
          onChange={val => onUpdateFilter('regions', val)}
        />
        <MultiSelectDropdown
          label="Category"
          options={availableCategories}
          selected={filters.categories}
          onChange={val => onUpdateFilter('categories', val)}
        />
        <MultiSelectDropdown
          label="Segment"
          options={availableSegments}
          selected={filters.customer_segments}
          onChange={val => onUpdateFilter('customer_segments', val)}
        />
        {availablePayments.length > 0 && (
          <MultiSelectDropdown
            label="Payment"
            options={availablePayments}
            selected={filters.payment_methods || []}
            onChange={val => onUpdateFilter('payment_methods', val)}
          />
        )}
        {availableProducts.length > 0 && (
          <MultiSelectDropdown
            label="Product"
            options={availableProducts}
            selected={filters.products || []}
            onChange={val => onUpdateFilter('products', val)}
          />
        )}

        {/* Reset button */}
        {hasActive && (
          <button
            onClick={onReset}
            disabled={loading}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium hover:bg-rose-500/20 transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            Reset All
          </button>
        )}
      </div>

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map(chip => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-300 text-[11px] font-medium"
            >
              {chip.label}
              <button
                onClick={chip.clear}
                className="ml-0.5 hover:text-white transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
