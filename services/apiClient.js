/**
 * API Client Wrapper for POS Website Application
 * Handles dynamic network Host IP resolution (e.g., http://localhost:5000/api or NEXT_PUBLIC_API_BASE_URL)
 */

let cachedBaseUrl = null;

/**
 * Resolve the API Base URL dynamically from localStorage, env, or default
 */
export function getApiBaseUrl() {
  if (cachedBaseUrl) return cachedBaseUrl;

  if (typeof window !== 'undefined') {
    if (window.localStorage) {
      const stored = window.localStorage.getItem('pos_api_base_url');
      if (stored) {
        cachedBaseUrl = stored;
        return cachedBaseUrl;
      }
    }

    // Automatically use current origin on any live domain (e.g. https://testing.baznivo.com/api)
    if (window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      cachedBaseUrl = `${window.location.origin}/api`;
      return cachedBaseUrl;
    }
  }

  const envUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  cachedBaseUrl = envUrl || 'http://localhost:5000/api';
  return cachedBaseUrl;
}

/**
 * Update and persist new API Base URL
 */
export function setApiBaseUrl(newUrl) {
  let formattedUrl = newUrl.trim();
  if (!/^https?:\/\//i.test(formattedUrl)) {
    formattedUrl = `http://${formattedUrl}`;
  }
  formattedUrl = formattedUrl.replace(/\/+$/, '');

  cachedBaseUrl = formattedUrl;

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('pos_api_base_url', formattedUrl);
  }

  return formattedUrl;
}

/**
 * Internal core request handler
 */
async function request(endpoint, options = {}) {
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  let authHeaders = {};
  if (typeof window !== 'undefined') {
    try {
      const savedUser =
        (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('pos_current_user') : null) ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem('pos_current_user') : null);
      if (savedUser) {
        const u = JSON.parse(savedUser);
        if (u && u.id) {
          authHeaders['x-user-id'] = u.id;
          authHeaders['x-user-role'] = u.role || 'Admin';
          authHeaders['x-user-email'] = u.email || '';
        }
      }
    } catch (e) {}
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...authHeaders,
    ...(options.headers || {}),
  };

  const config = {
    ...options,
    headers,
  };

  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    config.body = JSON.stringify(options.body);
  }

  try {
    const response = await fetch(url, config);

    // Handle no-content responses
    if (response.status === 204) return null;

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 403 && data?.trialExpired && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pos_trial_expired', { detail: data }));
      }
      const error = new Error(data.error || data.message || `HTTP error! status: ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    console.error(`API Request Error [${options.method || 'GET'} ${url}]:`, error.message);
    throw error;
  }
}

const apiClient = {
  getApiBaseUrl,
  setApiBaseUrl,

  get: (endpoint, options = {}) => request(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options = {}) => request(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options = {}) => request(endpoint, { ...options, method: 'PUT', body }),
  patch: (endpoint, body, options = {}) => request(endpoint, { ...options, method: 'PATCH', body }),
  delete: (endpoint, options = {}) => request(endpoint, { ...options, method: 'DELETE' }),
};

export default apiClient;
