// ==============================================================================
// ARCHIVO: api.js
// QUÉ HACE: Cliente HTTP centralizado con Axios: gestiona la URL base de la API,
//           inyecta el token JWT (sessionStorage), detecta sesiones caducadas
//           (401), normaliza errores y expone helpers para estados de socios.
// COMUNICACIÓN: Conecta los componentes de React (App.jsx) con los endpoints
//               de FastAPI (main.py) mediante peticiones REST autenticadas.
// ==============================================================================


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

// Extrae el mensaje legible que devuelve FastAPI (`detail`) o un fallback claro
export function getApiErrorMessage(error, fallback = 'Ha ocurrido un error inesperado.') {
  if (error?.response?.data?.detail) {
    const detail = error.response.data.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail.map((item) => item.msg || JSON.stringify(item)).join(' | ');
    }
  }
  if (error?.message) return error.message;
  return fallback;
}

// Pasar todos los socios en estado 'activo' a 'no_abonado' al iniciar un nuevo ciclo mensual
export async function iniciarCicloMensual() {
  const { data } = await api.post('/clientes/nuevo-ciclo-mensual');
  return data;
}

// Cambiar el estado de un socio ('activo' | 'no_abonado' | 'baja')
export async function cambiarEstadoCliente(idCliente, estado) {
  const { data } = await api.patch(`/clientes/${idCliente}/estado`, { estado });
  return data;
}

export default api;