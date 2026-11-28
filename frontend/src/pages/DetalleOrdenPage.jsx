/**
 * @file DetalleOrdenPage.jsx
 * @description Expediente dinámico de una orden de reparación: máquina de estados lineal (RF-06),
 *              cotización al cliente en Diagnóstico (P10), refacciones en Reparación (RF-08),
 *              evidencias fotográficas (RF-07), garantía (RF-09) y acceso a certificado (RF-10).
 * @task T18 (RF-06, RF-07, RF-08, RF-09, RF-10)
 * @author Yahúm Adair Hernández Martínez
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Camera,
  Wrench,
  ShieldCheck,
  Printer,
  ExternalLink,
  Trash2,
  Plus,
  Send,
  AlertCircle,
  X,
  FileText,
  Lock,
  Receipt,
} from 'lucide-react';

const ESTADOS = ['Recibido', 'Diagnóstico', 'Reparación', 'Pruebas', 'Entregado'];

const CONFIG_TRANSICION = {
  Diagnóstico: {
    titulo: 'Comenzar diagnóstico técnico',
    boton: 'Iniciar Diagnóstico',
    etiquetaNota: 'Observación al ingresar a banco técnico *',
    placeholder: 'Ej. Se ingresa a revisión de placa, batería y centro de carga.',
    chips: [
      'INGRESO A REVISIÓN TÉCNICA EN BANCO',
      'SE INICIA DIAGNÓSTICO DE FALLA REPORTADA',
      'EQUIPO EN REVISIÓN DE HARDWARE Y SOFTWARE',
    ],
  },
  Reparación: {
    titulo: 'Iniciar reparación del equipo',
    boton: 'Iniciar Reparación',
    etiquetaNota: 'Diagnóstico final y confirmación del cliente *',
    placeholder: 'Ej. Falla en centro de carga; cliente autorizó cotización de $650.',
    chips: [
      'CLIENTE AUTORIZÓ COTIZACIÓN, INICIA REPARACIÓN',
      'DIAGNÓSTICO CONFIRMADO, SE PROCEDE A INTERVENCIÓN',
      'AUTORIZACIÓN CONFIRMADA POR CLIENTE',
    ],
  },
  Pruebas: {
    titulo: 'Enviar equipo a pruebas de calidad',
    boton: 'Enviar a Pruebas',
    etiquetaNota: 'Resumen del trabajo técnico realizado *',
    placeholder: 'Ej. Se reemplazó componente dañado y se realizó limpieza interna.',
    chips: [
      'REPARACIÓN CONCLUIDA, PASA A PRUEBAS DE CALIDAD',
      'REFACCIÓN INSTALADA, INICIAN PRUEBAS DE FUNCIONAMIENTO',
      'TRABAJO TERMINADO, PENDIENTE VALIDACIÓN FINAL',
    ],
  },
  Entregado: {
    titulo: 'Finalizar y entregar equipo',
    boton: 'Finalizar y Entregar',
    etiquetaNota: 'Resultado de pruebas y cierre de entrega *',
    placeholder: 'Ej. Pruebas de encendido, carga y audio aprobadas; entregado al cliente.',
    chips: [
      'PRUEBAS APROBADAS AL 100%, EQUIPO ENTREGADO AL CLIENTE',
      'EQUIPO VERIFICADO CON EL CLIENTE EN MOSTRADOR',
    ],
  },
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Construye una URL válida para las fotografías de evidencia evitando duplicar /uploads/.
 *
 * @param {string} ruta Ruta relativa o absoluta devuelta por el backend.
 * @returns {string} URL lista para usar en etiquetas <img>.
 */
function resolverUrlFoto(ruta) {
  if (!ruta) return '';
  if (ruta.startsWith('http://') || ruta.startsWith('https://')) return ruta;
  const limpia = ruta.startsWith('/') ? ruta : `/${ruta}`;
  return `${API_BASE}${limpia.startsWith('/uploads/') ? limpia : `/uploads${limpia}`}`;
}

