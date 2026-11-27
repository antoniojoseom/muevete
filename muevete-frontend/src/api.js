import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const TOKEN_KEY = 'muevete_token';

export const setAuthToken = (token) => {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
};

export const getAuthToken = () => sessionStorage.getItem(TOKEN_KEY);

export const clearAuthToken = () => {
  sessionStorage.removeItem(TOKEN_KEY);
};

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Si el token caducó o el servidor se reinició y lo rechaza (401), forzamos login de nuevo
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      clearAuthToken();
      window.dispatchEvent(new Event('muevete:sesion-expirada'));
    }
    return Promise.reject(error);
  }
);

export default api;