import axios from 'axios';

let currentCsrfToken = '';

export function setCsrfToken(token) {
  currentCsrfToken = token || '';
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15000
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method) && currentCsrfToken) {
    config.headers['X-CSRF-Token'] = currentCsrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (status === 401 && code === 'UNAUTHENTICATED') {
      window.dispatchEvent(new CustomEvent('mcm-unauthenticated'));
    }
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred';
    return Promise.reject(new Error(message));
  }
);

export default api;
