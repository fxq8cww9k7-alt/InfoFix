/**
 * @file RestablecerPasswordPage.jsx
 * @description Pantalla P3 (paso 2): crear nueva contraseña desde el enlace de recuperación enviado por correo.
 * @task T07 (RF-01)
 * @author Yahúm Adair Hernández Martínez
 */

import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, AlertCircle, Check, ArrowLeft, KeyRound } from 'lucide-react';
import { authApi } from '../api/client';

/**
 * Calcula el nivel de seguridad de la contraseña según las reglas de negocio (mín. 8 caracteres y 1 número).
 *
 * @param {string} password Contraseña a evaluar.
 * @returns {{ nivel: number, etiqueta: string, cumpleMinimo: boolean }}
 */
function evaluarSeguridadPassword(password) {
  if (!password) return { nivel: 0, etiqueta: 'Sin contraseña', cumpleMinimo: false };
  const tieneOcho = password.length >= 8;
  const tieneNumero = /\d/.test(password);
  const tieneMayuscula = /[A-Z]/.test(password);
  const tieneSimbolo = /[^A-Za-z0-9]/.test(password);

  const cumpleMinimo = tieneOcho && tieneNumero;
  let puntos = 0;
  if (tieneOcho) puntos++;
  if (tieneNumero) puntos++;
  if (tieneMayuscula) puntos++;
  if (tieneSimbolo || password.length >= 12) puntos++;

  const etiquetas = ['Muy débil', 'Débil', 'Regular', 'Buena', 'Excelente'];
  return {
    nivel: puntos,
    etiqueta: etiquetas[puntos] || 'Buena',
    cumpleMinimo,
  };
}

