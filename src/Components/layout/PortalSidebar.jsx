import React from 'react';
import { LogOut, X, GraduationCap, ChevronRight } from 'lucide-react';
import { ROLE_CONFIGS } from './roleConfigs';
import { SchoolSelector } from './SchoolSelector';

export const PortalSidebar = ({
  currentRole = 'SCHOOL_ADMIN',
  activePage = 'overview',
  onSelectPage,
  isOpen = false,
  onClose,
  onLogout,
  schoolName = 'Apex Academy Lagos',
  activeSchool,
  memberships = [],
  onSwitchSchool,
  isPlatformAdmin = false,
}) => {
  const roleConfig = ROLE_CONFIGS[currentRole] || ROLE_CONFIGS.SCHOOL_ADMIN;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs md:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container (Akkhor Midnight Navy) */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 w-72 md:w-64 bg-[#0c1c36] dark:bg-[#071120] text-slate-200 border-r border-[#15294a] dark:border-slate-800/80 flex flex-col transition-transform duration-300 ease-in-out transform shadow-2xl md:shadow-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Akkhor-style Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#182f54] dark:border-slate-800/80 bg-[#09162c] dark:bg-[#050d1a]">
          <div className="flex items-center gap-3">
            {/* Golden Akkhor Brand Emblem */}
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-sm shadow-sm shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black tracking-tight text-white">
                  Biz<span className="text-amber-400">Pilot</span>
                </span>
              </div>
              <span className="block text-[10px] uppercase font-bold tracking-widest text-slate-400">
                School OS
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tenant Scope / Multi-School Selector (Akkhor Dark Card) */}
        <div className="p-3 border-b border-[#182f54] dark:border-slate-800/60 bg-[#0a1830]/80">
          <SchoolSelector
            activeSchool={activeSchool || { schoolName }}
            activeRole={currentRole}
            memberships={memberships}
            onSwitchSchool={onSwitchSchool}
            isPlatformAdmin={isPlatformAdmin}
          />
        </div>

        {/* Role Navigation Links (Akkhor Nav Style) */}
        <nav
          aria-label="Portal Navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5 scrollbar-thin"
        >
          <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400/80">
            {roleConfig.label}
          </div>

          {roleConfig.navigation.map((item) => {
            const isActive = activePage === item.id;
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPage(item.id);
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all relative ${
                  isActive
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-slate-950' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-slate-950 shrink-0" />}
              </button>
            );
          })}
        </nav>

        {/* Footer Area: Role Pill & Logout */}
        <div className="p-3 border-t border-[#182f54] dark:border-slate-800/80 bg-[#09162c] dark:bg-[#050d1a] space-y-2">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-500/20 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
