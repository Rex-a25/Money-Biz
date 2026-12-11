import React, { useState } from 'react';
import { ChevronDown, Check, Wrench } from 'lucide-react';
import { ROLE_CONFIGS } from './roleConfigs';

/**
 * RoleSwitcher is strictly a DEVELOPMENT-ONLY preview tool.
 * It is completely stripped in production builds (returns null).
 * It only alters local layout previews and NEVER changes authenticated user roles
 * or grants access to protected backend resources.
 */
export const RoleSwitcher = ({ currentRole, onRoleChange, className = '' }) => {
  const [isOpen, setIsOpen] = useState(false);

  // Hard guard: Strip completely in production builds
  if (!import.meta.env.DEV) {
    return null;
  }

  const activeConfig = ROLE_CONFIGS[currentRole] || ROLE_CONFIGS.SCHOOL_ADMIN;

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-dashed border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/40 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        title="[DEV ONLY] Role Layout Preview Switcher. Does not modify backend permissions."
      >
        <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: activeConfig.accentColor }}
        />
        <span className="hidden sm:inline font-semibold">Preview: {activeConfig.shortLabel}</span>
        <span className="sm:hidden font-semibold">{activeConfig.key.split('_')[0]}</span>
        <ChevronDown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-1.5 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-50 p-2 transition-all">
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Wrench className="w-3 h-3" />
                  Dev Layout Preview
                </p>
                <span className="text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded font-mono font-semibold">
                  DEV ONLY
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                Inspect UI layouts across roles. Does not alter authenticated user identity or backend permissions.
              </p>
            </div>
            <div className="py-1 space-y-0.5">
              {Object.values(ROLE_CONFIGS).map((config) => {
                const isSelected = currentRole === config.key;
                return (
                  <button
                    key={config.key}
                    type="button"
                    onClick={() => {
                      onRoleChange(config.key);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
                      isSelected
                        ? `${config.accentLightBgClass} ${config.accentClass} font-semibold`
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: config.accentColor }}
                      />
                      <span>{config.label}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
