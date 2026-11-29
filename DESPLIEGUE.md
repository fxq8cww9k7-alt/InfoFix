# Despliegue de InfoFIX en Internet con HTTPS (T26)

El ERS pide que el sistema esté **en Internet con HTTPS** durante la última semana del proyecto
y el día de la demostración. En producción **un solo servidor** (el backend) entrega la API,
las fotos (`/uploads`) y el frontend ya compilado (`frontend/dist`), así que todo vive en
**una sola URL https** y no hay problemas de CORS.

```
Navegador / celular ──https──▶ Hosting o ngrok ──▶ backend (Express :PORT)
                                                    ├─ /api/...     API REST
                                                    ├─ /uploads/... fotos de evidencia
                                                    └─ /...         frontend (React)
```

Scripts de la raíz del repo:

| Comando | Qué hace |
| :-- | :-- |
| `npm run build` | Instala dependencias del backend y del frontend y compila el frontend en `frontend/dist` |
| `npm start` | Arranca el backend (sirve API + frontend) |
| `npm run seed` | Crea el usuario de `SEED_USUARIO_*` (opcional; también se puede usar "Crear cuenta" con el código del taller) |

> `npm run build` deja el backend **sin dependencias de desarrollo** (no hay `supertest`).
> Para volver a correr las pruebas en tu computadora: `cd backend && npm ci`.

## Variables de entorno de producción

| Variable | Valor |
| :-- | :-- |
| `NODE_ENV` | `production` |
| `PUBLIC_BASE_URL` | La URL https pública, **sin `/` al final**. Los QR se generan con ella |
| `CORS_ORIGIN` | La misma URL https |
| `JWT_SECRET` | **Nuevo**, 32+ caracteres. Generar con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CODIGO_TALLER` | **Nuevo** (el de `.env.example` es público en GitHub) |
| `DB_PATH` | `/data/infofix.sqlite` (en un volumen persistente) |
| `UPLOADS_DIR` | `/data/uploads` (en el mismo volumen) |
| `TALLER_NOMBRE`, `TALLER_TELEFONO`, `TALLER_DIRECCION`, `TALLER_EMAIL` | Datos del taller para la nota y la página de estatus |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Opcional. Sin SMTP los correos solo se imprimen en los logs |

Con `NODE_ENV=production` el servidor **no arranca** si `JWT_SECRET` o `CODIGO_TALLER`
siguen con los valores de ejemplo.

Seguridad incluida: después de 10 intentos fallidos en 15 minutos (login, registro o
recuperación) esa IP recibe `429 Demasiados intentos` (`LIMITE_INTENTOS`, `LIMITE_MINUTOS`).

---

## Opción A — Railway (recomendada: siempre en línea)

1. Entra a <https://railway.com> e inicia sesión con GitHub (cuenta del dueño del repo o con acceso a él).
2. **New Project → Deploy from GitHub repo →** `InfoFix`.
3. En el servicio, **Settings**:
   - **Source → Branch:** `develop` (o `main` si ahí queda la versión final).
   - **Root Directory:** vacío (la raíz del repo).
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
4. **Volumen** (sin esto la base de datos y las fotos se borran en cada despliegue):
   clic derecho sobre el servicio → **Attach Volume** → *Mount path* `/data`.
5. **Variables:** agrega las de la tabla de arriba (`DB_PATH=/data/infofix.sqlite`,
   `UPLOADS_DIR=/data/uploads`, etc.). Railway pone `PORT` solo.
6. **Settings → Networking → Generate Domain.** Te da algo como
   `https://infofix-production.up.railway.app`. Copia esa URL en `PUBLIC_BASE_URL` y
   `CORS_ORIGIN` (Railway vuelve a desplegar al cambiar variables).
7. Abre la URL → **Crear cuenta** con el `CODIGO_TALLER` que pusiste. Ese es el primer usuario.
8. Prueba desde el celular: crea una orden, imprime la nota y escanea el QR.

Cada `push` a la rama elegida vuelve a desplegar automáticamente. Revisa el precio vigente
de Railway antes de la demo (tiene crédito de prueba; después es un plan de pago mensual).

## Opción B — ngrok desde una computadora del equipo (rápida, para la demo)

Funciona **solo mientras esa computadora esté prendida** con el servidor corriendo.

1. Crea cuenta en <https://ngrok.com>, instala ngrok y conecta tu cuenta:
   `ngrok config add-authtoken <tu-token>` (el token viene en el panel de ngrok).
2. En el panel de ngrok → **Domains**, reclama tu **dominio fijo gratis**
   (p. ej. `infofix-demo.ngrok-free.app`). Así los QR impresos no cambian.
3. En `backend/.env` cambia: `NODE_ENV=production`, `PUBLIC_BASE_URL` y `CORS_ORIGIN` a
   `https://<tu-dominio>`, y pon `JWT_SECRET` y `CODIGO_TALLER` nuevos.
4. Desde la raíz del repo: `npm run build` y luego `npm start`.
5. En otra terminal: `ngrok http --url=https://<tu-dominio> 3000`.

La versión gratis de ngrok muestra una pantalla de aviso ("You are about to visit…") la
primera vez que alguien abre el enlace; se da clic en **Visit Site** y continúa.

## Antes de la demo (checklist)

- [ ] La URL https abre el login desde un celular con datos móviles (no solo en la red de la escuela).
- [ ] `PUBLIC_BASE_URL` es la URL https: el QR de la nota abre `/estatus/...` y el del certificado `/verificar/...`.
- [ ] Una orden completa de prueba: fotos antes/después, pieza, garantía, entrega y certificado.
- [ ] Reiniciar el servicio y comprobar que la orden y las fotos siguen ahí (volumen bien montado).
- [ ] `JWT_SECRET` y `CODIGO_TALLER` nuevos; nadie los subió a GitHub.
