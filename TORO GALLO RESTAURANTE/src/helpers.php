<?php

function app_config(?string $key = null): mixed
{
    static $config = null;
    if ($config === null) {
        $config = require __DIR__ . '/../config/config.php';
    }
    if ($key === null) {
        return $config;
    }
    $parts = explode('.', $key);
    $value = $config;
    foreach ($parts as $part) {
        if (!is_array($value) || !array_key_exists($part, $value)) {
            return null;
        }
        $value = $value[$part];
    }
    return $value;
}

function e(mixed $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function uuid_v4(): string
{
    $data = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

function normalize_phone(string $phone): string
{
    $digits = preg_replace('/\D+/', '', $phone) ?? '';
    if (str_starts_with($digits, '0') && strlen($digits) === 11) {
        $digits = '58' . substr($digits, 1);
    }
    if (str_starts_with($digits, '58') && strlen($digits) === 12) {
        return $digits;
    }
    if (strlen($digits) === 10) {
        return '58' . $digits;
    }
    return $digits;
}

function slugify(string $text): string
{
    $text = strtolower(trim($text));
    $text = strtr($text, [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n',
        'Á' => 'a', 'É' => 'e', 'Í' => 'i', 'Ó' => 'o', 'Ú' => 'u', 'Ñ' => 'n',
    ]);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
    return trim($text, '-') ?: 'item';
}

function money_round(float $value): float
{
    return round($value + 0.0000001, 2);
}

function json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return $_POST ?: [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        Response::error('El cuerpo de la solicitud no es válido.', 400);
    }
    return $data;
}

function now_local(): DateTimeImmutable
{
    return new DateTimeImmutable('now', new DateTimeZone(app_config('app.timezone') ?: 'America/Caracas'));
}

function day_key(DateTimeImmutable $date): string
{
    return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][(int)$date->format('N') - 1];
}

function public_upload_url(?string $path): ?string
{
    if (!$path) {
        return null;
    }
    $relative = 'uploads/' . ltrim(str_replace('\\', '/', $path), '/');
    $script = str_replace('\\', '/', (string)($_SERVER['SCRIPT_NAME'] ?? ''));
    if ($script === '') {
        return $relative;
    }
    $base = rtrim(str_replace('\\', '/', dirname(dirname($script))), '/');
    return ($base === '' ? '' : $base) . '/' . $relative;
}

function order_status_label(string $status): string
{
    return [
        'pending_confirmation' => 'Recibido',
        'confirmed' => 'Confirmado',
        'preparing' => 'En preparación',
        'ready' => 'Listo',
        'on_the_way' => 'En camino',
        'delivered' => 'Entregado',
        'cancelled' => 'Cancelado',
    ][$status] ?? $status;
}

function payment_status_label(string $status): string
{
    return [
        'pending' => 'Pago pendiente',
        'under_review' => 'Por verificar',
        'verified' => 'Pago verificado',
        'rejected' => 'Pago rechazado',
        'partial' => 'Pago parcial',
    ][$status] ?? $status;
}

function payment_method_label(string $method): string
{
    return [
        'pago_movil' => 'Pago Móvil',
        'zelle' => 'Zelle',
        'efectivo_usd' => 'Efectivo USD',
        'punto_venta' => 'Punto de venta',
        'c2p' => 'C2P',
    ][$method] ?? $method;
}

function order_type_label(string $type): string
{
    return [
        'delivery' => 'Delivery',
        'pickup' => 'Retiro Express',
        'dinein' => 'En el local',
    ][$type] ?? $type;
}

function safe_int(mixed $value, int $default = 0, int $min = PHP_INT_MIN, int $max = PHP_INT_MAX): int
{
    $n = (int)$value;
    if ($n < $min) {
        $n = $min;
    }
    if ($n > $max) {
        $n = $max;
    }
    return $n;
}

function safe_float(mixed $value, float $default = 0.0): float
{
    if (!is_numeric($value)) {
        return $default;
    }
    return (float)$value;
}
