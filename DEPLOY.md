# 📋 TORO GALLO · Guía de Despliegue en Producción

Este documento describe los pasos exactos para llevar el sistema **TORO GALLO Restaurante**
de entorno local (XAMPP) a un servidor de producción con dominio real y HTTPS.

---

## 📦 Estructura del proyecto para subir

```
torogallo/
├── index.php                      # Sitio público (clientes)
├── manifest.webmanifest           # PWA manifest
├── sw.js                          # Service Worker
├── favicon.ico                    # Ícono de pestaña
├── .htaccess                      # Reglas de seguridad Apache
├── DEPLOY.md                      # Esta guía
├── toro_gallo_restaurante.sql     # Volcado de base de datos (estructura + datos esenciales)
├── admin/                         # Panel administrativo
│   └── index.php
├── transporte/                    # Panel de repartidores
│   └── index.php
├── api/                           # Endpoints JSON
│   └── index.php
│   └── routes/
│       ├── public.php
│       ├── admin.php
│       └── driver.php
├── assets/
│   ├── css/ (app.css, admin.css, driver.css)
│   ├── js/ (app.js, admin.js, driver.js)
│   ├── img/ (logo, íconos, fotos del local)
│   └── vendor/leaflet/            # Leaflet local (sin CDN)
├── config/
│   ├── config.php                 # CONFIGURAR AQUÍ (ver paso 3)
│   └── config.production.example.php
├── src/                           # Lógica PHP (Auth, OrderService, DriverService, Geo, etc.)
├── database/
│   ├── schema.sql
│   └── migrations/                # Migraciones para instalaciones existentes
└── uploads/
    └── cache/geo/                 # Caché de geocodificación
```

El sistema ya no recibe archivos adjuntos ni conserva referencias a ellos en la base de datos. Los archivos históricos existentes en `uploads/` se mantienen en el disco y pueden borrarse manualmente cuando ya no se necesiten.

Antes de desplegar esta versión sobre una base existente, respalda la base de datos y ejecuta una sola vez:

```bash
mysql -u tu_usuario -p nombre_de_tu_bd < database/migrations/20261215_order_payment_workflow.sql
```

La migración agrega el flujo de verificación, métodos de cobro ampliados, referencias únicas e invoices sin borrar cuentas ni pagos históricos. Las instalaciones locales con `auto_install => true` aplican los cambios mediante `Installer::upgrade()`; en producción mantenlo desactivado y ejecuta la migración manualmente.

Si el flujo de pagos ya estaba instalado antes de agregar el campo de red de criptomoneda, ejecuta también `database/migrations/20261215_payment_account_network.sql`. Si estás instalando la migración del flujo por primera vez, no ejecutes la incremental por separado.

Si ya instalaste el flujo de pagos antes de habilitar la categoría PayPal, ejecuta una sola vez `database/migrations/20261215_payment_account_paypal_category.sql`. En instalaciones locales con `auto_install => true`, `Installer::upgrade()` amplía la categoría automáticamente sin modificar los métodos ni pagos históricos.

Al actualizar una base existente, la migración elimina automáticamente las columnas de adjuntos si `auto_install` está activado. Si está desactivado, ejecuta una sola vez (solo para columnas que aún existan):

```sql
ALTER TABLE drivers DROP COLUMN photo_path, DROP COLUMN document_photo_path;
ALTER TABLE payments DROP COLUMN proof_path;
```

---

## 🚀 Pasos de despliegue

### Paso 1 — Subir archivos al servidor

Sube todo el contenido del proyecto (excepto `generador_presentacion/` y archivos temporales)
al directorio público de tu hosting (`public_html`, `htdocs`, o la raíz de tu subdominio).

Puedes usar:
- **cPanel File Manager** → Subir ZIP y extraer
- **FTP/SFTP** (FileZilla, WinSCP, etc.)
- **SSH** (`rsync`, `scp`)

> Asegúrate de subir también los archivos ocultos (`.htaccess`).

---

### Paso 2 — Crear la base de datos e importar

