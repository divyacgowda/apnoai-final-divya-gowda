import React from 'react';

/**
 * StatusBadge component for high-visibility operational statuses.
 */
export default function StatusBadge({
  variant = 'neutral', // 'emerald' | 'teal' | 'gold' | 'rose' | 'neutral'
  children,
  className = '',
  dot = true,
}) {
  const variants = {
    emerald: {
      bg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
      dot: 'bg-emerald-400',
    },
    teal: {
      bg: 'bg-teal-500/10 border-teal-500/30 text-teal-400',
      dot: 'bg-teal-400',
    },
    gold: {
      bg: 'bg-gold-500/10 border-gold-500/30 text-gold-300',
      dot: 'bg-gold-400 animate-pulse',
    },
    rose: {
      bg: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
      dot: 'bg-rose-400',
    },
    neutral: {
      bg: 'bg-navy-800/60 border-navy-700 text-navy-400',
      dot: 'bg-navy-400',
    },
  };

  const style = variants[variant] || variants.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium tracking-wide border ${style.bg} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />}
      {children}
    </span>
  );
}
