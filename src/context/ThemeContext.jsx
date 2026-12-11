import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { usersApi } from '../api/users';

/**
 * Theme Context & Persistence System
 *
 * Requirements:
 * - Both Light and Dark themes supported across all surfaces.
 * - Global user preference: follows the user across devices upon authentication.
 * - Synchronous local initialization from localStorage prevents flash of unstyled theme.
 * - If backend user.themePreference exists, applies it upon authentication.
 * - If backend is null but local choice exists, synchronizes local choice to backend.
 * - If neither exists, triggers ThemePromptModal.
 * - Never silently defaults without user choice.
 */

const ThemeContext = createContext({
  theme: null,
  isThemeModalOpen: false,
  syncStatus: 'LOCAL_PERSISTED', // 'LOCAL_PERSISTED' | 'SYNCED' | 'SYNC_ERROR'
  setTheme: () => {},
  toggleTheme: () => {},
  openThemeModal: () => {},
  closeThemeModal: () => {},
});

const STORAGE_KEY = 'bizpilot_theme_preference';

export const ThemeProvider = ({ children }) => {
  const { user, updateUserProfile } = useAuth();

  // 1. Synchronous initialization from localStorage prevents theme flash
  const [theme, setThemeState] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'LIGHT' || stored === 'DARK') {
        return stored;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  });

  const [isThemeModalOpen, setIsThemeModalOpen] = useState(theme === null);
  const [syncStatus, setSyncStatus] = useState('LOCAL_PERSISTED');
  const initialSyncAttempted = useRef(false);

  // 2. Synchronize DOM classes and attributes whenever theme state updates
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'DARK') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else if (theme === 'LIGHT') {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    } else {
      root.classList.remove('dark');
      root.removeAttribute('data-theme');
    }
  }, [theme]);

  // 3. Bidirectional theme sync with authenticated user account
  useEffect(() => {
    if (!user) {
      initialSyncAttempted.current = false;
      return;
    }

    // Run synchronization once per authenticated session
    if (initialSyncAttempted.current) {
      return;
    }
    initialSyncAttempted.current = true;

    const backendTheme = user.themePreference;

    if (backendTheme === 'LIGHT' || backendTheme === 'DARK') {
      // Backend has saved preference: adopt it
      queueMicrotask(() => {
        setThemeState(backendTheme);
        setIsThemeModalOpen(false);
        setSyncStatus('SYNCED');
      });
      try {
        localStorage.setItem(STORAGE_KEY, backendTheme);
      } catch {
        // Ignore storage errors
      }
    } else if (theme === 'LIGHT' || theme === 'DARK') {
      // Backend is null, but user has made a local choice: synchronize local choice to backend
      usersApi
        .updateTheme(theme)
        .then(() => {
          setSyncStatus('SYNCED');
          if (updateUserProfile) {
            updateUserProfile({ themePreference: theme });
          }
        })
        .catch(() => {
          setSyncStatus('LOCAL_PERSISTED');
        });
    } else {
      // Neither backend nor local choice exists: prompt the user
      queueMicrotask(() => {
        setIsThemeModalOpen(true);
      });
    }
  }, [user, theme, updateUserProfile]);

  /**
   * Set theme preference locally and synchronize with backend if authenticated.
   */
  const setTheme = useCallback(
    async (newTheme) => {
      if (newTheme !== 'LIGHT' && newTheme !== 'DARK') return;

      // Immediately apply locally (zero lag)
      setThemeState(newTheme);
      setIsThemeModalOpen(false);
      try {
        localStorage.setItem(STORAGE_KEY, newTheme);
      } catch {
        // Ignore storage errors
      }

      // Synchronize with backend if authenticated
      if (user) {
        try {
          await usersApi.updateTheme(newTheme);
          setSyncStatus('SYNCED');
          if (updateUserProfile) {
            updateUserProfile({ themePreference: newTheme });
          }
        } catch {
          // Keep local selection even if backend request fails
          setSyncStatus('LOCAL_PERSISTED');
        }
      } else {
        setSyncStatus('LOCAL_PERSISTED');
      }
    },
    [user, updateUserProfile]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme = theme === 'DARK' ? 'LIGHT' : 'DARK';
    setTheme(nextTheme);
  }, [theme, setTheme]);

  const openThemeModal = useCallback(() => setIsThemeModalOpen(true), []);

  const closeThemeModal = useCallback(() => {
    if (theme !== null) {
      setIsThemeModalOpen(false);
    }
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isThemeModalOpen,
        syncStatus,
        setTheme,
        toggleTheme,
        openThemeModal,
        closeThemeModal,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
