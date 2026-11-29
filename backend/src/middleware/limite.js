/**
 * @file limite.js
 * @description Límite de intentos fallidos en las rutas públicas de cuentas (login, registro y
 *              recuperación) para frenar ataques de fuerza bruta una vez que el sistema está en
 *              Internet. Solo cuentan las respuestas con error (4xx); entrar bien no gasta intentos.
 *              Se guarda en memoria: al reiniciar el servidor el conteo vuelve a cero.
 * @task T26 (RNF Seguridad)
 * @author María Fernanda González Rodríguez
 */
const { HttpError } = require('../utils/errores');

/**
 * Crea un middleware que bloquea una IP cuando acumula `maximo` respuestas con error dentro de
 * `ventanaMs`. Cada ruta que lo use lleva su propio conteo.
 *
 * @param {{maximo: number, ventanaMs: number}} opciones
 * @returns {import('express').RequestHandler}
 */
function limitarIntentos({ maximo, ventanaMs }) {
  /** @type {Map<string, {fallos: number, reinicia: number}>} */
  const registros = new Map();

  return (req, res, next) => {
    const ahora = Date.now();
    // Limpieza ocasional para que el mapa no crezca sin fin
    if (registros.size > 5000) {
      for (const [ip, r] of registros) if (r.reinicia <= ahora) registros.delete(ip);
    }

    const ip = req.ip || 'desconocida';
    let registro = registros.get(ip);
    if (!registro || registro.reinicia <= ahora) {
      registro = { fallos: 0, reinicia: ahora + ventanaMs };
      registros.set(ip, registro);
    }

    if (registro.fallos >= maximo) {
      const minutos = Math.ceil((registro.reinicia - ahora) / 60000);
      res.set('Retry-After', String(Math.ceil((registro.reinicia - ahora) / 1000)));
      return next(
        new HttpError(429, `Demasiados intentos. Espera ${minutos} minuto${minutos === 1 ? '' : 's'} e inténtalo de nuevo`),
      );
    }

    res.on('finish', () => {
      if (res.statusCode >= 400 && res.statusCode < 500 && res.statusCode !== 429) registro.fallos += 1;
    });
    next();
  };
}

module.exports = { limitarIntentos };
