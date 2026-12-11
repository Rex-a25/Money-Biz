import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export const ThemeToggle = ({ className = '' }) => {
  const { theme, toggleTheme, openThemeModal } = useTheme();

  return (
    <button
      type="button"
      onClick={() => (theme === null ? openThemeModal() : toggleTheme())}
      aria-label={`Switch to ${theme === 'DARK' ? 'Light' : 'Dark'} mode`}
      title={`Active theme: ${theme || 'Unselected'}. Click to toggle.`}
      className={`relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${className}`}
    >
      {theme === 'DARK' ? (
        <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-slate-700 dark:text-slate-300 transition-transform hover:-rotate-12" />
      )}
    </button>
  );
};
