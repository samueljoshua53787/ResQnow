import { handleStaticDemoApi, isStaticDemoMode } from './staticDemoApi';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const fetchApi = async (endpoint, options = {}) => {
  if (isStaticDemoMode()) {
    return await handleStaticDemoApi(endpoint, options);
  }

  // Support tab-isolated tokens so simultaneous tabs do not collide
  const token =
    sessionStorage.getItem('resqnow_access_token') ||
    localStorage.getItem('resqnow_access_token') ||
    'demo_token';

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...options.headers
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });
  } catch {
    throw new Error('Cannot reach backend server (make sure the backend is running on port 5001).');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const fallbackMessage =
      response.status >= 500 && !data.message
        ? 'Cannot reach backend server (make sure the backend is running on port 5001).'
        : 'API request failed';
    const error = new Error(data.message || fallbackMessage);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};
