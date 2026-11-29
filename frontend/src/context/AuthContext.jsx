/**
 * @file AuthContext.jsx
 * @description Contexto global de autenticación JWT con soporte para "Mantener sesión iniciada"
 *              y redirección reactiva al expirar la sesión (RF-01).
 * @task T07 (RF-01)
 * @author Yahúm Adair Hernández Martínez
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { authStorage, authApi } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(authStorage.getUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = authStorage.getToken();
    if (token) {
      authApi
        .me()
        .then((res) => {
          setUser(res.usuario);
          authStorage.setUser(res.usuario);
        })
        .catch(() => {
          authStorage.clear();
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    const handleSesionExpirada = () => {
      authStorage.clear();
      setUser(null);
    };

    window.addEventListener('infofix:sesion-expirada', handleSesionExpirada);
    return () => window.removeEventListener('infofix:sesion-expirada', handleSesionExpirada);
  }, []);

  const login = async (email, password, mantenerSesion = true) => {
    const res = await authApi.login(email, password);
    authStorage.setToken(res.token, mantenerSesion);
    authStorage.setUser(res.usuario, mantenerSesion);
    setUser(res.usuario);
    return res.usuario;
  };

  const registro = async (datos) => {
    const res = await authApi.registro(datos);
    if (res.token) {
      authStorage.setToken(res.token, true);
      authStorage.setUser(res.usuario, true);
      setUser(res.usuario);
    }
    return res.usuario;
  };

  const logout = () => {
    authStorage.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, registro, logout, isAuthenticated: Boolean(user) }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}