/**
 * @file correo.js
 * @description Envío de correos (recuperación de contraseña P3 y avisos al cliente P10)
 *              con plantilla HTML corporativa de InfoFIX y respaldo en texto plano.
 *              Soporta puente vía Google Apps Script (ideal para Railway), SMTP tradicional
 *              o impresión en consola en modo desarrollo.
 * @task P3, P10 (Act. 11)
 * @author María Fernanda González Rodríguez
 */
const nodemailer = require('nodemailer');
const config = require('../config');

const transporte = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.puerto,
      secure: config.smtp.puerto === 465,
      auth: config.smtp.usuario ? { user: config.smtp.usuario, pass: config.smtp.password } : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    })
  : null;

// En pruebas (NODE_ENV=test) los correos se acumulan aquí para poder revisarlos
const bandejaPruebas = [];

/**
 * Escapa caracteres especiales para evitar inyección HTML en el cuerpo del correo.
 *
 * @param {string} str Texto sin escapar.
 * @returns {string} Texto seguro para HTML.
 */
function escaparHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Determina la etiqueta del botón principal según la ruta del enlace detectado.
 *
 * @param {string} url Enlace detectado en el cuerpo del correo.
 * @returns {string} Texto del botón CTA.
 */
function etiquetaBoton(url) {
  if (/restablecer|recuperar|reset/i.test(url)) return 'Restablecer contraseña';
  if (/\/estatus\//i.test(url)) return 'Ver estatus de mi equipo';
  if (/\/verificar\//i.test(url)) return 'Verificar certificado';
  return 'Abrir enlace';
}

/**
 * Construye una plantilla HTML responsiva con la identidad visual de InfoFIX
 * a partir del asunto y el mensaje en texto plano.
 *
 * @param {string} asunto Asunto del correo.
 * @param {string} texto Cuerpo en texto plano.
 * @returns {string} Documento HTML listo para clientes de correo.
 */
function construirHtmlInfoFIX(asunto, texto) {
  const urlMatch = String(texto).match(/https?:\/\/[^\s]+/);
  const urlPrincipal = urlMatch ? urlMatch[0].replace(/[.,;)]+$/, '') : null;

  // Quita la URL suelta del texto para mostrarla en el botón principal (y abajo como respaldo)
  const textoLimpio = urlPrincipal
    ? String(texto).replace(urlPrincipal, '').trim()
    : String(texto).trim();

  const parrafosHtml = textoLimpio
    .split(/\n{2,}/)
    .filter((p) => p.trim().length > 0)
    .map((bloque) => {
      const lineas = bloque
        .split('\n')
        .map((linea) => {
          const segura = escaparHtml(linea.trim());
          // Resalta en negrita etiquetas tipo "Folio: RP-2026-0001"
          return segura.replace(
            /^([A-Za-zÁÉÍÓÚáéíóúÑñ0-9 /()-]{2,32}:)\s*(.+)$/,
            '<strong style="color:#0D1B3E;">$1</strong> $2',
          );
        })
        .join('<br />');
      return `<p style="margin:0 0 14px 0;color:#1E2430;font-size:14px;line-height:1.65;">${lineas}</p>`;
    })
    .join('');

  const bloqueBoton = urlPrincipal
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 18px 0;">
        <tr>
          <td align="center" bgcolor="#24529F" style="border-radius:10px;">
            <a href="${escaparHtml(urlPrincipal)}" target="_blank" rel="noopener noreferrer"
               style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;font-family:Arial,Helvetica,sans-serif;">
              ${etiquetaBoton(urlPrincipal)}
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 8px 0;color:#5A6578;font-size:12px;line-height:1.5;">
        Si el botón no funciona, copia y pega este enlace en tu navegador:<br />
        <a href="${escaparHtml(urlPrincipal)}" target="_blank" rel="noopener noreferrer"
           style="color:#24529F;word-break:break-all;text-decoration:underline;">
          ${escaparHtml(urlPrincipal)}
        </a>
      </p>
    `
    : '';

  const nombreTaller = escaparHtml(config.taller?.nombre || 'InfoFIX');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escaparHtml(asunto)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7FB;font-family:Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F4F7FB;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="max-width:560px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(13,27,62,0.06);">
          <!-- Cabecera InfoFIX -->
          <tr>
            <td style="background-color:#0D1B3E;padding:24px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td>
                    <span style="display:inline-block;background-color:#24529F;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:1px;padding:4px 9px;border-radius:6px;text-transform:uppercase;margin-bottom:8px;">
                      TALLER CERTIFICADO
                    </span>
                    <div style="color:#FFFFFF;font-size:22px;font-weight:700;letter-spacing:-0.3px;">
                      ${nombreTaller}
                    </div>
                    <div style="color:#CBD5E1;font-size:12px;margin-top:3px;">
                      Control y Trazabilidad de Reparaciones
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cuerpo -->
          <tr>
            <td style="padding:28px 32px 24px 32px;">
              <h1 style="margin:0 0 16px 0;color:#0B0D12;font-size:19px;font-weight:700;line-height:1.3;">
                ${escaparHtml(asunto)}
              </h1>
              ${parrafosHtml}
              ${bloqueBoton}
            </td>
          </tr>

          <!-- Pie de página -->
          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:18px 32px;">
              <p style="margin:0;color:#64748B;font-size:11px;line-height:1.6;">
                Este es un correo automático enviado por <strong style="color:#0D1B3E;">${nombreTaller}</strong>. Por favor no respondas directamente a este mensaje.
              </p>
              <p style="margin:6px 0 0 0;color:#94A3B8;font-size:11px;">
                InfoFIX · Protección de Datos Personales (LFPDPPP)
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Envía un correo mediante el puente HTTPS de Google Apps Script (evita bloqueo SMTP en Railway).
 *
 * @param {{para: string, asunto: string, texto: string, html: string}} correo
 * @returns {Promise<boolean>} true si Google Apps Script confirmó el envío.
 */
async function enviarPorWebhook({ para, asunto, texto, html }) {
  const webhookUrl = process.env.MAIL_WEBHOOK_URL;
  const webhookSecret = process.env.MAIL_WEBHOOK_SECRET || '';
  const nombreRemitente = config.taller?.nombre || 'InfoFIX';

  const respuesta = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      secret: webhookSecret,
      para,
      asunto,
      texto,
      html,
      nombre: nombreRemitente,
    }),
  });

  const data = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${respuesta.status}`);
  }
  return true;
}