export default function RestablecerPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get('token') || '').trim();

  const [formData, setFormData] = useState({
    password: '',
    confirmar_password: '',
  });
  const [error, setError] = useState(null);
  const [enlaceCaducado, setEnlaceCaducado] = useState(!token);
  const [actualizada, setActualizada] = useState(false);
  const [loading, setLoading] = useState(false);

  const seguridad = evaluarSeguridadPassword(formData.password);
  const passwordsNoCoinciden =
    formData.confirmar_password.length > 0 && formData.password !== formData.confirmar_password;

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(null);
  };

  /**
   * Envía la nueva contraseña y el token al backend para completar el restablecimiento (P3 paso 2).
   *
   * @param {React.FormEvent<HTMLFormElement>} e Evento de envío del formulario.
   * @returns {Promise<void>}
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setEnlaceCaducado(true);
      return;
    }
    if (!seguridad.cumpleMinimo) {
      setError('La contraseña debe tener mínimo 8 caracteres y al menos 1 número.');
      return;
    }
    if (formData.password !== formData.confirmar_password) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await authApi.restablecer({
        token,
        password: formData.password,
        confirmar_password: formData.confirmar_password,
      });
      setActualizada(true);
    } catch (err) {
      if (err.data?.codigo === 'ENLACE_CADUCADO') {
        setEnlaceCaducado(true);
      } else {
        setError(err.message || 'No se pudo actualizar la contraseña. Inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white font-sans text-[#0B0D12]">
      {/* COLUMNA IZQUIERDA: Identidad visual de InfoFIX */}
      <div className="lg:w-[46%] bg-gradient-to-br from-[#0A0F1F] via-[#0D1B3E] to-[#12284A] text-white p-8 lg:p-14 flex flex-col justify-center relative overflow-hidden">
        <div>
          <div className="flex items-center gap-3 mb-12 lg:mb-20">
            <div className="w-9 h-9 rounded-lg bg-[#24529F] flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">InfoFIX</span>
          </div>

          <h1 className="text-3xl lg:text-[40px] font-bold leading-[1.15] tracking-tight max-w-md">
            Protege el <span className="text-[#5B9BD5]">acceso a tu taller.</span>
          </h1>

          <p className="mt-5 text-sm lg:text-base text-slate-300/90 leading-relaxed max-w-md">
            Al guardar tu nueva contraseña, cualquier sesión abierta en otros equipos se cerrará
            automáticamente por seguridad.
          </p>
        </div>
      </div>

      {/* COLUMNA DERECHA: Formulario / Estados */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-white">
        <div className="w-full max-w-[420px]">
          {/* ESTADO 1: Contraseña actualizada correctamente */}
          {actualizada && (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-full bg-[#E3F4EC] text-[#1F8A4C] flex items-center justify-center mx-auto mb-5">
                <Check className="w-7 h-7 stroke-[2.5]" />
              </div>

              <h2 className="text-2xl font-bold text-[#0B0D12]">Contraseña actualizada</h2>
              <p className="text-sm text-[#5A6578] mt-2 mb-7 leading-relaxed">
                Tu nueva contraseña ya está activa. Puedes iniciar sesión en el panel del taller con
                tus nuevos datos.
              </p>

              <button
                type="button"
                onClick={() => navigate('/login', { replace: true })}
                className="w-full bg-[#0D1B3E] hover:bg-[#12284A] text-white font-semibold py-3 rounded-xl text-sm transition-all shadow-sm cursor-pointer"
              >
                Ir a iniciar sesión
              </button>
            </div>
          )}

          {/* ESTADO 2: Enlace caducado, usado o sin token */}
          {!actualizada && enlaceCaducado && (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-full bg-[#FDECEC] text-[#C53030] flex items-center justify-center mx-auto mb-5">
                <AlertCircle className="w-7 h-7" />
              </div>

              <h2 className="text-2xl font-bold text-[#0B0D12]">Enlace caducado o no válido</h2>
              <p className="text-sm text-[#5A6578] mt-2 mb-7 leading-relaxed">
                Este enlace ya fue utilizado, expiró o está incompleto. Solicita uno nuevo desde la
                pantalla de inicio de sesión.
              </p>

              <Link
                to="/login"
                className="inline-flex items-center justify-center w-full bg-[#0D1B3E] hover:bg-[#12284A] text-white font-semibold py-3 rounded-xl text-sm transition-all shadow-sm"
              >
                Volver a iniciar sesión
              </Link>
            </div>
          )}

          {/* ESTADO 3: Formulario de nueva contraseña */}
          {!actualizada && !enlaceCaducado && (
            <div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs text-[#5A6578] hover:text-[#0D1B3E] font-medium mb-6"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver a iniciar sesión
              </Link>

              <div className="flex items-center gap-2.5 mb-1.5">
                <KeyRound className="w-5 h-5 text-[#24529F]" />
                <h2 className="text-2xl lg:text-[28px] font-bold text-[#0B0D12] tracking-tight">
                  Nueva contraseña
                </h2>
              </div>
              <p className="text-sm text-[#5A6578] mb-7">
                Elige una contraseña segura para recuperar el acceso a tu cuenta de InfoFIX.
              </p>

              <form noValidate onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E2430] mb-1.5">
                    Nueva contraseña <span className="text-[#C53030]">*</span>
                  </label>
                  <input
                    type="password"
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••••"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-[#0B0D12] placeholder-slate-400 focus:outline-none focus:border-[#24529F] focus:ring-2 focus:ring-[#24529F]/15 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E2430] mb-1.5">
                    Confirmar nueva contraseña <span className="text-[#C53030]">*</span>
                  </label>
                  <input
                    type="password"
                    name="confirmar_password"
                    required
                    value={formData.confirmar_password}
                    onChange={handleChange}
                    placeholder="••••••••••"
                    className={`w-full border rounded-xl px-3.5 py-2.5 text-sm text-[#0B0D12] placeholder-slate-400 focus:outline-none transition-all ${
                      passwordsNoCoinciden
                        ? 'border-[#C53030] bg-[#FDECEC]/30'
                        : 'border-slate-300 focus:border-[#24529F] focus:ring-2 focus:ring-[#24529F]/15'
                    }`}
                  />
                </div>

                {passwordsNoCoinciden && (
                  <p className="text-xs text-[#C53030] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Las contraseñas no coinciden
                  </p>
                )}

                {/* Medidor de seguridad */}
                <div className="pt-1">
                  <div className="grid grid-cols-4 gap-1.5 mb-1.5">
                    {[1, 2, 3, 4].map((barra) => (
                      <div
                        key={barra}
                        className={`h-1 rounded-full transition-colors ${
                          seguridad.nivel >= barra ? 'bg-[#1F8A4C]' : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between text-[11px] text-[#5A6578]">
                    <span>Seguridad: {seguridad.etiqueta.toLowerCase()}</span>
                    <span>Mín. 8 caracteres, 1 número</span>
                  </div>
                </div>

                {error && !passwordsNoCoinciden && (
                  <div className="p-3 rounded-xl bg-[#FDECEC] border border-[#F8B4B4] flex items-center gap-2 text-[#C53030] text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#0D1B3E] hover:bg-[#12284A] text-white font-semibold py-3 rounded-xl text-sm transition-all shadow-sm disabled:opacity-60 cursor-pointer mt-2"
                >
                  {loading ? 'Guardando contraseña...' : 'Guardar nueva contraseña'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}