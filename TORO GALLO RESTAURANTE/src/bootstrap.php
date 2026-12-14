<?php
declare(strict_types=1);

require_once __DIR__ . '/helpers.php';

date_default_timezone_set(app_config('app.timezone') ?: 'America/Caracas');

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_name(app_config('app.session_name') ?: 'toro_gallo_admin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/Response.php';
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Installer.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Geo.php';
require_once __DIR__ . '/DriverService.php';
require_once __DIR__ . '/Settings.php';
require_once __DIR__ . '/Catalog.php';
require_once __DIR__ . '/InventoryService.php';
require_once __DIR__ . '/OrderService.php';
require_once __DIR__ . '/WhatsApp.php';
