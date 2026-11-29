import React, { useEffect, useRef, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

/**
 * Formats a number in Indian lakh/crore style: ₹1,62,61,998
 */
function formatINR(value) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const absVal = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const str = Math.round(absVal).toString();
  // Indian number grouping
  if (str.length <= 3) return `${sign}₹${str}`;
  const last3 = str.slice(-3);
  const rest = str.slice(0, -3);
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}₹${grouped},${last3}`;
}

function formatPercent(value) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  return `${value.toFixed(2)}%`;
}

const COLOR_MAP = {
  teal: {
    border: 'border-l-teal-500',
    icon: 'text-teal-400',
    bg: 'bg-teal-500/10',
    glow: 'shadow-subtle-teal',
    text: 'text-teal-300',
  },
  emerald: {
    border: 'border-l-emerald-500',
    icon: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    glow: 'shadow-subtle-emerald',
    text: 'text-emerald-300',
  },
  gold: {
    border: 'border-l-gold-400',
    icon: 'text-gold-400',
    bg: 'bg-gold-400/10',
    glow: 'shadow-subtle-gold',
    text: 'text-gold-300',
  },
  rose: {
    border: 'border-l-rose-500',
    icon: 'text-rose-400',
    bg: 'bg-rose-500/10',
    glow: '',
    text: 'text-rose-300',
  },
};

export default function KPICard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'teal',
  format = 'currency',
  loading = false,
}) {
  const c = COLOR_MAP[color] || COLOR_MAP.teal;
  const numericValue =
    value !== null && value !== undefined && Number.isFinite(Number(value))
      ? Number(value)
      : null;
  const displayedValueRef = useRef(null);
  const animationFrameRef = useRef(null);
  const [displayedValue, setDisplayedValue] = useState(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mediaQuery) return undefined;

    const updatePreference = (event) => setPrefersReducedMotion(event.matches);
    mediaQuery.addEventListener?.('change', updatePreference);
    return () => mediaQuery.removeEventListener?.('change', updatePreference);
  }, []);

  useEffect(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (loading || numericValue === null) return undefined;

    if (prefersReducedMotion) {
      displayedValueRef.current = numericValue;
      setDisplayedValue(numericValue);
      return undefined;
    }

    const startValue = displayedValueRef.current ?? 0;
    if (startValue === numericValue) {
      displayedValueRef.current = numericValue;
      setDisplayedValue(numericValue);
      return undefined;
    }

    const duration = displayedValueRef.current === null ? 850 : 380;
    let startTime;
    const animate = (time) => {
      if (startTime === undefined) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const currentValue = startValue + (numericValue - startValue) * easedProgress;
      displayedValueRef.current = currentValue;
      setDisplayedValue(currentValue);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        animationFrameRef.current = null;
        displayedValueRef.current = numericValue;
        setDisplayedValue(numericValue);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [loading, numericValue, prefersReducedMotion]);

  const displayValue =
    numericValue === null
      ? format === 'percent'
        ? formatPercent(value)
        : format === 'number'
        ? (value !== null && value !== undefined ? value.toLocaleString('en-IN') : '—')
        : formatINR(value)
      : format === 'percent'
      ? formatPercent(prefersReducedMotion ? numericValue : displayedValue ?? 0)
      : format === 'number'
      ? Math.round(prefersReducedMotion ? numericValue : displayedValue ?? 0).toLocaleString('en-IN')
      : formatINR(prefersReducedMotion ? numericValue : displayedValue ?? 0);

  if (loading) {
    return (
      <div
        className={`kpi-card-enter kpi-card-interactive relative min-h-[8.25rem] bg-navy-900/70 backdrop-blur-sm border border-navy-800 border-l-4 ${c.border} rounded-xl p-5 overflow-hidden`}
        aria-busy="true"
        aria-label={`${title} loading`}
      >
        <div className="flex items-start justify-between mb-3">
          <div className="analytics-skeleton h-3 w-1/2 rounded" />
          {Icon && <div className="analytics-skeleton h-8 w-8 rounded-lg" />}
        </div>
        <div className="analytics-skeleton h-7 w-3/4 rounded mb-2" />
        <div className="analytics-skeleton h-2.5 w-2/3 rounded" />
      </div>
    );
  }

  return (
    <div className={`kpi-card-enter kpi-card-interactive relative bg-navy-900/70 backdrop-blur-sm border border-navy-800 border-l-4 ${c.border} rounded-xl p-5 overflow-hidden`}>
      {/* Top row: title + icon */}
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold text-navy-400 uppercase tracking-wider leading-tight">{title}</p>
        {Icon && (
          <div className={`p-2 rounded-lg ${c.bg}`}>
            <Icon className={`w-4 h-4 ${c.icon}`} />
          </div>
        )}
      </div>

      {/* Main value */}
      <p className={`text-2xl font-bold tracking-tight ${c.text} mb-1`}>{displayValue}</p>

      {/* Subtitle */}
      {subtitle && (
        <p className="text-xs text-navy-500 mt-1 leading-snug">{subtitle}</p>
      )}
    </div>
  );
}
