import React from 'react';

export default function ProgressBar({ value = 0, label, showPercentage = true, size = 'md', color = 'brand' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));

  const heightClass = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-3',
  }[size];

  const barColor = {
    brand: 'bg-brand-600',
    emerald: 'bg-emerald-500',
    navy: 'bg-navy-800',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  }[color] || 'bg-brand-600';

  return (
    <div className="w-full">
      {(label || showPercentage) && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
          <span className="text-slate-600">{label || ''}</span>
          {showPercentage && <span className="text-slate-900">{clamped}%</span>}
        </div>
      )}
      <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${heightClass}`}>
        <div
          className={`${heightClass} rounded-full transition-all duration-500 ease-out ${barColor}`}
          style={{ width: `${clamped}%` }}
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
}
