# 🐂 TORO GALLO Restaurante

Sistema web completo de **pedidos, inventario, delivery y panel administrativo** para restaurantes.  
Desarrollado con **PHP vanilla + MySQL/MariaDB + JavaScript** (sin Node, sin procesos de compilación).

> Restaurante ubicado en **Yaritagua, Yaracuy, Venezuela** · Desde 1979.

---

## 📸 Vista rápida

| Módulo | URL | Descripción |
|--------|-----|-------------|
| **Sitio público (clientes)** | `index.php` | Catálogo, carrito, checkout con GPS y pagos |
| **Panel administrativo** | `admin/` | Pedidos, inventario, usuarios, ajustes |
| **Panel de repartidores** | `transporte/` | Asignación de pedidos y etapas de entrega |
| **API** | `api/index.php` | Endpoints JSON para el frontend |

---

## ✨ Características principales

### Para clientes (`index.php`)
- 🍽️ **Catálogo digital** con 13 categorías y 90+ productos
- 🛒 **Carrito persistente** en `localStorage` con revalidación de precios
- 📍 **Checkout con GPS/mapa**: geocodificación, zona de cobertura, tarifa y ETA en tiempo real
- 🔎 **Verificación de disponibilidad** antes de aprobar el pedido y habilitar el pago
- 💳 **Pago posterior a la aprobación**: bancos, exchanges (Binance, Bitget, OKX) y plataformas digitales configurables
- 🧾 **Reporte de pago y factura** con referencia única, trazabilidad y descarga
- 📱 **PWA instalable**: manifest, service worker, íconos y modo standalone
- ⭐ **Favoritos y reseñas** de productos y pedidos
- 🔢 **Seguimiento por código + teléfono**

### Para el dueño (`admin/`)
- 📦 **Gestión de pedidos**: estados, filtrado, comandas y comprobantes
- 📊 **Inventario en tiempo real**: stock, valor total, caducidad y movimientos
- 🛵 **Módulo Delivery / Repartidores**: fichas, disponibilidad y asignación de pedidos
- 👥 **Usuarios y permisos**: roles (Administrador, Encargado, Cajero) con control granular
- 💵 **Ajustes del negocio**: tasas, zonas, horarios y métodos de cobro ordenables, habilitables o archivables

### Flujo de pedido y pago
1. El cliente envía el pedido sin registrar ni desembolsar un pago.
2. Desde el seguimiento solicita la **Verificación de Pedido**; WhatsApp queda como consulta secundaria.
3. Un operador autorizado o administrador revisa y aprueba, observa o rechaza. Solo la aprobación habilita los datos activos de cobro.
4. Después de pagar, el cliente registra la referencia y el banco/plataforma. El servidor calcula el monto desde el pedido, evita referencias duplicadas y genera una factura persistida.
5. El equipo verifica el pago en administración; el estado y la factura se actualizan con trazabilidad.

### Para repartidores (`transporte/`)
- 📱 **Panel móvil independiente** con login propio
- 📋 **Pedidos asignados** con dirección y WhatsApp del cliente
- 🕒 **Etapas selladas con hora**: recibido → en camino → entregado → confirmado
- 📍 **Ruta en el mapa** y sincronización automática del pedido

---

## 🛠 Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Backend | PHP 7.4+ (vanilla, sin frameworks) |
| Base de datos | MySQL 5.7+ / MariaDB 10.2+ (PDO, sentencias preparadas) |
| Frontend | HTML5, CSS3, JavaScript vanilla |
| Mapas | Leaflet 1.9.4 (alojado localmente, sin CDN) |
| Geocodificación | Nominatim con caché local y throttle de sesión |
| PWA | Service Worker + Web App Manifest |
| Servidor | Apache (XAMPP local / cualquier hosting compartido) |

---

## 🚀 Despliegue rápido

### 1. Clonar el repositorio
```bash
git clone https://github.com/tradingwellofficial-svg/TORO-GALLO.git
cd TORO-GALLO
```

### 2. Configurar credenciales
Copia el archivo de ejemplo y edita con tus datos de hosting:
```bash
cp config/config.production.example.php config/config.php
```
Edita `config/config.php` con tu host, nombre de BD, usuario y contraseña.

### 3. Importar la base de datos
Crea una base de datos MySQL/MariaDB e importa:
```bash
mysql -u tu_usuario -p nombre_de_tu_bd < toro_gallo_restaurante.sql
```

> ⚠️ El archivo `.sql` **no se sube al repositorio** por contener datos sensibles. Genera tu propio dump o usa el instalador automático del sistema.

Al actualizar una instalación existente, ejecuta una sola vez `database/migrations/20261215_order_payment_workflow.sql` con una cuenta que pueda alterar tablas. Haz respaldo antes de aplicar la migración. En instalaciones locales con `auto_install` habilitado, `Installer::upgrade()` aplica los cambios de forma idempotente.

Si ya aplicaste esa migración antes de que se agregara el campo de red cripto, ejecuta `database/migrations/20261215_payment_account_network.sql`.

Si ya aplicaste las migraciones anteriores y necesitas habilitar PayPal como categoría independiente, ejecuta `database/migrations/20261215_payment_account_paypal_category.sql`.

### 4. Permisos de carpetas
```bash
chmod 755 uploads/ uploads/cache/geo/
```

El sistema ya no recibe fotos, documentos ni comprobantes adjuntos. Las columnas de adjuntos se eliminan de la base de datos; los archivos históricos se conservan físicamente en `uploads/`, pero ya no están vinculados a registros.

### 5. Acceder al sistema
- **Sitio público:** `https://tu-dominio.com/`
- **Panel admin:** `https://tu-dominio.com/admin/`
- **Credenciales admin:** `admin@torogallo.com` / `ToroGallo1979!` (cambiar en producción)

---

## 📁 Estructura del proyecto

```
.
├── index.php                      # Sitio público (clientes)
├── admin/                         # Panel administrativo
├── transporte/                    # Panel de repartidores
├── api/                           # Endpoints JSON
├── assets/
│   ├── css/ (app.css, admin.css, driver.css)
│   ├── js/ (app.js, admin.js, driver.js)
│   ├── img/ (logo, íconos, fotos del local)
│   └── vendor/leaflet/            # Leaflet local
├── config/
│   ├── config.production.example.php
│   └── config.php                 # Crear a partir del ejemplo (NO subir)
├── src/                           # Lógica PHP (Auth, OrderService, DriverService, Geo, etc.)
├── database/                      # schema.sql y seed.php
├── uploads/                       # Caché de geocodificación y archivos históricos
├── .htaccess                      # Reglas de seguridad Apache
├── DEPLOY.md                      # Guía completa de despliegue
└── README.md                      # Este archivo
```

---

## 🔐 Seguridad

- Contraseñas hasheadas con `password_hash()`
- Sesiones PHP con `httponly`, `samesite=Lax` y `secure` (HTTPS)
- CSRF Token en todos los POST de admin y repartidor
- Validación de entrada en todas las entradas de usuario
- Consultas SQL con prepared statements (PDO)
- `.htaccess` bloquea acceso a carpetas sensibles (`/src/`, `/config/`, `*.sql`, etc.)

---

## 📄 Licencia

Este proyecto está bajo la licencia **MIT**. Consulta el archivo `LICENSE` para más detalles.

---

## 👨‍💻 Autor

**TORO GALLO Restaurante** · Yaritagua, Yaracuy, Venezuela  
Desde 1979 · `admin@torogallo.com` · `+58 412-5887722`
