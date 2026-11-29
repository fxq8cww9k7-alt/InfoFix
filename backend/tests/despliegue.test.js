/**
 * @file despliegue.test.js
 * @description Pruebas de lo necesario para publicar en Internet (T26): el backend sirve el
 *              frontend compilado en la misma URL y limita los intentos fallidos de login.
 *              Uso: `npm test`
 * @task T26 (apoyo a QA T08)
 * @author María Fernanda González Rodríguez
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Frontend compilado de mentira, para no depender de haber corrido `npm run build`
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'infofix-dist-'));
fs.mkdirSync(path.join(dist, 'assets'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>InfoFIX</title><div id="root"></div>');
fs.writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), 'console.log("infofix")');

process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'secreto-de-pruebas';
process.env.FRONTEND_DIST = dist;
process.env.LIMITE_INTENTOS = '3';

const request = require('supertest');
const app = require('../src/app');

test('sirve el frontend compilado y manda las rutas de React a index.html', async () => {
  for (const ruta of ['/', '/login', '/ordenes/5', '/verificar/1b4e28ba-2fa1-41d2-883f-0016d3cca427']) {
    const res = await request(app).get(ruta);
    assert.equal(res.status, 200, ruta);
    assert.match(res.text, /<div id="root">/, ruta);
  }

  const js = await request(app).get('/assets/app-abc123.js');
  assert.equal(js.status, 200);
  assert.match(js.headers['cache-control'], /immutable/);

  // Un archivo de /assets que no existe no debe regresar index.html (rompería el navegador)
  assert.equal((await request(app).get('/assets/no-existe.js')).status, 404);
  // La API sigue respondiendo JSON, no el HTML del frontend
  const api = await request(app).get('/api/no-existe');
  assert.equal(api.status, 404);
  assert.equal(api.body.error, 'Ruta no encontrada');
  assert.equal((await request(app).get('/api/salud')).body.ok, true);
});

test('bloquea la IP tras varios logins fallidos (fuerza bruta)', async () => {
  const intento = () => request(app).post('/api/auth/login').send({ email: 'nadie@infofix.test', password: 'Mala1234' });

  for (let i = 0; i < 3; i += 1) assert.equal((await intento()).status, 401);

  const bloqueado = await intento();
  assert.equal(bloqueado.status, 429);
  assert.match(bloqueado.body.error, /Demasiados intentos/);
  assert.ok(Number(bloqueado.headers['retry-after']) > 0);

  // Cada ruta lleva su propio conteo: recuperar contraseña sigue disponible
  const recuperar = await request(app).post('/api/auth/recuperar').send({ email: 'nadie@infofix.test' });
  assert.equal(recuperar.status, 200);
});
