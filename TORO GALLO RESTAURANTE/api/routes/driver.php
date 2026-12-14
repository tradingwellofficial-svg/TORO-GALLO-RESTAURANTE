<?php

function handle_driver(string $action, string $method): void
{
    if ($action === 'driver/register') {
        if ($method !== 'POST') {
            Response::error('Método no permitido.', 405);
        }
        Response::ok(DriverService::register(json_body()));
    }

    if ($action === 'driver/login') {
        if ($method !== 'POST') {
            Response::error('Método no permitido.', 405);
        }
        $body = json_body();
        $driver = DriverService::attempt((string)($body['email'] ?? ''), (string)($body['password'] ?? ''));
        Response::ok(DriverService::sessionPayload());
    }

    if ($action === 'driver/logout') {
        DriverService::logout();
        Response::ok(['logged_out' => true]);
    }

    if ($action === 'driver/session') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        Response::ok(DriverService::sessionPayload());
    }

    if ($action === 'driver/orders') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $driver = DriverService::requireDriver();
        Response::ok(DriverService::assignedOrders((int)$driver['id']));
    }

    if ($action === 'driver/order') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $driver = DriverService::requireDriver();
        Response::ok(DriverService::orderDetail(safe_int($_GET['id'] ?? 0), (int)$driver['id']));
    }

    if ($action === 'driver/stage' && $method === 'POST') {
        DriverService::requireCsrf();
        $driver = DriverService::requireDriver();
        $body = json_body();
        $lat = isset($body['lat']) && is_numeric($body['lat']) ? (float)$body['lat'] : null;
        $lng = isset($body['lng']) && is_numeric($body['lng']) ? (float)$body['lng'] : null;
        $order = DriverService::updateStage(
            safe_int($body['order_id'] ?? 0),
            (int)$driver['id'],
            (string)($body['stage'] ?? ''),
            $lat,
            $lng,
            (string)($body['note'] ?? '')
        );
        Response::ok($order);
    }

    if ($action === 'driver/availability' && $method === 'POST') {
        DriverService::requireCsrf();
        $driver = DriverService::requireDriver();
        $body = json_body();
        Response::ok(DriverService::setAvailability((int)$driver['id'], (string)($body['availability'] ?? 'available')));
    }

    Response::error('Acción de transporte no encontrada.', 404);
}