export default function DetalleOrdenPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [orden, setOrden] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mensajeExito, setMensajeExito] = useState(null);

  // Modal de avance de estado (RF-06)
  const [modalAbierto, setModalAbierto] = useState(false);
  const [notaEstado, setNotaEstado] = useState('');
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const [errorModal, setErrorModal] = useState(null);

  // Constructor de Cotización en Diagnóstico (vía P10)
  const [cotConcepto, setCotConcepto] = useState('');
  const [cotCosto, setCotCosto] = useState('');
  const [cotDetalles, setCotDetalles] = useState('');
  const [cotEnviarCorreo, setCotEnviarCorreo] = useState(true);
  const [enviandoCotizacion, setEnviandoCotizacion] = useState(false);

  // Avisos generales al cliente (P10)
  const [tipoAviso, setTipoAviso] = useState('actualizacion_estado');
  const [mensajeAviso, setMensajeAviso] = useState('');
  const [mostrarEnEstatus, setMostrarEnEstatus] = useState(true);
  const [enviarCorreoAviso, setEnviarCorreoAviso] = useState(false);
  const [enviandoAviso, setEnviandoAviso] = useState(false);

  // Refacciones reemplazadas (RF-08 - solo en Reparación)
  const [piezaNombre, setPiezaNombre] = useState('');
  const [piezaTipo, setPiezaTipo] = useState('Original');
  const [piezaSerie, setPiezaSerie] = useState('');
  const [guardandoPieza, setGuardandoPieza] = useState(false);

  // Evidencias "después" (RF-07)
  const [subiendoFotos, setSubiendoFotos] = useState(false);

  // Garantía (RF-09)
  const [diasGarantia, setDiasGarantia] = useState('30');
  const [terminosGarantia, setTerminosGarantia] = useState(
    'CUBRE DEFECTOS DE MANO DE OBRA Y REFACCIONES INSTALADAS. NO APLICA POR GOLPES, HUMEDAD O MANIPULACIÓN EXTERNA.'
  );
  const [guardandoGarantia, setGuardandoGarantia] = useState(false);

  /**
   * Carga el expediente completo de la orden desde la API.
   *
   * @returns {Promise<void>}
   */
  const cargarOrden = useCallback(async () => {
    try {
      setError(null);
      const data = await apiRequest(`/api/ordenes/${id}`);
      const ord = data.orden || data;
      setOrden(ord);
      if (ord.dias_garantia !== null && ord.dias_garantia !== undefined) {
        setDiasGarantia(String(ord.dias_garantia));
      }
      if (ord.terminos_garantia) {
        setTerminosGarantia(ord.terminos_garantia);
      }
    } catch (err) {
      setError(err.message || 'No se pudo cargar el expediente de la orden.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    cargarOrden();
  }, [cargarOrden]);

  /**
   * Muestra una notificación temporal de éxito en la parte superior.
   *
   * @param {string} texto Mensaje a mostrar.
   * @returns {void}
   */
  const mostrarExito = (texto) => {
    setMensajeExito(texto);
    setTimeout(() => setMensajeExito(null), 4000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0D1B3E]/20 border-t-[#0D1B3E] rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !orden) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center shadow-sm">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900 mb-1">Expediente no disponible</h2>
          <p className="text-xs text-slate-500 mb-4">{error || 'Orden no encontrada.'}</p>
          <button
            onClick={() => navigate('/ordenes')}
            className="px-4 py-2 rounded-xl bg-[#0D1B3E] text-white text-xs font-semibold"
          >
            Volver a Órdenes
          </button>
        </div>
      </div>
    );
  }

  const indiceActual = ESTADOS.indexOf(orden.estado);
  const siguienteEstado = indiceActual >= 0 && indiceActual < ESTADOS.length - 1 ? ESTADOS[indiceActual + 1] : null;
  const configModal = siguienteEstado ? CONFIG_TRANSICION[siguienteEstado] : null;

  const esRecibido = orden.estado === 'Recibido';
  const esDiagnostico = orden.estado === 'Diagnóstico';
  const esReparacion = orden.estado === 'Reparación';
  const esPruebas = orden.estado === 'Pruebas';
  const esEntregado = orden.estado === 'Entregado';

  const evidencias = orden.evidencias || [];
  const fotosAntes = evidencias.filter((e) => e.tipo === 'antes');
  const fotosDespues = evidencias.filter((e) => e.tipo === 'despues');
  const refacciones = orden.refacciones || [];
  const historial = orden.historial || orden.historial_estados || [];
  const tieneGarantia =
    orden.dias_garantia !== null &&
    orden.dias_garantia !== undefined &&
    Boolean(orden.terminos_garantia?.trim());

  const tokenEstatus = orden.token_estatus || orden.url_estatus?.split('/').pop();
  const tokenCertificado = orden.certificado?.token || orden.token_certificado;

  /**
   * Ejecuta el avance secuencial de estado (RF-06) enviando la nota técnica obligatoria.
   *
   * @param {React.FormEvent} e Evento de envío del formulario del modal.
   * @returns {Promise<void>}
   */
  const handleConfirmarAvance = async (e) => {
    e.preventDefault();
    if (!siguienteEstado) return;
    if (notaEstado.trim().length < 5) {
      setErrorModal('La nota técnica debe tener al menos 5 caracteres.');
      return;
    }

    setCambiandoEstado(true);
    setErrorModal(null);
    try {
      const res = await apiRequest(`/api/ordenes/${id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({
          estado: siguienteEstado,
          nota: notaEstado.trim().toUpperCase(),
        }),
      });
      setOrden(res.orden || orden);
      setModalAbierto(false);
      setNotaEstado('');
      mostrarExito(`La orden avanzó correctamente a ${siguienteEstado}.`);
      await cargarOrden();
    } catch (err) {
      setErrorModal(err.message || 'No se pudo avanzar el estado de la orden.');
    } finally {
      setCambiandoEstado(false);
    }
  };

  /**
   * Envía una cotización estructurada al cliente usando el endpoint de avisos (P10).
   *
   * @param {React.FormEvent} e Evento de envío.
   * @returns {Promise<void>}
   */
  const handleEnviarCotizacion = async (e) => {
    e.preventDefault();
    if (!cotConcepto.trim() || !cotCosto.trim()) {
      setError('Ingresa el nombre de la pieza/servicio y el costo estimado.');
      return;
    }

    const textoCotizacion = [
      `COTIZACIÓN DE SERVICIO / PIEZA: ${cotConcepto.trim().toUpperCase()}`,
      `COSTO ESTIMADO: $${Number(cotCosto).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`,
      cotDetalles.trim() ? `DETALLES: ${cotDetalles.trim().toUpperCase()}` : null,
      'FAVOR DE CONFIRMAR AUTORIZACIÓN CON EL TALLER PARA INICIAR LA REPARACIÓN.',
    ]
      .filter(Boolean)
      .join(' | ');

    setEnviandoCotizacion(true);
    setError(null);
    try {
      await apiRequest(`/api/ordenes/${id}/avisos`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: 'autorizacion',
          mensaje: textoCotizacion,
          mostrar_en_estatus: true,
          enviar_correo: cotEnviarCorreo,
        }),
      });
      setCotConcepto('');
      setCotCosto('');
      setCotDetalles('');
      mostrarExito('Cotización publicada en el estatus del cliente.');
      await cargarOrden();
    } catch (err) {
      setError(err.message || 'No se pudo enviar la cotización.');
    } finally {
      setEnviandoCotizacion(false);
    }
  };

  /**
   * Envía un aviso general al cliente (P10).
   *
   * @param {React.FormEvent} e Evento de envío.
   * @returns {Promise<void>}
   */
  const handleEnviarAviso = async (e) => {
    e.preventDefault();
    setEnviandoAviso(true);
    setError(null);
    try {
      await apiRequest(`/api/ordenes/${id}/avisos`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: tipoAviso,
          mensaje: mensajeAviso.trim().toUpperCase(),
          mostrar_en_estatus: mostrarEnEstatus,
          enviar_correo: enviarCorreoAviso,
        }),
      });
      setMensajeAviso('');
      mostrarExito('Aviso publicado correctamente.');
      await cargarOrden();
    } catch (err) {
      setError(err.message || 'No se pudo publicar el aviso.');
    } finally {
      setEnviandoAviso(false);
    }
  };

  /**
   * Registra una refacción reemplazada durante la etapa de Reparación (RF-08).
   *
   * @param {React.FormEvent} e Evento de envío.
   * @returns {Promise<void>}
   */
  const handleAgregarPieza = async (e) => {
    e.preventDefault();
    if (!piezaNombre.trim()) return;
    setGuardandoPieza(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/ordenes/${id}/refacciones`, {
        method: 'POST',
        body: JSON.stringify({
          nombre: piezaNombre.trim().toUpperCase(),
          tipo: piezaTipo,
          numero_serie: piezaSerie.trim().toUpperCase() || null,
        }),
      });
      setOrden(res.orden || orden);
      setPiezaNombre('');
      setPiezaSerie('');
      mostrarExito('Refacción registrada en el expediente.');
    } catch (err) {
      setError(err.message || 'No se pudo agregar la refacción.');
    } finally {
      setGuardandoPieza(false);
    }
  };

  /**
   * Elimina una refacción mientras la orden no esté entregada (RF-08).
   *
   * @param {number} refaccionId ID de la refacción.
   * @returns {Promise<void>}
   */
  const handleEliminarPieza = async (refaccionId) => {
    try {
      const res = await apiRequest(`/api/ordenes/${id}/refacciones/${refaccionId}`, {
        method: 'DELETE',
      });
      setOrden(res.orden || orden);
      mostrarExito('Refacción eliminada.');
    } catch (err) {
      setError(err.message || 'No se pudo eliminar la refacción.');
    }
  };

  /**
   * Sube fotografías de evidencia "después" (RF-07).
   *
   * @param {React.ChangeEvent<HTMLInputElement>} e Evento de selección de archivos.
   * @returns {Promise<void>}
   */
  const handleSubirFotosDespues = async (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;

    const formData = new FormData();
    formData.append('tipo', 'despues');
    archivos.forEach((file) => formData.append('fotos', file));

    setSubiendoFotos(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/ordenes/${id}/evidencias`, {
        method: 'POST',
        body: formData,
      });
      setOrden(res.orden || orden);
      mostrarExito('Evidencia fotográfica subida correctamente.');
    } catch (err) {
      setError(err.message || 'Error al subir las fotografías.');
    } finally {
      setSubiendoFotos(false);
      e.target.value = '';
    }
  };

  /**
   * Guarda los días y términos de la garantía (RF-09).
   *
   * @param {React.FormEvent} e Evento de envío.
   * @returns {Promise<void>}
   */
  const handleGuardarGarantia = async (e) => {
    e.preventDefault();
    setGuardandoGarantia(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/ordenes/${id}/garantia`, {
        method: 'PUT',
        body: JSON.stringify({
          dias_garantia: Number(diasGarantia),
          terminos_garantia: terminosGarantia.trim().toUpperCase(),
        }),
      });
      setOrden(res.orden || orden);
      mostrarExito('Garantía guardada correctamente.');
    } catch (err) {
      setError(err.message || 'No se pudo guardar la garantía.');
    } finally {
      setGuardandoGarantia(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-800 pb-16">
      {/* Encabezado superior */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/ordenes')}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
              title="Volver a Órdenes"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900">
                Expediente: <span className="text-[#24529F] font-mono">{orden.folio}</span>
              </h1>
              <p className="text-xs text-slate-500">
                Etapa actual: <span className="font-semibold text-slate-800">{orden.estado}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/ordenes/${orden.id}/nota`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Printer className="w-3.5 h-3.5" />
              Nota QR
            </Link>

            {tokenEstatus && (
              <Link
                to={`/estatus/${tokenEstatus}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Estatus cliente
              </Link>
            )}

            {siguienteEstado && (
              <button
                onClick={() => {
                  setNotaEstado('');
                  setErrorModal(null);
                  setModalAbierto(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D1B3E] hover:bg-[#162C5E] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                {configModal?.boton || `Avanzar a ${siguienteEstado}`}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Alertas */}
        {mensajeExito && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {mensajeExito}
          </div>
        )}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            {error}
          </div>
        )}

        {/* Barra de progreso de 5 etapas */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="grid grid-cols-5 gap-2">
            {ESTADOS.map((etapa, idx) => {
              const completada = idx < indiceActual || esEntregado;
              const actual = idx === indiceActual && !esEntregado;
              return (
                <div key={etapa} className="text-center">
                  <div
                    className={`h-1.5 rounded-full mb-2 transition-colors ${
                      completada
                        ? 'bg-emerald-500'
                        : actual
                        ? 'bg-[#24529F]'
                        : 'bg-slate-200'
                    }`}
                  />
                  <span
                    className={`text-[11px] sm:text-xs font-semibold ${
                      completada
                        ? 'text-emerald-700'
                        : actual
                        ? 'text-[#0D1B3E]'
                        : 'text-slate-400'
                    }`}
                  >
                    {etapa}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Tarjeta destacada de Certificado Oficial cuando ya está Entregado */}
        {esEntregado && (
          <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-emerald-950">
                  Orden finalizada y certificada (Solo lectura)
                </h2>
                <p className="text-xs text-emerald-800">
                  El expediente quedó bloqueado permanentemente y su certificado digital con QR ya está disponible.
                </p>
              </div>
            </div>
            {tokenCertificado && (
              <div className="flex items-center gap-2">
                <Link
                  to={`/certificados/${tokenCertificado}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir Certificado
                </Link>
                <Link
                  to={`/verificar/${tokenCertificado}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Verificación Pública QR
                </Link>
              </div>
            )}
          </section>
        )}

        {/* Layout principal 2 columnas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna Izquierda (2/3) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Información del servicio y dispositivo */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Información del Servicio y Dispositivo</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cliente</span>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {orden.cliente?.nombre_completo || '—'}
                  </p>
                  <p className="text-slate-600">{orden.cliente?.telefono || '—'}</p>
                  {orden.cliente?.email && <p className="text-slate-500">{orden.cliente.email}</p>}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Dispositivo</span>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {orden.dispositivo?.marca} {orden.dispositivo?.modelo}
                  </p>
                  <p className="text-slate-600 font-mono">
                    {orden.dispositivo?.tipo === 'celular' ? 'IMEI' : 'S/N'}: {orden.dispositivo?.imei_o_serie}
                  </p>
                  {orden.dispositivo?.contrasena_equipo && (
                    <span className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                      <Lock className="w-3 h-3" /> PIN/Clave: {orden.dispositivo.contrasena_equipo}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                <div className="bg-slate-50 rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Falla reportada</span>
                  <p className="text-slate-800 mt-1">{orden.falla_reportada}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Condición estética inicial
                  </span>
                  <p className="text-slate-800 mt-1">{orden.condicion_fisica || 'SIN OBSERVACIONES'}</p>
                </div>
              </div>
            </section>

            {/* MÓDULO DE COTIZACIÓN: Solo visible en Diagnóstico */}
            {esDiagnostico && (
              <section className="bg-white rounded-2xl border border-[#24529F]/30 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#24529F]" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Cotización de Piezas y Servicio para el Cliente
                    </h2>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-[#24529F]">
                    DIAGNÓSTICO
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Envía la cotización clara al estatus público QR (y por correo si el cliente proporcionó uno) para que
                  autorice antes de pasar a Reparación.
                </p>

                <form onSubmit={handleEnviarCotizacion} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Pieza o servicio requerido *
                      </label>
                      <input
                        type="text"
                        required
                        value={cotConcepto}
                        onChange={(e) => setCotConcepto(e.target.value.toUpperCase())}
                        placeholder="EJ. PANTALLA ORIGINAL + MANO DE OBRA"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#24529F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Costo estimado (MXN) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={cotCosto}
                        onChange={(e) => setCotCosto(e.target.value)}
                        placeholder="1250.00"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#24529F]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Detalles adicionales (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={cotDetalles}
                      onChange={(e) => setCotDetalles(e.target.value.toUpperCase())}
                      placeholder="EJ. TIEMPO ESTIMADO DE ENTREGA: 24 HORAS HÁBILES."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#24529F]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cotEnviarCorreo}
                        onChange={(e) => setCotEnviarCorreo(e.target.checked)}
                        className="rounded border-slate-300 text-[#24529F]"
                      />
                      Enviar también por correo electrónico al cliente
                    </label>
                    <button
                      type="submit"
                      disabled={enviandoCotizacion}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#24529F] hover:bg-[#1b3f7d] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {enviandoCotizacion ? 'Enviando...' : 'Enviar cotización al cliente'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* REFACCIONES REEMPLAZADAS (RF-08): Solo editable en Reparación; solo lectura en Pruebas/Entregado */}
            {(esReparacion || esPruebas || esEntregado) && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#24529F]" />
                    <h2 className="text-sm font-bold text-slate-900">Refacciones Reemplazadas</h2>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                    RF-08
                  </span>
                </div>

                {esReparacion && (
                  <form onSubmit={handleAgregarPieza} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      required
                      value={piezaNombre}
                      onChange={(e) => setPiezaNombre(e.target.value.toUpperCase())}
                      placeholder="NOMBRE DE LA PIEZA (EJ. BATERÍA)"
                      className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                    <select
                      value={piezaTipo}
                      onChange={(e) => setPiezaTipo(e.target.value)}
                      className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="Original">Original</option>
                      <option value="Compatible">Compatible</option>
                      <option value="Reacondicionada">Reacondicionada</option>
                    </select>
                    <input
                      type="text"
                      value={piezaSerie}
                      onChange={(e) => setPiezaSerie(e.target.value.toUpperCase())}
                      placeholder="S/N LOTE (OPCIONAL)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={guardandoPieza}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#0D1B3E] hover:bg-[#162C5E] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar
                    </button>
                  </form>
                )}

                {refacciones.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No se han registrado refacciones sustituidas.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                    {refacciones.map((ref) => (
                      <div key={ref.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs bg-slate-50/50">
                        <div>
                          <span className="font-bold text-slate-800">{ref.nombre}</span>
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-blue-50 text-[#24529F] text-[10px] font-semibold">
                            {ref.tipo}
                          </span>
                          {ref.numero_serie && (
                            <span className="ml-2 font-mono text-[11px] text-slate-500">S/N: {ref.numero_serie}</span>
                          )}
                        </div>
                        {esReparacion && (
                          <button
                            onClick={() => handleEliminarPieza(ref.id)}
                            className="text-rose-500 hover:text-rose-700 p-1"
                            title="Eliminar refacción"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* EVIDENCIAS FOTOGRÁFICAS (RF-07) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#24529F]" />
                  <h2 className="text-sm font-bold text-slate-900">Evidencias Fotográficas</h2>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">RF-07</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                    Recepción / Antes ({fotosAntes.length})
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {fotosAntes.map((foto) => (
                      <a
                        key={foto.id}
                        href={resolverUrlFoto(foto.ruta_archivo || foto.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 block"
                      >
                        <img
                          src={resolverUrlFoto(foto.ruta_archivo || foto.url)}
                          alt="Evidencia antes"
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      Entrega / Después ({fotosDespues.length})
                    </p>
                    {(esReparacion || esPruebas) && fotosDespues.length < 5 && (
                      <label className="text-[11px] font-semibold text-[#24529F] hover:underline cursor-pointer">
                        {subiendoFotos ? 'Subiendo...' : '+ Subir foto'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          multiple
                          onChange={handleSubirFotosDespues}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                  {fotosDespues.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      {esRecibido || esDiagnostico
                        ? 'Disponible a partir de la etapa de Reparación.'
                        : 'Sube al menos 1 foto del equipo terminado antes de entregar.'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {fotosDespues.map((foto) => (
                        <a
                          key={foto.id}
                          href={resolverUrlFoto(foto.ruta_archivo || foto.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 block"
                        >
                          <img
                            src={resolverUrlFoto(foto.ruta_archivo || foto.url)}
                            alt="Evidencia después"
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* GARANTÍA (RF-09): Editable en Pruebas; solo lectura en Entregado */}
            {(esPruebas || esEntregado) && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#24529F]" />
                    <h2 className="text-sm font-bold text-slate-900">Garantía del Servicio</h2>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">RF-09</span>
                </div>

                {esPruebas ? (
                  <form onSubmit={handleGuardarGarantia} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Días naturales *
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={diasGarantia}
                          onChange={(e) => setDiasGarantia(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Términos y cobertura *
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={terminosGarantia}
                          onChange={(e) => setTerminosGarantia(e.target.value.toUpperCase())}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] text-slate-500">
                        Requisitos para entregar:{' '}
                        <span className={fotosDespues.length > 0 ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                          {fotosDespues.length > 0 ? '✓ Foto después' : '• Falta foto después'}
                        </span>{' '}
                        |{' '}
                        <span className={tieneGarantia ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                          {tieneGarantia ? '✓ Garantía guardada' : '• Falta guardar garantía'}
                        </span>
                      </div>
                      <button
                        type="submit"
                        disabled={guardandoGarantia}
                        className="px-4 py-2 rounded-xl bg-[#0D1B3E] hover:bg-[#162C5E] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {guardandoGarantia ? 'Guardando...' : 'Guardar garantía'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-slate-800">{orden.dias_garantia} días naturales de garantía</p>
                    <p className="text-slate-600">{orden.terminos_garantia}</p>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Columna Derecha (1/3) */}
          <div className="space-y-6">
            {/* Avisar al cliente (P10) - Disponible desde Diagnóstico hasta Pruebas */}
            {!esRecibido && !esEntregado && (
              <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Avisar al Cliente</h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">P10</span>
                </div>
                <form onSubmit={handleEnviarAviso} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tipo de aviso</label>
                    <select
                      value={tipoAviso}
                      onChange={(e) => setTipoAviso(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="actualizacion_estado">Actualización de estado</option>
                      <option value="autorizacion">Solicitud de autorización</option>
                      <option value="listo_para_recoger">Listo para recoger</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Detalle para el cliente
                    </label>
                    <textarea
                      rows={3}
                      value={mensajeAviso}
                      onChange={(e) => setMensajeAviso(e.target.value.toUpperCase())}
                      placeholder="EJ. TU EQUIPO YA ESTÁ LISTO PARA RECOGER EN MOSTRADOR."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mostrarEnEstatus}
                        onChange={(e) => setMostrarEnEstatus(e.target.checked)}
                      />
                      Mostrar en QR
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enviarCorreoAviso}
                        onChange={(e) => setEnviarCorreoAviso(e.target.checked)}
                      />
                      Enviar correo
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={enviandoAviso}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#24529F] hover:bg-[#1b3f7d] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {enviandoAviso ? 'Publicando...' : 'Publicar aviso'}
                  </button>
                </form>
              </section>
            )}

            {/* Línea de Tiempo mejorada (RF-06) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#24529F]" />
                  <h2 className="text-sm font-bold text-slate-900">Bitácora de Etapas</h2>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">RF-06</span>
              </div>

              <div className="space-y-4">
                {historial.map((item, idx) => (
                  <div key={item.id || idx} className="relative pl-4 border-l-2 border-[#24529F]/30">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#24529F] absolute -left-[6px] top-1" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0D1B3E]">{item.estado}</span>
                      <span className="text-[10px] text-slate-400">
                        {item.fecha ? new Date(item.fecha).toLocaleString('es-MX') : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                      <FileText className="w-3 h-3 inline mr-1 text-slate-400" />
                      {item.nota}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Responsable: <span className="font-medium text-slate-600">{item.usuario || 'Personal del taller'}</span>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Modal de confirmación de avance de estado (RF-06) */}
      {modalAbierto && configModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#24529F]">
                  {orden.estado} ➔ {siguienteEstado}
                </p>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">{configModal.titulo}</h3>
              </div>
              <button
                onClick={() => setModalAbierto(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
              <span className="font-bold text-slate-900">{user?.nombre || 'Técnico'}</span>, estás por avanzar el folio{' '}
              <span className="font-bold font-mono text-[#0D1B3E]">{orden.folio}</span> a{' '}
              <span className="font-bold text-slate-900">{siguienteEstado}</span>. Este paso no se puede deshacer.
            </div>

            <form onSubmit={handleConfirmarAvance} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {configModal.etiquetaNota}
                </label>
                <textarea
                  rows={3}
                  required
                  value={notaEstado}
                  onChange={(e) => setNotaEstado(e.target.value.toUpperCase())}
                  placeholder={configModal.placeholder}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#24529F]"
                />
                {/* Chips rápidos de 1 clic */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {configModal.chips.map((chip) => (
                    <button
                      type="button"
                      key={chip}
                      onClick={() => setNotaEstado(chip)}
                      className="text-[10px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#24529F] text-slate-600 font-medium transition-colors"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              {errorModal && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs">
                  {errorModal}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cambiandoEstado}
                  className="px-5 py-2 rounded-xl bg-[#0D1B3E] hover:bg-[#162C5E] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {cambiandoEstado ? 'Guardando...' : `Confirmar ${siguienteEstado}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}