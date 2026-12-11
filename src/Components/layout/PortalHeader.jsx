import React from 'react';
import { Menu, Settings, Bell, Search, GraduationCap } from 'lucide-react';
import { ThemeToggle } from '../ui/ThemeToggle';
import { RoleSwitcher } from './RoleSwitcher';
import { ROLE_CONFIGS } from './roleConfigs';
import { Badge } from '../ui/Badge';

export const PortalHeader = ({
  currentRole,
  onRoleChange,
  onToggleSidebar,
  onOpenSettings,
  activePageTitle,
  userName = 'Member',
  userEmail = 'user@bizpilot.app',
}) => {
  const roleConfig = ROLE_CONFIGS[currentRole] || ROLE_CONFIGS.SCHOOL_ADMIN;

  const userInitials =
    userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0].toUpperCase())
      .join('') || 'U';

  return (
    <header className="h-16 px-4 md:px-8 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between transition-colors shadow-2xs">
      {/* Left: Mobile Toggle & Page Title with Breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
          className="md:hidden p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 hidden sm:inline">
              Portal
            </span>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              {activePageTitle}
            </h1>
          </div>
        </div>
      </div>

      {/* Center: Akkhor-style Search Input */}
      <div className="hidden lg:flex items-center flex-1 max-w-sm mx-6">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search students, classes, records..."
            aria-label="Global quick search"
            className="w-full pl-9.5 pr-4 py-1.5 text-xs bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-blue-500 dark:focus:border-blue-400 rounded-full text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 transition-all"
          />
        </div>
      </div>

      {/* Right Controls: Role Preview, Notification Bell, Theme Toggle, Settings, User Info */}
      <div className="flex items-center gap-2 sm:gap-3">
        {import.meta.env.DEV ? (
          <RoleSwitcher currentRole={currentRole} onRoleChange={onRoleChange} />
        ) : (
          <Badge role={currentRole} className="font-semibold text-xs py-1">
            {roleConfig.shortLabel}
          </Badge>
        )}

        {/* Akkhor-style Notification Bell with badge */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="Notifications & School Alerts"
          aria-label="Notifications"
          className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white font-bold text-[9px] flex items-center justify-center ring-2 ring-white dark:ring-slate-900 animate-pulse">
            3
          </span>
        </button>

        {/* Theme Toggle Button */}
        <ThemeToggle />

        {/* Settings Button */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open account settings"
          title="Account settings & theme"
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* User Identity Chip (Akkhor style) */}
        <div
          onClick={onOpenSettings}
          title={`${userName} (${userEmail})`}
          className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs text-white shadow-2xs shrink-0"
            style={{ backgroundColor: roleConfig.accentColor }}
          >
            {userInitials}
          </div>
          <div className="hidden xl:block text-left leading-tight pr-1">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-[120px]">
              {userName}
            </span>
            <span className="block text-[10px] font-medium text-slate-400 truncate">
              {roleConfig.shortLabel}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
