<?php
$config = require __DIR__ . '/../config/config.php';
$version = $config['app']['version'] ?? '1.1.0';
?>
<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>Transporte · TORO GALLO</title>
    <meta name="description" content="Panel móvil de repartidores TORO GALLO: pedidos asignados, etapas de entrega y confirmación.">
    <meta name="theme-color" content="#120d09">
    <meta name="color-scheme" content="dark">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <link rel="icon" href="../favicon.ico" sizes="48x48">
    <link rel="icon" href="../assets/img/favicon-32.png" type="image/png" sizes="32x32">
    <link rel="apple-touch-icon" href="../assets/img/apple-touch-icon.png">
    <link rel="stylesheet" href="../assets/css/driver.css?v=<?= htmlspecialchars($version, ENT_QUOTES, 'UTF-8') ?>">
</head>
<body>
<div class="driver-app" id="driverApp">
    <div class="driver-boot" id="driverBoot">
        <img src="../assets/img/logo-mark-192.png" alt="" width="58" height="58">
        <span class="driver-spinner"></span>
        <p>Conectando con TORO GALLO…</p>
    </div>

    <section class="driver-login" id="loginScreen" hidden>
        <div class="login-hero">
            <img src="../assets/img/logo-mark-192.png" alt="TORO GALLO" width="62" height="62">
            <span class="login-kicker">Transporte</span>
            <h1>Tu ruta,<br>en tus manos.</h1>
            <p>Pedidos asignados, direcciones y confirmación de entrega en tiempo real.</p>
        </div>

        <div class="login-card">
            <div class="login-tabs">
                <button class="login-tab is-active" type="button" data-auth-tab="login">Iniciar sesión</button>
                <button class="login-tab" type="button" data-auth-tab="register">Registrarme</button>
            </div>
            <div class="login-error" id="loginError" hidden></div>

            <form class="auth-form" id="loginForm">
                <label>Correo
                    <input class="driver-input" id="loginEmail" type="email" autocomplete="email" placeholder="repartidor@correo.com" required>
                </label>
                <label>Contraseña
                    <input class="driver-input" id="loginPassword" type="password" autocomplete="current-password" placeholder="Tu contraseña" required>
                </label>
                <button class="driver-btn driver-btn-primary" type="submit" id="loginSubmit">Entrar a mi ruta</button>
                <p class="login-foot">Solo cuentas activadas por TORO GALLO. Si acabas de registrarte, espera la aprobación.</p>
            </form>

            <form class="auth-form" id="registerForm" hidden>
                <div class="form-row two">
                    <label>Nombre y apellido
                        <input class="driver-input" id="regName" placeholder="Ej. Luis Contreras" required>
                    </label>
                    <label>Cédula / documento
                        <input class="driver-input" id="regDocument" placeholder="V-12345678" required>
                    </label>
                </div>
                <div class="form-row two">
                    <label>Correo
                        <input class="driver-input" id="regEmail" type="email" autocomplete="email" placeholder="repartidor@correo.com" required>
                    </label>
                    <label>Teléfono / WhatsApp
                        <input class="driver-input" id="regPhone" type="tel" inputmode="tel" placeholder="0414-0000000" required>
                    </label>
                </div>
                <label>Contraseña
                    <input class="driver-input" id="regPassword" type="password" minlength="8" autocomplete="new-password" placeholder="Mínimo 8 caracteres" required>
                </label>
                <div class="form-row three">
                    <label>Tipo de vehículo
                        <select class="driver-input" id="regVehicleType">
                            <option value="moto">Moto</option>
                            <option value="carro">Carro</option>
                            <option value="bicicleta">Bicicleta</option>
                            <option value="otro">Otro</option>
                        </select>
                    </label>
                    <label>Placa
                        <input class="driver-input" id="regPlate" placeholder="AE123CD" required>
                    </label>
                    <label>Color
                        <input class="driver-input" id="regColor" placeholder="Negro">
                    </label>
                </div>
                <div class="form-row two">
                    <label>Marca
                        <input class="driver-input" id="regBrand" placeholder="Ej. Yamaha">
                    </label>
                    <label>Modelo
                        <input class="driver-input" id="regModel" placeholder="Ej. FZ">
                    </label>
                </div>
                <div class="form-row two">
                    <label>Foto de perfil
                        <input class="driver-input driver-file" id="regPhoto" type="file" accept="image/jpeg,image/png,image/webp">
                    </label>
                    <label>Foto de tu documento
                        <input class="driver-input driver-file" id="regDocumentPhoto" type="file" accept="image/jpeg,image/png,image/webp">
                    </label>
                </div>
                <div class="register-preview" id="registerPreview" hidden>
                    <img id="regPhotoPreview" alt="Vista previa de perfil" hidden>
                    <img id="regDocPreview" alt="Vista previa del documento" hidden>
                </div>
                <button class="driver-btn driver-btn-primary" type="submit" id="registerSubmit">Enviar registro</button>
                <p class="login-foot">Tu cuenta quedará pendiente hasta que el equipo de TORO GALLO valide tus datos y active el acceso.</p>
            </form>
        </div>

        <a class="login-back" href="../index.php">← Volver a la tienda</a>
    </section>

    <section class="driver-shell" id="appScreen" hidden>
        <header class="driver-topbar">
            <div class="driver-id">
                <div class="driver-avatar" id="driverAvatar">R</div>
                <div>
                    <span class="driver-kicker">Transporte</span>
                    <strong id="driverName">Repartidor</strong>
                    <small id="driverVehicle">—</small>
                </div>
            </div>
            <button class="driver-icon-btn" type="button" id="logoutBtn" aria-label="Cerrar sesión">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/></svg>
            </button>
        </header>

        <main class="driver-main">
            <div class="driver-toast" id="driverToast" hidden></div>

            <div class="driver-toolbar">
                <button class="availability-toggle" type="button" id="availabilityBtn">
                    <span class="availability-dot"></span>
                    <span id="availabilityLabel">Disponible</span>
                </button>
                <button class="driver-btn driver-btn-ghost" type="button" id="refreshBtn">Actualizar</button>
            </div>

            <div class="driver-stats">
                <div class="driver-stat"><strong id="statActive">0</strong><span>Pedidos activos</span></div>
                <div class="driver-stat"><strong id="statToday">0</strong><span>Entregas hoy</span></div>
            </div>

            <div class="driver-tabs" role="tablist">
                <button class="driver-tab is-active" type="button" data-driver-tab="active" role="tab">En curso</button>
                <button class="driver-tab" type="button" data-driver-tab="history" role="tab">Historial</button>
            </div>

            <div class="driver-orders" id="ordersList">
                <div class="driver-empty">Cargando tus pedidos…</div>
            </div>
        </main>
    </section>

    <div class="driver-modal-root" id="driverModalRoot" hidden>
        <div class="driver-modal-backdrop" data-close-driver-modal></div>
        <div class="driver-modal" role="dialog" aria-modal="true" aria-label="Detalle del pedido">
            <div class="driver-modal-head">
                <div>
                    <span class="driver-kicker" id="modalKicker">Pedido</span>
                    <h2 id="modalTitle">Detalle</h2>
                </div>
                <button class="driver-icon-btn" type="button" data-close-driver-modal aria-label="Cerrar">✕</button>
            </div>
            <div class="driver-modal-body" id="driverModalBody"></div>
        </div>
    </div>
</div>

<script>
    window.DRIVER_CONFIG = {
        version: <?= json_encode($version) ?>,
        api: '../api/index.php?action='
    };
</script>
<script src="../assets/js/driver.js?v=<?= htmlspecialchars($version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
</body>
</html>
