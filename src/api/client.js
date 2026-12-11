/**
 * BizPilot API Client
 *
 * Security & Architecture:
 * - Access tokens are held exclusively in JavaScript memory (never written to localStorage/sessionStorage).
 * - Refresh tokens are handled strictly by the browser via HTTP-only cookies (`credentials: 'include'`).
 * - Multi-tab single-flight refresh coordination uses Web Locks API with BroadcastChannel synchronization.
 * - Automatic 401 recovery retries failed requests at most once after successful refresh.
 * - Tenant context is automatically propagated via the `x-school-id` header when an active school is selected.
 */

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// In-memory token storage (Strict Security Requirement)
let memoryAccessToken = null;
let memoryActiveSchoolId = null;

// Callbacks for auth state changes
const authStateListeners = new Set();
let sessionExpiredHandler = null;

// Multi-tab coordination channel
let broadcastChannel = null;
if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
  try {
    broadcastChannel = new BroadcastChannel('bizpilot_auth_coordination');
    broadcastChannel.onmessage = (event) => {
      if (event.data?.type === 'TOKEN_REFRESHED' && event.data.accessToken) {
        memoryAccessToken = event.data.accessToken;
        notifyAuthStateChange(memoryAccessToken);
      } else if (event.data?.type === 'SESSION_EXPIRED') {
        memoryAccessToken = null;
        if (sessionExpiredHandler) {
          sessionExpiredHandler();
        }
      }
    };
  } catch {
    // Ignore channel creation errors in restricted environments
  }
}

export function getAccessToken() {
  return memoryAccessToken;
}

export function setAccessToken(token) {
  memoryAccessToken = token;
  notifyAuthStateChange(token);
  if (broadcastChannel && token) {
    try {
      broadcastChannel.postMessage({ type: 'TOKEN_REFRESHED', accessToken: token });
    } catch {
      // Ignore broadcast errors
    }
  }
}

export function clearAccessToken() {
  memoryAccessToken = null;
  notifyAuthStateChange(null);
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: 'SESSION_EXPIRED' });
    } catch {
      // Ignore broadcast errors
    }
  }
}

export function getActiveSchoolId() {
  return memoryActiveSchoolId;
}

export function setActiveSchoolId(schoolId) {
  memoryActiveSchoolId = schoolId || null;
}

export function onSessionExpired(handler) {
  sessionExpiredHandler = handler;
}

export function addAuthStateListener(listener) {
  authStateListeners.add(listener);
  return () => authStateListeners.delete(listener);
}

function notifyAuthStateChange(token) {
  for (const listener of authStateListeners) {
    try {
      listener(token);
    } catch {
      // Suppress listener errors
    }
  }
}

export function getApiBaseUrl() {
  const envUrl = import.meta.env?.VITE_API_BASE_URL;
  if (envUrl) {
    return envUrl.replace(/\/$/, '');
  }
  // Temporary Cloudflare demo configuration: route via Vite proxy
  return '';
}

// Single-flight refresh state inside the current tab
let currentRefreshPromise = null;

/**
 * Coordinated Refresh: Executes single-flight rotation across tabs.
 * Uses Web Locks API where supported, or in-memory mutex.
 */
export async function executeCoordinatedRefresh() {
  // If this tab already has a refresh underway, reuse it
  if (currentRefreshPromise) {
    return currentRefreshPromise;
  }

  currentRefreshPromise = (async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return await navigator.locks.request(
          'bizpilot_token_rotation_lock',
          { mode: 'exclusive' },
          async () => {
            return await performHttpRefresh();
          }
        );
      } else {
        // Fallback for environments without Web Locks API
        return await performHttpRefresh();
      }
    } finally {
      currentRefreshPromise = null;
    }
  })();

  return currentRefreshPromise;
}

async function performHttpRefresh() {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}/auth/refresh`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'include', // Includes HTTP-only refresh token cookie
  });

  if (!response.ok) {
    let errorData = null;
    try {
      errorData = await response.json();
    } catch {
      // Ignore parse failure
    }
    clearAccessToken();
    if (sessionExpiredHandler) {
      sessionExpiredHandler();
    }
    throw new ApiError(
      errorData?.message || 'Session expired or invalid refresh token',
      response.status,
      errorData
    );
  }

  const data = await response.json();
  if (data?.accessToken) {
    setAccessToken(data.accessToken);
    return data.accessToken;
  }

  throw new ApiError('Invalid refresh response from server', response.status, data);
}

/**
 * Core HTTP Request Function
 */
export async function apiFetch(endpoint, options = {}) {
  const {
    method = 'GET',
    headers = {},
    body = null,
    skipAuth = false,
    _retry = false,
    ...restOptions
  } = options;

  const baseUrl = getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${normalizedEndpoint}`;

  const requestHeaders = new Headers(headers);

  // Default content type to JSON if body is an object
  if (body && !(body instanceof FormData) && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }
  if (!requestHeaders.has('Accept')) {
    requestHeaders.set('Accept', 'application/json');
  }

  // Attach in-memory access token unless explicitly skipped
  if (!skipAuth && memoryAccessToken) {
    requestHeaders.set('Authorization', `Bearer ${memoryAccessToken}`);
  }

  // Attach active school tenant context if set
  if (memoryActiveSchoolId && !requestHeaders.has('x-school-id')) {
    requestHeaders.set('x-school-id', memoryActiveSchoolId);
  }

  const config = {
    method,
    headers: requestHeaders,
    credentials: 'include', // Always send HTTP-only cookies (refresh token, etc.)
    body: body && typeof body === 'object' && !(body instanceof FormData) ? JSON.stringify(body) : body,
    ...restOptions,
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch (netError) {
    throw new ApiError(
      'Network connection error. Please verify backend connectivity.',
      0,
      { originalError: netError.message }
    );
  }

  // 401 Unauthorized handling: Single retry with automated token refresh
  if (response.status === 401 && !skipAuth && !_retry && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/refresh')) {
    try {
      const newToken = await executeCoordinatedRefresh();
      if (newToken) {
        // Retry the original failed request once with the fresh token
        return await apiFetch(endpoint, {
          ...options,
          _retry: true,
        });
      }
    } catch {
      // Refresh failed — clear token and return 401
      clearAccessToken();
      throw new ApiError('Session expired. Please sign in again.', 401);
    }
  }

  // Parse response
  let responseData = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    try {
      responseData = await response.json();
    } catch {
      responseData = null;
    }
  } else {
    try {
      responseData = await response.text();
    } catch {
      responseData = null;
    }
  }

  if (!response.ok) {
    const errorMessage =
      (typeof responseData === 'object' && responseData?.message)
        ? (Array.isArray(responseData.message) ? responseData.message.join(', ') : responseData.message)
        : (typeof responseData === 'string' && responseData ? responseData : `Request failed with status ${response.status}`);

    throw new ApiError(errorMessage, response.status, responseData);
  }

  return responseData;
}

// Convenience Methods
export const api = {
  get: (endpoint, options) => apiFetch(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options) => apiFetch(endpoint, { ...options, method: 'POST', body }),
  patch: (endpoint, body, options) => apiFetch(endpoint, { ...options, method: 'PATCH', body }),
  put: (endpoint, body, options) => apiFetch(endpoint, { ...options, method: 'PUT', body }),
  delete: (endpoint, options) => apiFetch(endpoint, { ...options, method: 'DELETE' }),
};
