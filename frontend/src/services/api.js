import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Interceptor: ajoute automatiquement le header Authorization si un token est présent
api.interceptors.request.use(
  (config) => {
    try {
      const token = (typeof window !== 'undefined' && (localStorage.getItem('token') || sessionStorage.getItem('token'))) || null;
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
        console.log('[API] Request to', config.url, 'with token:', token.substring(0, 20) + '...');
      } else {
        console.warn('[API] Request to', config.url, 'WITHOUT token');
      }
    } catch (e) {
      console.error('[API] Error in interceptor:', e);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de réponse pour logger les erreurs
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.error('[API] 401 Unauthorized:', error.response?.data);
    }
    return Promise.reject(error);
  }
);

export default api;