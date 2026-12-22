# TORO GALLO · migración a Cloudflare (Workers + D1)

Rama `cloudflare-migration`. Reescribe el backend PHP/MySQL como un Worker de Cloudflare con base de datos D1 (SQLite).

## Estado por fases
| Fase | Contenido | Estado |
|---|---|---|
| 1 | Esquema y datos en D1, `bootstrap`, `health`, sitio de clientes (PWA) | **Hecho** |
| 2 | Pedidos (`order`, `order-status`), geolocalización, lealtad, favoritos, reseñas | Pendiente |
| 3a | Panel administrador (`/admin`): login, sesión, usuarios y permisos, ajustes (horario, tasa, zonas, Pago Móvil), cambio de clave | **Hecho** |
| 3b | Panel administrador: pedidos, resumen, menú, inventario, clientes, repartidores | Pendiente |
| 4a | Panel de repartidores (`/transporte`): registro con fotos, aprobación, acceso, disponibilidad, pedidos asignados y etapas de entrega; gestión desde el admin | **Hecho** |
| 4b | Subida de comprobantes de pago (depende de pedidos) | Pendiente |

Mientras una función no esté migrada, la API responde `501` con un mensaje claro.

## Estructura
- `migrations/0001_schema.sql` y `0002_seed.sql`: esquema y datos del catálogo (sin clientes, pedidos ni cuentas de cobro).
- `worker/src/index.js`: Worker (API + entrega del sitio). `worker/test.mjs`: prueba local con SQLite emulando D1.
- `public/`: sitio de clientes ya sin PHP.
- `wrangler.jsonc`: configuración (binding `DB` a `torogallo-db`).

## Notas técnicas
- **Archivos estáticos:** por ahora el Worker los toma de esta rama en GitHub (`raw.githubusercontent.com`) con caché en el borde. Es un puente temporal: el despliegue definitivo usará Workers Static Assets con el flujo `cloudflare-deploy.yml`.
- **R2 (comprobantes y fotos):** requiere activar R2 en el panel de Cloudflare. Mientras tanto las fotos se guardan en D1 (tabla `files`, máx. 1.4 MB; el navegador las reduce antes de enviarlas) y solo se sirven con sesión autorizada.
- **Contraseñas:** los hashes bcrypt de PHP no se pueden verificar en el plan gratuito de Workers (límite de CPU), así que el administrador usa PBKDF2 (100 000 iteraciones). Sesión en cookie firmada HttpOnly; la clave de firma vive en D1 (`app_secrets`).
- **Secretos:** nunca subir tokens ni contraseñas.
