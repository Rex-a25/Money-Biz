import React, { useState } from 'react';
import { X, Sun, Moon, User, Shield, Check, Monitor, LogOut, Loader2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

export const SettingsModal = ({
  isOpen,
  onClose,
  userProfile,
  activeRole,
  onLogoutAll,
}) => {
  const { theme, setTheme, openThemeModal, syncStatus } = useTheme();
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  if (!isOpen) return null;

  const handleLogoutAll = async () => {
    if (!onLogoutAll) return;
    setLoggingOutAll(true);
    try {
      await onLogoutAll();
    } finally {
      setLoggingOutAll(false);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 transition-all">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-white"
              >
                Account Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personal preferences, security sessions, and profile
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="py-5 space-y-6 max-h-[70vh] overflow-y-auto pr-1">
          {/* Identity Info */}
          <div>
            <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3">
              Identity & Role
            </h3>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {userProfile?.name || userProfile?.fullName || 'Authorized Member'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {userProfile?.email || 'authenticated-user@bizpilot.app'}
                </p>
              </div>
              <Badge role={activeRole}>
                <Shield className="w-3 h-3" />
                {activeRole ? activeRole.replace('_', ' ') : 'MEMBER'}
              </Badge>
            </div>
          </div>

          {/* Theme Preference Setting */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Interface Appearance
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openThemeModal();
                }}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                <Monitor className="w-3 h-3" />
                Theme chooser
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('LIGHT')}
                className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition-all ${
                  theme === 'LIGHT'
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 text-slate-900 dark:text-white font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span className="text-sm">Light Mode</span>
                </div>
                {theme === 'LIGHT' && <Check className="w-4 h-4 text-blue-600" />}
              </button>

              <button
                type="button"
                onClick={() => setTheme('DARK')}
                className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition-all ${
                  theme === 'DARK'
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 text-slate-900 dark:text-white font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Moon className="w-4 h-4 text-indigo-400" />
                  <span className="text-sm">Dark Mode</span>
                </div>
                {theme === 'DARK' && <Check className="w-4 h-4 text-blue-600" />}
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Storage Status:{' '}
                <strong className="text-slate-700 dark:text-slate-300">
                  {syncStatus === 'SYNCED' ? 'Database & Browser Storage' : 'Browser Storage'}
                </strong>
              </span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Account Synchronized
              </span>
            </div>
          </div>

          {/* Multi-Device Session Security */}
          <div>
            <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3">
              Session & Security
            </h3>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Multi-Device Sessions
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sign out of all phones, tablets, and computers.
                  </p>
                </div>
                {onLogoutAll && (
                  <Button
                    variant="outline"
                    onClick={handleLogoutAll}
                    disabled={loggingOutAll}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-900/60"
                  >
                    {loggingOutAll ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogOut className="w-3.5 h-3.5 mr-1" />
                    )}
                    <span>Sign Out All Devices</span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};
