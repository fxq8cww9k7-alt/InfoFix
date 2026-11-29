/**
 * @file TallerSidebar.jsx
 * @description Menú lateral responsivo y contraible de navegación compartido para el panel interno del taller InfoFIX.
 * @task T14 (RF-13, RF-14)
 * @author Yahúm Adair Hernández Martínez
 */

import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Home,
  ClipboardList,
  Plus,
  Users,
  Smartphone,
  FileCheck,
  LogOut,
  Wrench,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const STORAGE_KEY = 'infofix_sidebar_colapsada';

/**
 * Genera hasta dos iniciales en mayúsculas a partir del nombre o correo del técnico.
 *
 * @param {string} [nombreCompleto] Nombre completo del usuario autenticado.
 * @param {string} [correo] Correo electrónico de respaldo si no hay nombre.
 * @returns {string} Iniciales de 2 caracteres (por defecto 'IF').
 */
function obtenerIniciales(nombreCompleto, correo) {
  if (nombreCompleto) {
    const partes = nombreCompleto.trim().split(/\s+/);
    if (partes.length >= 2) {
      return (partes[0][0] + partes[1][0]).toUpperCase();
    }
    return partes[0].substring(0, 2).toUpperCase();
  }
  if (correo) {
    return correo.substring(0, 2).toUpperCase();
  }
  return 'IF';
}

/**
 * Barra lateral interactiva del panel interno con soporte móvil (drawer) y modo compacto en escritorio.
 *
 * @param {Object} props Propiedades del componente.
 * @param {number|null} [props.ordenesActivas=null] Contador opcional de órdenes activas para mostrar en el badge.
 * @returns {JSX.Element} Navegación lateral y barra superior móvil.
 */
