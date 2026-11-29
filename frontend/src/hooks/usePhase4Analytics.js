import { useCallback, useEffect, useRef, useState } from 'react';

const DEBOUNCE_MS = 300;

export default function usePhase4Analytics(endpoint, session, filters) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const timer = useRef(null);
  const requestSequence = useRef(0);

  const fetchData = useCallback(async (currentFilters = filters) => {
    if (!session?.session_id) return;

    const sequence = ++requestSequence.current;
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

      const res = await fetch(endpoint, {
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

      const responseData = await res.json();
      if (sequence === requestSequence.current) setData(responseData);
    } catch (err) {
      if (sequence === requestSequence.current) {
        setError(err.message || 'Failed to load analytics data');
        setData(null);
      }
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [endpoint, session?.session_id, filters]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchData(filters), DEBOUNCE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [filters, fetchData]);

  return { data, loading, error, refresh: () => fetchData(filters) };
}
