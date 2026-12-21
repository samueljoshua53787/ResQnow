const API_BASE_URL = '/api';

export const fetchApi = async (endpoint, options = {}) => {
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

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || 'API request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};
