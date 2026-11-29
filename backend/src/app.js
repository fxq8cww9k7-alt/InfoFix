/**
 * @file app.js
 * @description Aplicación Express (bloque 2.1): middlewares globales y montaje de rutas de la API.
 *              Se exporta sin `listen` para poder usarla en las pruebas.
 * @task T04
 * @author María Fernanda González Rodríguez
 */
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const config = require('./config');
const { requiereSesion } = require('./middleware/auth');
const { manejadorErrores, HttpError } = require('./utils/errores');
const ordenes = require('./services/ordenes.service');
const { texto } = require('./middleware/validar');

const app = express();

// T26: el hosting/ngrok termina el HTTPS y reenvía la petición; así req.ip es la del cliente
app.set('trust proxy', config.trustProxy);

app.use(cors({ origin: config.corsOrigin.split(',').map((o) => o.trim()) }));
app.use(express.json({ limit: '100kb' }));

// Fotos de evidencia; los nombres son UUID aleatorios, no se pueden adivinar
app.use('/uploads', express.static(config.uploadsDir, { index: false, dotfiles: 'deny' }));

app.get('/api/salud', (req, res) => res.json({ ok: true }));

// Rutas públicas
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/verificar', require('./routes/verificar.routes'));
app.use('/api/estatus', require('./routes/estatus.routes'));

// Rutas privadas (requieren JWT)
app.use('/api/clientes', requiereSesion, require('./routes/clientes.routes'));
app.use('/api/dispositivos', requiereSesion, require('./routes/dispositivos.routes'));
app.use('/api/ordenes', requiereSesion, require('./routes/ordenes.routes'));
app.use('/api/certificados', requiereSesion, require('./routes/certificados.routes'));
app.use('/api/notificaciones', requiereSesion, require('./routes/notificaciones.routes'));
app.get('/api/dashboard', requiereSesion, (req, res) =>
  res.json(ordenes.dashboard({ estado: texto(req.query.estado) || undefined })),
);

app.use('/api', () => {
  throw new HttpError(404, 'Ruta no encontrada');
});

// T26: en producción el mismo servidor entrega el frontend compilado (una sola URL https, sin CORS).
// En desarrollo no existe frontend/dist y el frontend lo sirve Vite en el puerto 5173.
const indexHtml = path.join(config.frontendDist, 'index.html');
if (fs.existsSync(indexHtml)) {
  // Los archivos de /assets llevan hash en el nombre: se pueden guardar en caché un año
  app.use('/assets', express.static(path.join(config.frontendDist, 'assets'), { immutable: true, maxAge: '1y' }));
  // Un archivo de /assets que no existe es 404, no index.html (el navegador lo tomaría como JS roto)
  app.use('/assets', (req, res) => res.status(404).end());
  app.use(express.static(config.frontendDist, { index: false }));
  // Rutas de React (/login, /ordenes/5, /verificar/:token...): siempre index.html
  app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
}

app.use(manejadorErrores);

module.exports = app;
