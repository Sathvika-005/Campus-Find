import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({ baseURL, timeout: 25000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campusfind_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const hasToken = Boolean(localStorage.getItem('campusfind_token'));

    // Expired/invalid sessions should not leave the UI looking logged in.
    if (status === 401 && hasToken && !/\/auth\/(login|register)/.test(url)) {
      localStorage.removeItem('campusfind_token');
      window.dispatchEvent(new Event('campusfind:auth-expired'));
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  }
);

export const asset = (path) =>
  path?.startsWith('http') ? path : `${baseURL.replace(/\/api\/?$/, '')}${path || ''}`;

export function errorMessage(error) {
  return error.response?.data?.message || error.message || 'Something went wrong';
}