1. Ingresa al panel de tu hosting (cPanel, Plesk, etc.).
2. Crea una nueva base de datos MySQL/MariaDB (por ejemplo: `usuario_toro_gallo`).
3. Crea un usuario de base de datos con contraseña segura.
4. Asigna todos los privilegios de ese usuario a la base de datos.
5. Importa el archivo `toro_gallo_restaurante.sql`:
   - **cPanel:** phpMyAdmin → Base de datos → Importar → Seleccionar archivo
   - **Línea de comando:** `mysql -u usuario -p nombre_db < toro_gallo_restaurante.sql`

> El archivo SQL incluye estructura y datos esenciales (categorías, productos, inventario,
> zonas de delivery, ajustes y el usuario administrador inicial).
> **No incluye datos de prueba** (clientes, pedidos, repartidores están vacíos).

---

### Paso 3 — Configurar credenciales de conexión

1. Renombra o copia `config/config.production.example.php` a `config/config.php`.
2. Abre `config/config.php` y rellena los valores de tu hosting:

```php
'db' => [
    'host' => 'localhost',        // o el host remoto que te dio tu hosting
    'port' => 3306,
    'name' => 'nombre_de_tu_bd',
    'user' => 'usuario_de_tu_bd',
    'pass' => 'contraseña_de_tu_bd',
],
'app' => [
    'env' => 'production',
    'debug' => false,             // OBLIGATORIO: false en producción
    'auto_install' => false,      // OBLIGATORIO: false en producción
    'timezone' => 'America/Caracas',
    'base_url' => 'https://tu-dominio.com',  // CAMBIAR por tu dominio real
],
```

> ⚠️ **Variables que DEBES rellenar obligatoriamente:**
> - `db.host`, `db.name`, `db.user`, `db.pass`
> - `app.base_url` (tu dominio real con https://)

---

### Paso 4 — Permisos de carpetas

Asegúrate de que el servidor web pueda escribir en estas carpetas:

| Carpeta | Propósito | Permiso recomendado |
|---------|-----------|---------------------|
| `uploads/cache/geo/` | Caché de direcciones (Nominatim) | 755 o 775 |

En cPanel: File Manager → Carpeta → Change Permissions → 755.

---

### Paso 5 — Probar el sitio

1. Abre `https://tu-dominio.com/index.php`
2. Verifica que cargue el menú, el mapa y el checkout.
3. Abre `https://tu-dominio.com/admin/`
4. Inicia sesión con:
   - **Usuario:** `admin@torogallo.com`
   - **Contraseña:** `ToroGallo1979!`
5. Verifica que puedas ver pedidos, inventario y repartidores.

---

## 🔐 Credenciales por defecto

| Módulo | Usuario | Contraseña |
|--------|---------|------------|
| Administración | `admin@torogallo.com` | `ToroGallo1979!` |

> Cambia la contraseña del administrador inmediatamente después del primer acceso.

---

## 🔒 Checklist de seguridad pre-producción

- [ ] `config/config.php` tiene `debug => false`
- [ ] `config/config.php` tiene `auto_install => false`
- [ ] `.htaccess` está subido (prohíbe acceso a `/src/`, `/config/`, `.sql`, etc.)
- [ ] Contraseña del admin cambiada
- [ ] HTTPS activo en el dominio (certificado SSL)
- [ ] `uploads/cache/geo/` tiene permisos de escritura

---

## 🛠 Solución de problemas comunes

| Problema | Solución |
|----------|----------|
| Error de conexión a la base de datos | Verifica `db.host`, `db.name`, `db.user`, `db.pass` en `config/config.php` |
| Página en blanco (error 500) | Revisa `error_log` del servidor; asegura `display_errors = Off` en producción |
| El mapa no carga | Verifica que `assets/vendor/leaflet/` se subió completo |
| Sesión no persiste | Asegura que `session.cookie_secure` esté activado solo si usas HTTPS |
| Las rutas de API fallan | Verifica que `api/index.php` sea accesible y que los JS usen rutas relativas |

---

## 📞 Soporte

El sistema fue desarrollado en **PHP vanilla + MySQL + JavaScript** sin dependencias de Node.js
ni procesos de compilación. Funciona en cualquier hosting compartido con PHP 7.4+ y MySQL 5.7+ / MariaDB 10.2+.

**Versión del sistema:** 1.1.14  
**Fecha de despliegue:** ___________________  
**Dominio:** https://_____________________
