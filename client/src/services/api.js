import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('opspilot_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      const hadToken = Boolean(localStorage.getItem('opspilot_token'));
      if (hadToken) {
        localStorage.removeItem('opspilot_token');
        localStorage.removeItem('opspilot_user');
        window.dispatchEvent(new CustomEvent('opspilot:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
