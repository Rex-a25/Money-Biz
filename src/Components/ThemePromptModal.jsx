import React, { useState } from 'react';
import { Sun, Moon, Check, Sparkles, Monitor } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const ThemePromptModal = () => {
  const { theme, isThemeModalOpen, setTheme, closeThemeModal } = useTheme();
  const [selected, setSelected] = useState(theme || 'LIGHT');

  if (!isThemeModalOpen) return null;

  const handleConfirm = () => {
    setTheme(selected);
  };

  const isFirstTime = theme === null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm transition-opacity"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white dark:bg-slate-900 p-6 md:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 transition-all">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 mb-3 border border-blue-100 dark:border-blue-900/50">
            <Monitor className="w-6 h-6" />
          </div>
          <h2
            id="theme-modal-title"
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            {isFirstTime ? 'Choose your interface theme' : 'Select theme preference'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isFirstTime
              ? 'Please select your preferred appearance to configure your workspace. You can change this at any time in settings.'
              : 'Switch your active theme across all BizPilot portals.'}
          </p>
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          {/* Light Theme Card */}
          <button
            type="button"
            onClick={() => setSelected('LIGHT')}
            className={`group relative flex flex-col items-center p-5 rounded-xl border-2 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
              selected === 'LIGHT'
                ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
            }`}
          >
            <div className="w-full flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg bg-amber-100 text-amber-700 border border-amber-200">
                <Sun className="w-5 h-5" />
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                  selected === 'LIGHT'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {selected === 'LIGHT' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
            </div>
            <div className="w-full">
              <span className="block font-semibold text-slate-900 dark:text-white">
                Light Mode
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                High clarity, clean borders, optimized for bright daylight environments.
              </span>
            </div>
          </button>

          {/* Dark Theme Card */}
          <button
            type="button"
            onClick={() => setSelected('DARK')}
            className={`group relative flex flex-col items-center p-5 rounded-xl border-2 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
              selected === 'DARK'
                ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-sm'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
            }`}
          >
            <div className="w-full flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg bg-indigo-900/60 text-indigo-300 border border-indigo-700/60">
                <Moon className="w-5 h-5" />
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                  selected === 'DARK'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {selected === 'DARK' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
            </div>
            <div className="w-full">
              <span className="block font-semibold text-slate-900 dark:text-white">
                Dark Mode
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                Deep rich charcoal slate, reduced eye fatigue, optimized for low light.
              </span>
            </div>
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          {!isFirstTime && (
            <button
              type="button"
              onClick={closeThemeModal}
              className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            {isFirstTime ? 'Confirm Preference' : 'Apply Theme'}
          </button>
        </div>
      </div>
    </div>
  );
};