/**
 * Envía un correo con plantilla HTML corporativa de InfoFIX y respaldo en texto plano.
 * Prioridad: pruebas -> Google Apps Script (MAIL_WEBHOOK_URL) -> SMTP -> consola.
 * Nunca lanza: regresa si se pudo enviar.
 *
 * @param {{para: string, asunto: string, texto: string, html?: string}} correo
 * @returns {Promise<boolean>} true si se envió (o se imprimió en consola en modo desarrollo).
 */
async function enviarCorreo({ para, asunto, texto, html }) {
  if (config.entorno === 'test') {
    bandejaPruebas.push({ para, asunto, texto });
    return true;
  }

  const contenidoHtml = html || construirHtmlInfoFIX(asunto, texto);

  // 1. Puente HTTPS vía Google Apps Script (producción en Railway)
  if (process.env.MAIL_WEBHOOK_URL) {
    try {
      return await enviarPorWebhook({ para, asunto, texto, html: contenidoHtml });
    } catch (err) {
      console.error(`No se pudo enviar el correo vía Apps Script a ${para}:`, err.message);
      return false;
    }
  }

  // 2. SMTP tradicional (entorno local o servidor con puertos SMTP abiertos)
  if (transporte) {
    try {
      await transporte.sendMail({
        from: config.smtp.remitente,
        to: para,
        subject: asunto,
        text: texto,
        html: contenidoHtml,
      });
      return true;
    } catch (err) {
      console.error(`No se pudo enviar el correo vía SMTP a ${para}:`, err.message);
      return false;
    }
  }

  // 3. Modo desarrollo sin credenciales
  console.log(`\n--- Correo (modo desarrollo, sin SMTP ni Webhook) ---\nPara: ${para}\nAsunto: ${asunto}\n\n${texto}\n---\n`);
  return true;
}

module.exports = { enviarCorreo, bandejaPruebas, construirHtmlInfoFIX };
