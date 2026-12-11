import React, { useState } from 'react';
import { School, ChevronDown, Check, Shield } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { ROLE_CONFIGS } from './roleConfigs';

/**
 * SchoolSelector Component
 *
 * Requirements:
 * - Allows users who belong to multiple schools to switch their active school context.
 * - Restricts selection strictly to the user's verified memberships.
 * - Changing the active school automatically updates the active role, the portal layout,
 *   and attaches the `x-school-id` header to subsequent tenant-scoped API requests.
 */
export const SchoolSelector = ({
  activeSchool,
  activeRole,
  memberships = [],
  onSwitchSchool,
  isPlatformAdmin = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // If user is a Platform Admin without school memberships or operating in platform scope
  if (isPlatformAdmin && (!activeSchool || memberships.length === 0)) {
    return (
      <div className={`flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 ${className}`}>
        <Shield className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200 truncate">
            Platform Operator
          </p>
          <p className="text-[10px] text-indigo-600 dark:text-indigo-400">
            System Administration Scope
          </p>
        </div>
      </div>
    );
  }

  // If user only belongs to 1 school, display clean read-only badge
  if (memberships.length <= 1) {
    const roleConfig = ROLE_CONFIGS[activeRole] || ROLE_CONFIGS.SCHOOL_ADMIN;
    return (
      <div className={`flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-white ${className}`}>
        <div className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 font-bold">
          <School className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-white truncate" title={activeSchool?.schoolName}>
            {activeSchool?.schoolName || 'Authorized Institution'}
          </p>
          <p className="text-[10px] text-slate-300 font-medium capitalize">
            {roleConfig.shortLabel}
          </p>
        </div>
      </div>
    );
  }

  // Multi-school user: Interactive dropdown selector
  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 text-white shadow-2xs transition-all text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        title="Switch institutional tenant context"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 font-bold">
            <School className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">
              {activeSchool?.schoolName || 'Select Institution'}
            </p>
            <p className="text-[10px] text-amber-300 font-medium">
              Click to switch institution
            </p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-300 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-50 p-1.5 max-h-64 overflow-y-auto">
            <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 mb-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Authorized Institutions ({memberships.length})
              </span>
            </div>
            <div className="space-y-1">
              {memberships.map((membership) => {
                const isSelected = activeSchool?.schoolId === membership.schoolId;
                const roleConfig = ROLE_CONFIGS[membership.role] || ROLE_CONFIGS.SCHOOL_ADMIN;

                return (
                  <button
                    key={membership.schoolId}
                    type="button"
                    onClick={() => {
                      onSwitchSchool(membership.schoolId);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold truncate">
                        {membership.schoolName}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: roleConfig.accentColor }}
                        />
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">
                          {roleConfig.shortLabel}
                        </span>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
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
