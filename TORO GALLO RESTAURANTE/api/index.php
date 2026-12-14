<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

ini_set('display_errors', '0');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');

try {
    $action = trim((string)($_GET['action'] ?? ''));
    $method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

    if ($action === '') {
        Response::error('Indica una acción de la API.', 400);
    }

    require_once __DIR__ . '/routes/public.php';
    require_once __DIR__ . '/routes/admin.php';
    require_once __DIR__ . '/routes/driver.php';

    if (str_starts_with($action, 'driver/')) {
        handle_driver($action, $method);
    }

    if (str_starts_with($action, 'admin/')) {
        handle_admin($action, $method);
    }

    handle_public($action, $method);
} catch (PDOException $e) {
    error_log('TORO GALLO DB error: ' . $e->getMessage());
    Response::error('No se pudo conectar con el sistema. Intenta de nuevo en unos segundos.', 500);
} catch (Throwable $e) {
    error_log('TORO GALLO API error: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    Response::error('Ocurrió un error inesperado. Intenta nuevamente.', 500);
}
