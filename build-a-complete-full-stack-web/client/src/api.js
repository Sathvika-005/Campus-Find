import axios from 'axios';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });
api.interceptors.request.use(config => { const token = localStorage.getItem('campusfind_token'); if (token) config.headers.Authorization = `Bearer ${token}`; return config; });
export const asset = (path) => path?.startsWith('http') ? path : `${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '')}${path || ''}`;
export function errorMessage(error) { return error.response?.data?.message || error.message || 'Something went wrong'; }
