import React from 'react';

export const StatCard = ({
  title,
  value,
  icon: Icon,
  color = 'bg-blue-600',
  accentColor,
  trend,
  subtitle,
  variant = 'default', // 'default' | 'solid'
  className = '',
}) => {
  if (variant === 'solid') {
    return (
      <div
        className={`p-5 rounded-2xl text-white shadow-xs flex items-center justify-between transition-transform hover:-translate-y-0.5 ${color} ${className}`}
      >
        <div>
          <p className="text-white/80 text-xs font-semibold uppercase tracking-wider mb-1">
            {title}
          </p>
          <h3 className="text-2xl font-black tracking-tight">{value}</h3>
          {subtitle && <p className="text-white/80 text-xs mt-1">{subtitle}</p>}
          {trend && (
            <p className="text-xs font-semibold mt-2 text-white/90">
              {trend}
            </p>
          )}
        </div>
        {Icon && (
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
            <Icon size={24} className="text-white" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800 flex items-center justify-between transition-all hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 ${className}`}
    >
      <div>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">
          {title}
        </p>
        <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {value}
        </h3>
        {subtitle && (
          <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">
            {subtitle}
          </p>
        )}
        {trend && (
          <p
            className={`text-xs font-semibold mt-1.5 ${
              trend.includes('+')
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {trend}
          </p>
        )}
      </div>

      {Icon && (
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            accentColor ? '' : color
          }`}
          style={accentColor ? { backgroundColor: `${accentColor}15`, color: accentColor } : undefined}
        >
          <Icon size={22} className={accentColor ? '' : 'text-white'} />
        </div>
      )}
    </div>
  );
};

export default StatCard;
