# 🔐 Credenciales de Acceso — TORO GALLO Restaurante

> ⚠️ **ADVERTENCIA DE SEGURIDAD** ⚠️  
> Este archivo contiene credenciales sensibles del sistema.  
> **NO lo subas a repositorios públicos (GitHub, GitLab, Bitbucket).**  
> **NO lo compartas por canales no seguros.**  
> Cambia todas las contraseñas inmediatamente después del primer acceso en producción.

---

## 📋 Resumen de Tipos de Usuario

| Tipo de usuario | Módulo | URL de acceso | ¿Tiene credencial por defecto? |
|-----------------|--------|---------------|-------------------------------|
| **Administrador** | Panel Administrativo | `/admin/` | ✅ Sí (ver abajo) |
| **Repartidor** | Panel Transporte | `/transporte/` | ❌ No (registro propio) |
| **Cliente** | Sitio web público | `/index.php` | ❌ No (se crea al pedir) |

---

## 1️⃣ Panel Administrativo (`/admin/`)

### Usuario por defecto (Owner)

| Campo | Valor |
|-------|-------|
| **Rol** | Owner (Administrador total) |
| **Nombre** | Administrador TORO GALLO |
| **Email / Usuario** | `admin@torogallo.com` |
| **Contraseña** | `ToroGallo1979!` |
| **Estado** | Activo |
| **URL de acceso** | `https://tu-dominio.com/admin/` |

> ✅ Este usuario tiene acceso total a todos los módulos: pedidos, inventario, repartidores, ajustes, usuarios y permisos.

### Roles disponibles en el sistema

| Rol | Descripción | Permisos típicos |
|-----|-------------|------------------|
| **Owner** | Administrador total | Acceso a todo: pedidos, inventario, repartidores, ajustes, usuarios, permisos |
| **Manager** (Encargado) | Gestión operativa | Pedidos, menú, inventario, clientes, ajustes (sin gestionar usuarios) |
| **Cashier** (Cajero) | Atención y pagos | Atender pedidos, verificar pagos, consultar menú e inventario |

### Cómo crear nuevos usuarios administrativos

1. Inicia sesión como Owner en `https://tu-dominio.com/admin/`
2. Ve a **Usuarios** en el menú lateral
3. Haz clic en **Crear usuario**
4. Llena: nombre, email, contraseña, rol (Owner/Manager/Cashier) y permisos específicos
5. Guarda. El nuevo usuario podrá acceder a `/admin/` con sus propias credenciales

---

## 2️⃣ Panel de Repartidores / Delivery (`/transporte/`)

### Estado actual

| Campo | Valor |
|-------|-------|
| **Repartidores registrados** | Ninguno (base de datos vacía) |
| **Registro** | Los repartidores se registran por su cuenta en `/transporte/` |
| **Activación** | Quedan **pendientes de aprobación** hasta que el administrador los active desde el panel admin |

### Flujo de registro de un repartidor

1. El repartidor entra a `https://tu-dominio.com/transporte/`
2. Hace clic en **Registrarme**
3. Llena: nombre, cédula, correo, teléfono, contraseña, tipo de vehículo, placa
4. Su cuenta queda con `active = 0` (pendiente)
5. El administrador entra a `/admin/` → **Delivery / Repartidores**
6. Busca al repartidor y activa su cuenta (`active = 1`)
7. El repartidor ya puede iniciar sesión y ver pedidos asignados

### Cómo activar un repartidor (desde el admin)

1. Inicia sesión como administrador en `/admin/`
2. Ve a **Delivery / Repartidores**
3. Busca el repartidor en la tabla
4. Haz clic en **Editar** y marca **Activo = Sí**
5. O usa el toggle de activación en la fila del repartidor

---

## 3️⃣ Clientes (Sitio web público `/index.php`)

### Estado actual

| Campo | Valor |
|-------|-------|
| **Clientes registrados** | Ninguno (base de datos vacía) |
| **Registro** | Automático al realizar el primer pedido |

### Cómo se crea un cliente

1. El cliente entra a `https://tu-dominio.com/`
2. Agrega productos al carrito y hace clic en **Continuar con el pedido**
3. En el checkout, llena: nombre, teléfono, cédula, correo (opcional), dirección
4. Al confirmar el pedido, el sistema crea automáticamente el cliente en la base de datos con su teléfono normalizado
5. En pedidos futuros, el sistema reconoce su teléfono y muestra sus puntos de fidelidad e historial

---

## 4️⃣ Contraseñas por Defecto del Sistema (Resumen)

| Módulo | Usuario | Contraseña | Notas |
|--------|---------|------------|-------|
| Administración | `admin@torogallo.com` | `ToroGallo1979!` | Cambiar en producción |
| Repartidores | — | — | Registro independiente sin contraseña por defecto |
| Clientes | — | — | Sin cuenta previa, se crea al pedir |

---

## 🛡️ Acciones Obligatorias en Producción

Antes de poner el sistema en línea, el dueño del negocio **debe**:

1. **Cambiar la contraseña del administrador** inmediatamente después del primer login.
2. **Crear usuarios adicionales** solo si es necesario (Encargado, Cajero) con los permisos adecuados desde `admin/` → Usuarios.
3. **No usar la contraseña por defecto** en un entorno real.
4. **Habilitar HTTPS** en el dominio para proteger las sesiones y contraseñas.
5. **Eliminar este archivo** o almacenarlo en un lugar seguro y privado.

---

## 📝 Notas Adicionales

- Las contraseñas se almacenan **hasheadas** en la base de datos (no en texto plano).
- El sistema usa sesiones PHP con cookies seguras (`HttpOnly`, `SameSite=Lax`, `Secure` si HTTPS).
- Los endpoints del panel administrativo requieren token CSRF en todas las peticiones POST.
- Los repartidores tienen una sesión independiente de los administradores.
- Si olvidas la contraseña del administrador, deberás restablecerla directamente en la base de datos o contactar al desarrollador.

---

**Última actualización:** Diciembre 2026  
**Versión del sistema:** 1.1.3
