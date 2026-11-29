/**
 * @file client.js
 * @description Cliente HTTP ligero para la API de InfoFIX con soporte para "Mantener sesión iniciada"
 *              y cierre automático cuando expira el token JWT (RF-01).
 * @task T06 / T07 (RF-01)
 * @author Yahúm Adair Hernández Martínez
 */

const TOKEN_KEY = 'infofix_token';
const USER_KEY = 'infofix_user';
const API_BASE = import.meta.env.VITE_API_URL || '';

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY),
  setToken: (token, remember = true) => {
    if (remember) {
      localStorage.setItem(TOKEN_KEY, token);
      sessionStorage.removeItem(TOKEN_KEY);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(TOKEN_KEY);
    }
  },
  removeToken: () => {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  },
  getUser: () => {
    try {
      const u = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  },
  setUser: (user, remember) => {
    const usarLocal =
      remember !== undefined ? remember : Boolean(localStorage.getItem(TOKEN_KEY));
    if (usarLocal) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      sessionStorage.removeItem(USER_KEY);
    } else {
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      localStorage.removeItem(USER_KEY);
    }
  },
  removeUser: () => {
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(USER_KEY);
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  },
};

/**
 * Ejecuta una petición HTTP hacia la API adjuntando el token JWT si existe.
 * Si el servidor responde 401 en una ruta privada, limpia la sesión y avisa a AuthContext (RF-01).
 *
 * @param {string} endpoint Ruta relativa del endpoint (ej. '/api/ordenes').
 * @param {Object} [options] Opciones de la petición.
 * @returns {Promise<any>} Respuesta JSON parseada.
 */
export async function apiRequest(
  endpoint,
  { method = 'GET', body, headers = {}, isFormData = false } = {}
) {
  const token = authStorage.getToken();
  const defaultHeaders = {};

  if (!isFormData) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    method,
    headers: { ...defaultHeaders, ...headers },
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  };

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const response = await fetch(url, config);
  const data = await response.json().catch(() => ({}));

  // Si la sesión expiró (401) fuera del login/registro, cerrar sesión automáticamente (RF-01)
  const esRutaAuth =
    endpoint.startsWith('/api/auth/login') || endpoint.startsWith('/api/auth/registro');
  if (response.status === 401 && !esRutaAuth) {
    authStorage.clear();
    window.dispatchEvent(new Event('infofix:sesion-expirada'));
  }

  if (!response.ok) {
    const errorMsg =
      data.error ||
      (data.campos ? data.campos.map((c) => c.mensaje).join(', ') : 'Error inesperado en el servidor');
    const error = new Error(errorMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

// Endpoints Auth
export const authApi = {
  login: (email, password) =>
    apiRequest('/api/auth/login', { method: 'POST', body: { email, password } }),
  registro: (datos) =>
    apiRequest('/api/auth/registro', { method: 'POST', body: datos }),
  recuperar: (email) =>
    apiRequest('/api/auth/recuperar', { method: 'POST', body: { email } }),
  restablecer: (datos) =>
    apiRequest('/api/auth/restablecer', { method: 'POST', body: datos }),
  me: () => apiRequest('/api/auth/me'),
};

// Endpoints Públicos (sin token)
export const publicApi = {
  consultarEstatus: (token) => apiRequest(`/api/estatus/${token}`),
  verificarCertificado: (token) => apiRequest(`/api/verificar/${token}`),
};