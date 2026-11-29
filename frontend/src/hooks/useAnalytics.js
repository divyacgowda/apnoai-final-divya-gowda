import { useState, useCallback, useRef } from 'react';

const DEBOUNCE_MS = 300;

const DEFAULT_FILTERS = {
  start_date: null,
  end_date: null,
  regions: [],
  categories: [],
  customer_segments: [],
  payment_methods: [],
  products: [],
};

export default function useAnalytics(externalFilters = null, onExternalFilterChange = null, onExternalReset = null) {
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [internalFilters, setInternalFilters] = useState(DEFAULT_FILTERS);
  const filters = externalFilters || internalFilters;
  const debounceTimer = useRef(null);

  const fetchAnalytics = useCallback(async (session, currentFilters) => {
    if (!session?.session_id) return;

    setLoading(true);
    setError(null);

    try {
      const body = {
        start_date: currentFilters.start_date || null,
        end_date: currentFilters.end_date || null,
        regions: currentFilters.regions.length > 0 ? currentFilters.regions : null,
        categories: currentFilters.categories.length > 0 ? currentFilters.categories : null,
        customer_segments: currentFilters.customer_segments.length > 0 ? currentFilters.customer_segments : null,
        payment_methods: currentFilters.payment_methods?.length > 0 ? currentFilters.payment_methods : null,
        products: currentFilters.products?.length > 0 ? currentFilters.products : null,
      };

      const res = await fetch('/api/analytics/executive', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': session.session_id,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Analytics request failed: HTTP ${res.status}`);
      }

      const data = await res.json();
      setAnalyticsData(data);
    } catch (err) {
      setError(err.message || 'Failed to load analytics data');
      setAnalyticsData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const debouncedFetch = useCallback((session, newFilters) => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchAnalytics(session, newFilters);
    }, DEBOUNCE_MS);
  }, [fetchAnalytics]);

  const updateFilter = useCallback((session, key, value) => {
    const updated = { ...filters, [key]: value };
    if (onExternalFilterChange) {
      onExternalFilterChange(key, value);
    } else {
      setInternalFilters(updated);
    }
    debouncedFetch(session, updated);
  }, [debouncedFetch, filters, onExternalFilterChange]);

  const resetFilters = useCallback((session) => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (onExternalReset) {
      onExternalReset();
      fetchAnalytics(session, DEFAULT_FILTERS);
    } else {
      setInternalFilters(DEFAULT_FILTERS);
      fetchAnalytics(session, DEFAULT_FILTERS);
    }
  }, [fetchAnalytics, onExternalReset]);

  const hasActiveFilters = useCallback(() => {
    return (
      filters.start_date !== null ||
      filters.end_date !== null ||
      filters.regions.length > 0 ||
      filters.categories.length > 0 ||
      filters.customer_segments.length > 0 ||
      (filters.payment_methods?.length || 0) > 0 ||
      (filters.products?.length || 0) > 0
    );
  }, [filters]);

  return {
    analyticsData,
    loading,
    error,
    filters,
    fetchAnalytics,
    updateFilter,
    resetFilters,
    hasActiveFilters,
  };
}
