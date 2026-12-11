import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { authApi } from '../api/auth';
import { setActiveSchoolId, onSessionExpired } from '../api/client';
import { auth as firebaseAuth } from '../firebase';
import {
  signInWithEmailAndPassword as firebaseSignIn,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
} from 'firebase/auth';

/**
 * Authentication Context & Provider Abstraction
 *
 * Provider Selection:
 * - Default: 'nestjs' (VITE_AUTH_PROVIDER=nestjs)
 * - Temporary Rollback: 'firebase' (VITE_AUTH_PROVIDER=firebase)
 *
 * Security Guarantees:
 * - When 'nestjs' is active, authenticated identity and role permissions come
 *   EXCLUSIVELY from the verified NestJS backend.
 * - Access tokens remain strictly in JavaScript memory.
 * - Refresh cookies are managed automatically by the browser with HTTP-only security.
 */

const AuthContext = createContext(null);

const STORAGE_ACTIVE_SCHOOL_KEY = 'bizpilot_active_school_id';

export const AuthContextProvider = ({ children }) => {
  const provider = (import.meta.env?.VITE_AUTH_PROVIDER || 'nestjs').toLowerCase();

  const [user, setUser] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [activeSchool, setActiveSchool] = useState(null);
  const [activeRole, setActiveRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /**
   * Resolves school and role context from verified memberships array.
   */
  const resolveTenantContext = useCallback((userProfile, verifiedMemberships) => {
    if (!verifiedMemberships || verifiedMemberships.length === 0) {
      if (userProfile?.isPlatformAdmin) {
        setActiveSchool(null);
        setActiveRole('PLATFORM_ADMIN');
        setActiveSchoolId(null);
        return;
      }
      setActiveSchool(null);
      setActiveRole(null);
      setActiveSchoolId(null);
      return;
    }

    // Check if user previously had a selected school saved in localStorage
    let storedSchoolId = null;
    try {
      storedSchoolId = localStorage.getItem(STORAGE_ACTIVE_SCHOOL_KEY);
    } catch {
      // Ignore storage errors
    }

    const matchedMembership = storedSchoolId
      ? verifiedMemberships.find((m) => m.schoolId === storedSchoolId)
      : null;

    const selectedMembership = matchedMembership || verifiedMemberships[0];

    setActiveSchool({
      schoolId: selectedMembership.schoolId,
      schoolName: selectedMembership.schoolName,
    });
    setActiveRole(selectedMembership.role);
    setActiveSchoolId(selectedMembership.schoolId);

    try {
      localStorage.setItem(STORAGE_ACTIVE_SCHOOL_KEY, selectedMembership.schoolId);
    } catch {
      // Ignore storage errors
    }
  }, []);

  /**
   * Switch the active tenant/school context.
   * Can ONLY select from verified memberships.
   */
  const switchSchool = useCallback(
    (targetSchoolId) => {
      if (!memberships || memberships.length === 0) return;

      const targetMembership = memberships.find((m) => m.schoolId === targetSchoolId);
      if (!targetMembership) {
        console.warn(`Attempted to switch to unauthorized school ${targetSchoolId}`);
        return;
      }

      setActiveSchool({
        schoolId: targetMembership.schoolId,
        schoolName: targetMembership.schoolName,
      });
      setActiveRole(targetMembership.role);
      setActiveSchoolId(targetMembership.schoolId);

      try {
        localStorage.setItem(STORAGE_ACTIVE_SCHOOL_KEY, targetMembership.schoolId);
      } catch {
        // Ignore storage errors
      }
    },
    [memberships]
  );

  /**
   * Session restoration on application launch / mount.
   */
  const restoreSession = useCallback(async () => {
    if (provider === 'nestjs') {
      try {
        // 1. Silent token refresh using HTTP-only cookie
        await authApi.refresh();
        // 2. Retrieve verified user identity and active school memberships
        const meData = await authApi.getMe();
        setUser(meData.user);
        setMemberships(meData.memberships || []);
        resolveTenantContext(meData.user, meData.memberships || []);
        setError(null);
      } catch {
        // Unauthenticated or expired session
        setUser(null);
        setMemberships([]);
        setActiveSchool(null);
        setActiveRole(null);
        setActiveSchoolId(null);
      } finally {
        setLoading(false);
      }
    } else {
      // Firebase Rollback Provider
      const unsubscribe = firebaseOnAuthStateChanged(firebaseAuth, (currentUser) => {
        if (currentUser) {
          setUser({
            id: currentUser.uid,
            email: currentUser.email,
            fullName: currentUser.displayName || 'Authorized User',
            isActive: true,
          });
          setActiveRole('SCHOOL_ADMIN');
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return unsubscribe;
    }
  }, [provider, resolveTenantContext]);

  useEffect(() => {
    restoreSession();

    // Register session-expired callback
    const cleanupExpiredListener = onSessionExpired(() => {
      setUser(null);
      setMemberships([]);
      setActiveSchool(null);
      setActiveRole(null);
      setActiveSchoolId(null);
    });

    return () => {
      if (typeof cleanupExpiredListener === 'function') {
        cleanupExpiredListener();
      }
    };
  }, [restoreSession]);

  /**
   * Authenticate with email and password.
   */
  const login = useCallback(
    async (email, password) => {
      setError(null);
      setLoading(true);

      if (provider === 'nestjs') {
        try {
          await authApi.login({ email, password });
          const meData = await authApi.getMe();
          setUser(meData.user);
          setMemberships(meData.memberships || []);
          resolveTenantContext(meData.user, meData.memberships || []);
          return meData;
        } catch (err) {
          const msg = err?.data?.message || err.message || 'Invalid email or password';
          setError(msg);
          throw err;
        } finally {
          setLoading(false);
        }
      } else {
        // Firebase fallback
        try {
          const userCredential = await firebaseSignIn(firebaseAuth, email, password);
          setUser({
            id: userCredential.user.uid,
            email: userCredential.user.email,
            fullName: userCredential.user.displayName || 'User',
            isActive: true,
          });
          return userCredential;
        } catch (err) {
          setError(err.message);
          throw err;
        } finally {
          setLoading(false);
        }
      }
    },
    [provider, resolveTenantContext]
  );

  /**
   * Terminate current device session.
   */
  const logout = useCallback(async () => {
    setLoading(true);
    try {
      if (provider === 'nestjs') {
        await authApi.logout();
      } else {
        await firebaseSignOut(firebaseAuth);
      }
    } catch {
      // Suppress network errors during logout
    } finally {
      setUser(null);
      setMemberships([]);
      setActiveSchool(null);
      setActiveRole(null);
      setActiveSchoolId(null);
      setLoading(false);
    }
  }, [provider]);

  /**
   * Terminate all device sessions for the authenticated user.
   */
  const logoutAll = useCallback(async () => {
    setLoading(true);
    try {
      if (provider === 'nestjs') {
        await authApi.logoutAll();
      }
    } finally {
      setUser(null);
      setMemberships([]);
      setActiveSchool(null);
      setActiveRole(null);
      setActiveSchoolId(null);
      setLoading(false);
    }
  }, [provider]);

  /**
   * Helper to update user state locally when theme or profile updates occur.
   */
  const updateUserProfile = useCallback((updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : prev));
  }, []);

  const value = useMemo(
    () => ({
      provider,
      user,
      memberships,
      activeSchool,
      activeRole,
      switchSchool,
      login,
      logout,
      logoutAll,
      restoreSession,
      updateUserProfile,
      loading,
      error,
      clearError: () => setError(null),
      isAuthenticated: Boolean(user),
    }),
    [
      provider,
      user,
      memberships,
      activeSchool,
      activeRole,
      switchSchool,
      login,
      logout,
      logoutAll,
      restoreSession,
      updateUserProfile,
      loading,
      error,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthContextProvider');
  }
  return context;
};
