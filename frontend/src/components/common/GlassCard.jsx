import React from 'react';

/**
 * Premium GlassCard container component.
 * Features subtle frosted backdrop blur, thin top-light border,
 * and optional hover elevation.
 */
export default function GlassCard({
  children,
  className = '',
  interactive = false,
  highlight = 'none', // 'none' | 'emerald' | 'teal' | 'gold' | 'rose'
  onClick,
}) {
  const highlightStyles = {
    none: '',
    emerald: 'border-emerald-500/30 hover:border-emerald-500/50',
    teal: 'border-teal-500/30 hover:border-teal-500/50',
    gold: 'border-gold-500/30 hover:border-gold-500/50',
    rose: 'border-rose-500/30 hover:border-rose-500/50',
  };

  const baseClasses = interactive
    ? 'glass-card-interactive cursor-pointer'
    : 'glass-surface';

  return (
    <div
      onClick={onClick}
      className={`glass-panel-enter glass-panel rounded-xl p-5 shadow-glass-card transition-all duration-200 ${baseClasses} ${highlightStyles[highlight]} ${className}`}
    >
      {children}
    </div>
  );
}