export default function TallerSidebar({ ordenesActivas = null }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [colapsada, setColapsada] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Cierra el menú móvil automáticamente al navegar a otra ruta
  useEffect(() => {
    setMenuMovilAbierto(false);
  }, [location.pathname]);

  /**
   * Alterna el estado contraído/expandido en escritorio y lo persiste en localStorage.
   *
   * @returns {void}
   */
  const toggleColapsada = () => {
    setColapsada((prev) => {
      const siguiente = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(siguiente));
      } catch {
        // Ignora errores si el almacenamiento local está bloqueado
      }
      return siguiente;
    });
  };

  const menuTaller = [
    { label: 'Inicio', icon: Home, path: '/dashboard' },
    {
      label: 'Órdenes',
      icon: ClipboardList,
      path: '/ordenes',
      badge: ordenesActivas > 0 ? ordenesActivas : null,
    },
    { label: 'Nueva orden', icon: Plus, path: '/ordenes/nueva' },
  ];

  const menuRegistros = [
    { label: 'Clientes', icon: Users, path: '/clientes' },
    { label: 'Dispositivos', icon: Smartphone, path: '/dispositivos' },
    { label: 'Certificados', icon: FileCheck, path: '/certificados' },
  ];

  /**
   * Determina si un enlace del menú corresponde a la ruta actual del navegador.
   *
   * @param {string} path Ruta configurada en el elemento del menú.
   * @returns {boolean} True si la opción debe resaltarse como activa.
   */
  const esRutaActiva = (path) => {
    if (path === '/ordenes') {
      return (
        location.pathname === '/ordenes' ||
        (location.pathname.startsWith('/ordenes/') && location.pathname !== '/ordenes/nueva')
      );
    }
    return location.pathname === path;
  };

  /**
   * Limpia la sesión JWT del técnico y redirige a la pantalla de acceso (RF-01).
   *
   * @returns {void}
   */
  const handleCerrarSesion = () => {
    logout();
    navigate('/login');
  };

  /**
   * Renderiza un grupo de enlaces adaptándose al modo expandido o compacto.
   *
   * @param {string} titulo Título de la sección (TALLER / REGISTROS).
   * @param {Array} items Elementos de navegación.
   * @param {boolean} compacto Indica si solo se deben mostrar íconos.
   * @returns {JSX.Element} Bloque de enlaces.
   */
  const renderGrupo = (titulo, items, compacto = false) => (
    <div className="space-y-1">
      {!compacto ? (
        <p className="px-3 text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2 font-bold">
          {titulo}
        </p>
      ) : (
        <div className="border-t border-white/10 my-3 mx-2" />
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const activo = esRutaActiva(item.path);
        return (
          <Link
            key={item.label}
            to={item.path}
            title={compacto ? item.label : undefined}
            className={`relative flex items-center ${
              compacto ? 'justify-center px-2 py-2.5' : 'justify-between px-3.5 py-2.5'
            } rounded-xl text-xs font-medium transition-all ${
              activo
                ? 'bg-[#24529F] text-white shadow-sm font-semibold'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon className="w-4 h-4 shrink-0" />
              {!compacto && <span className="truncate">{item.label}</span>}
            </div>
            {item.badge && !compacto && (
              <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-mono font-bold">
                {item.badge}
              </span>
            )}
            {item.badge && compacto && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cyan-400" />
            )}
          </Link>
        );
      })}
    </div>
  );

  return (
    <>
      {/* ================= BARRA SUPERIOR MÓVIL (< lg) ================= */}
      <div className="lg:hidden sticky top-0 z-40 bg-[#0D1B3E] text-white px-4 py-3 flex items-center justify-between border-b border-white/10 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuMovilAbierto(true)}
            className="p-2 -ml-1 rounded-xl bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
            aria-label="Abrir menú de navegación"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#24529F] flex items-center justify-center text-white shadow-sm">
              <Wrench className="w-4 h-4" />
            </div>
            <span className="font-bold text-base tracking-tight">InfoFIX</span>
          </Link>
        </div>

        <Link
          to="/ordenes/nueva"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#24529F] hover:bg-[#1d4485] text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nueva</span>
        </Link>
      </div>

      {/* ================= CAJÓN DESLIZABLE MÓVIL (< lg) ================= */}
      {menuMovilAbierto && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Fondo oscuro al tocar fuera */}
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMenuMovilAbierto(false)}
          />

          {/* Panel lateral móvil */}
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0D1B3E] text-slate-300 flex flex-col justify-between h-full shadow-2xl">
            <div className="overflow-y-auto">
              <div className="p-5 flex items-center justify-between border-b border-white/10">
                <Link
                  to="/dashboard"
                  onClick={() => setMenuMovilAbierto(false)}
                  className="flex items-center gap-3 hover:opacity-90 transition-opacity"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#24529F] flex items-center justify-center text-white shadow-sm">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-white text-lg tracking-tight">InfoFIX</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMenuMovilAbierto(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  aria-label="Cerrar menú"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-6">
                {renderGrupo('TALLER', menuTaller, false)}
                {renderGrupo('REGISTROS', menuRegistros, false)}
              </div>
            </div>

            {/* Perfil del técnico */}
            <div className="p-4 border-t border-white/10 bg-black/20 flex items-center justify-between">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-9 h-9 rounded-full bg-[#24529F] text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-sm">
                  {obtenerIniciales(user?.nombre, user?.email)}
                </div>
                <div className="truncate">
                  <p className="text-xs font-semibold text-white truncate">
                    {user?.nombre || user?.email || '—'}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {user?.email || 'Personal del taller'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCerrarSesion}
                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                title="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ================= SIDEBAR ESTÁTICA Y CONTRAÍBLE EN ESCRITORIO (>= lg) ================= */}
      <aside
        className={`hidden lg:flex lg:sticky lg:top-0 lg:h-screen bg-[#0D1B3E] text-slate-300 flex-col justify-between shrink-0 border-r border-slate-800 transition-all duration-300 ${
          colapsada ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        <div className="overflow-y-auto overflow-x-hidden">
          {/* Cabecera InfoFIX */}
          <div
            className={`flex items-center justify-between border-b border-white/10 ${
              colapsada ? 'px-3 py-5' : 'p-5'
            }`}
          >
            <Link
              to="/dashboard"
              className="flex items-center gap-3 overflow-hidden hover:opacity-90 transition-opacity"
              title="Ir al inicio"
            >
              <div
                className={`${
                  colapsada ? 'w-8 h-8' : 'w-9 h-9'
                } rounded-xl bg-[#24529F] flex items-center justify-center text-white shadow-sm shrink-0 transition-all`}
              >
                <Wrench className={colapsada ? 'w-4 h-4' : 'w-5 h-5'} />
              </div>
              {!colapsada && (
                <span className="font-bold text-white text-lg tracking-tight truncate">
                  InfoFIX
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={toggleColapsada}
              className="p-1 rounded-md text-slate-500 hover:text-slate-200 hover:bg-white/5 transition-colors cursor-pointer shrink-0"
              title={colapsada ? 'Expandir menú' : 'Contraer menú'}
              aria-label={colapsada ? 'Expandir menú' : 'Contraer menú'}
            >
              {colapsada ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Grupos de navegación */}
          <div className={`p-3 space-y-5 ${colapsada ? 'px-2.5' : 'p-4 space-y-6'}`}>
            {renderGrupo('TALLER', menuTaller, colapsada)}
            {renderGrupo('REGISTROS', menuRegistros, colapsada)}
          </div>
        </div>

        {/* Perfil del técnico y cierre de sesión */}
        <div
          className={`p-3.5 border-t border-white/10 bg-black/20 flex items-center ${
            colapsada ? 'flex-col gap-3 justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div
              className="w-9 h-9 rounded-full bg-[#24529F] text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-sm"
              title={user?.nombre || user?.email}
            >
              {obtenerIniciales(user?.nombre, user?.email)}
            </div>
            {!colapsada && (
              <div className="truncate">
                <p
                  className="text-xs font-semibold text-white truncate"
                  title={user?.nombre || user?.email}
                >
                  {user?.nombre || user?.email || '—'}
                </p>
                <p className="text-[10px] text-slate-400 truncate" title={user?.email}>
                  {user?.email || 'Personal del taller'}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleCerrarSesion}
            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
}