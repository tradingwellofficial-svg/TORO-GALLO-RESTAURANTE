<?php

function handle_admin(string $action, string $method): void
{
    $pdo = Database::pdo();

    if ($action === 'admin/login') {
        if ($method !== 'POST') {
            Response::error('Método no permitido.', 405);
        }
        $body = json_body();
        $user = Auth::attempt((string)($body['email'] ?? ''), (string)($body['password'] ?? ''));
        Response::ok(Auth::sessionPayload($user));
    }

    if ($action === 'admin/session') {
        $user = Auth::requireUser();
        Response::ok(Auth::sessionPayload($user));
    }

    if ($action === 'admin/logout') {
        Auth::logout();
        Response::ok(['logged_out' => true]);
    }

    $user = Auth::requireUser();
    if ($method === 'POST') {
        Auth::requireCsrf();
    }

    $permissionMap = [
        'admin/dashboard' => 'dashboard.view',
        'admin/orders' => 'orders.view',
        'admin/order' => 'orders.view',
        'admin/order/status' => 'orders.manage',
        'admin/order/payment' => 'orders.payments',
        'admin/order/whatsapp' => 'orders.view',
        'admin/menu' => 'menu.view',
        'admin/product/save' => 'menu.manage',
        'admin/product/delete' => 'menu.manage',
        'admin/category/save' => 'menu.manage',
        'admin/category/delete' => 'menu.manage',
        'admin/inventory' => 'inventory.view',
        'admin/inventory/save' => 'inventory.manage',
        'admin/inventory/movement' => 'inventory.manage',
        'admin/customers' => 'customers.view',
        'admin/settings' => 'settings.view',
        'admin/settings/save' => 'settings.manage',
        'admin/drivers' => 'drivers.view',
        'admin/driver' => 'drivers.view',
        'admin/driver/save' => 'drivers.manage',
        'admin/driver/delete' => 'drivers.manage',
        'admin/order/assign' => 'orders.manage',
        'admin/users' => 'users.view',
        'admin/user/save' => 'users.manage',
        'admin/user/delete' => 'users.manage',
    ];
    if (isset($permissionMap[$action])) {
        Auth::requirePermission($user, $permissionMap[$action]);
    }

    if ($action === 'admin/dashboard') {
        Response::ok(OrderService::dashboard());
    }

    if ($action === 'admin/orders') {
        Response::ok(OrderService::adminList($_GET));
    }

    if ($action === 'admin/order') {
        $order = OrderService::adminDetail(safe_int($_GET['id'] ?? 0));
        Response::ok($order);
    }

    if ($action === 'admin/order/status' && $method === 'POST') {
        $body = json_body();
        $orderId = safe_int($body['order_id'] ?? 0);
        $status = (string)($body['status'] ?? '');
        $order = OrderService::updateStatus($orderId, $status, $user, (string)($body['note'] ?? ''));
        Response::ok($order);
    }

    if ($action === 'admin/order/payment' && $method === 'POST') {
        $body = json_body();
        $orderId = safe_int($body['order_id'] ?? 0);
        $paymentAction = (string)($body['action'] ?? 'verify');
        $order = OrderService::updatePaymentStatus($orderId, $paymentAction, $user, (string)($body['note'] ?? ''));
        Response::ok($order);
    }

    if ($action === 'admin/order/whatsapp') {
        $order = OrderService::adminDetail(safe_int($_GET['id'] ?? 0));
        Response::ok(['url' => WhatsApp::comandaUrl($order), 'message' => WhatsApp::comanda($order)]);
    }

    if ($action === 'admin/order/assign' && $method === 'POST') {
        $body = json_body();
        $order = OrderService::assignDriver(
            safe_int($body['order_id'] ?? 0),
            safe_int($body['driver_id'] ?? 0),
            $user,
            (string)($body['note'] ?? '')
        );
        Response::ok($order);
    }

    if ($action === 'admin/menu') {
        Response::ok(Catalog::adminMenu());
    }

    if ($action === 'admin/product/save' && $method === 'POST') {
        $result = Catalog::saveProduct(json_body());
        Response::ok($result);
    }

    if ($action === 'admin/product/delete' && $method === 'POST') {
        $body = json_body();
        Catalog::deleteProduct(safe_int($body['id'] ?? 0));
        Response::ok(['deleted' => true]);
    }

    if ($action === 'admin/category/save' && $method === 'POST') {
        $result = Catalog::saveCategory(json_body());
        Response::ok($result);
    }

    if ($action === 'admin/category/delete' && $method === 'POST') {
        $body = json_body();
        Catalog::deleteCategory(safe_int($body['id'] ?? 0));
        Response::ok(['deleted' => true]);
    }

    if ($action === 'admin/inventory') {
        Response::ok(InventoryService::adminPayload());
    }

    if ($action === 'admin/inventory/save' && $method === 'POST') {
        $result = InventoryService::saveItem(json_body());
        Response::ok($result);
    }

    if ($action === 'admin/inventory/movement' && $method === 'POST') {
        $body = json_body();
        $result = InventoryService::recordMovement(
            safe_int($body['inventory_item_id'] ?? 0),
            (string)($body['movement_type'] ?? ''),
            safe_float($body['quantity'] ?? 0),
            (string)($body['note'] ?? ''),
            (int)$user['id']
        );
        Response::ok($result);
    }

    if ($action === 'admin/customers') {
        Response::ok(OrderService::adminCustomers((string)($_GET['q'] ?? '')));
    }

    if ($action === 'admin/drivers') {
        Response::ok(DriverService::listDrivers());
    }

    if ($action === 'admin/driver') {
        $driver = DriverService::getDriver(safe_int($_GET['id'] ?? 0));
        if (!$driver) {
            Response::error('Repartidor no encontrado.', 404);
        }
        Response::ok($driver);
    }

    if ($action === 'admin/driver/save' && $method === 'POST') {
        Response::ok(DriverService::saveDriver(json_body()));
    }

    if ($action === 'admin/driver/delete' && $method === 'POST') {
        $body = json_body();
        DriverService::deleteDriver(safe_int($body['id'] ?? 0));
        Response::ok(['deleted' => true]);
    }

    if ($action === 'admin/users') {
        Response::ok(Auth::listUsers());
    }

    if ($action === 'admin/user/save' && $method === 'POST') {
        $result = Auth::saveUser(json_body(), $user);
        Response::ok($result);
    }

    if ($action === 'admin/user/delete' && $method === 'POST') {
        $body = json_body();
        Auth::deleteUser(safe_int($body['id'] ?? 0), $user);
        Response::ok(['deleted' => true]);
    }

    if ($action === 'admin/settings') {
        $zones = $pdo->query('SELECT * FROM delivery_zones ORDER BY sort_order, id')->fetchAll();
        foreach ($zones as &$zone) {
            $zone['fee'] = (float)$zone['fee'];
            $zone['eta_min'] = (int)$zone['eta_min'];
            $zone['eta_max'] = (int)$zone['eta_max'];
        }
        unset($zone);
        $settings = Settings::all();
        $settings['business_hours'] = Settings::hours();
        Response::ok([
            'settings' => $settings,
            'zones' => $zones,
            'payment_accounts' => Settings::paymentAccounts(false),
            'open_status' => Settings::openStatus(),
            'exchange_rate' => Settings::exchangeRate(),
        ]);
    }

    if ($action === 'admin/settings/save' && $method === 'POST') {
        $body = json_body();
        $settings = is_array($body['settings'] ?? null) ? $body['settings'] : [];
        if (isset($settings['exchange_rate']) && (float)$settings['exchange_rate'] <= 0) {
            Response::error('La tasa debe ser mayor a cero.');
        }
        if (isset($settings['business_hours']) && is_array($settings['business_hours'])) {
            $hours = $settings['business_hours'];
            $clean = [];
            foreach (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as $day) {
                $row = is_array($hours[$day] ?? null) ? $hours[$day] : [];
                $open = preg_match('/^\d{2}:\d{2}$/', (string)($row['open'] ?? '')) ? $row['open'] : '07:00';
                $close = preg_match('/^\d{2}:\d{2}$/', (string)($row['close'] ?? '')) ? $row['close'] : '23:00';
                $clean[$day] = [
                    'open' => $open,
                    'close' => $close,
                    'closed' => !empty($row['closed']),
                ];
            }
            $settings['business_hours'] = $clean;
        }
        Settings::update($settings);

        if (isset($body['zones']) && is_array($body['zones'])) {
            $pdo->beginTransaction();
            try {
                $pdo->exec('DELETE FROM delivery_zones');
                $stmt = $pdo->prepare('INSERT INTO delivery_zones (name, fee, eta_min, eta_max, center_lat, center_lng, radius_km, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
                foreach (array_values($body['zones']) as $i => $zone) {
                    $name = trim((string)($zone['name'] ?? ''));
                    if ($name === '') {
                        continue;
                    }
                    $zoneLat = Geo::validCoords($zone['center_lat'] ?? null, $zone['center_lng'] ?? null) ? round((float)$zone['center_lat'], 7) : null;
                    $zoneLng = $zoneLat !== null ? round((float)$zone['center_lng'], 7) : null;
                    $stmt->execute([
                        mb_substr($name, 0, 140),
                        max(0, safe_float($zone['fee'] ?? 0)),
                        safe_int($zone['eta_min'] ?? 30, 30, 5, 240),
                        safe_int($zone['eta_max'] ?? 50, 50, 5, 240),
                        $zoneLat,
                        $zoneLng,
                        max(0, min(60, safe_float($zone['radius_km'] ?? 0))),
                        array_key_exists('active', $zone) ? (!empty($zone['active']) ? 1 : 0) : 1,
                        $i + 1,
                    ]);
                }
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        if (array_key_exists('payment_accounts', $body) && is_array($body['payment_accounts'])) {
            $accounts = array_values($body['payment_accounts']);
            if (count($accounts) > 12) {
                Response::error('Puedes registrar hasta 12 cuentas de Pago Móvil.');
            }
            $pdo->beginTransaction();
            try {
                $pdo->exec("DELETE FROM payment_accounts WHERE method = 'pago_movil'");
                $stmt = $pdo->prepare('INSERT INTO payment_accounts (method, label, bank, phone, cedula, holder, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
                $firstActive = null;
                $sort = 0;
                foreach ($accounts as $account) {
                    if (!is_array($account)) {
                        continue;
                    }
                    $label = mb_substr(trim((string)($account['label'] ?? '')), 0, 80);
                    $bank = mb_substr(trim((string)($account['bank'] ?? '')), 0, 120);
                    $phone = mb_substr(trim((string)($account['phone'] ?? '')), 0, 40);
                    $cedula = mb_substr(trim((string)($account['cedula'] ?? '')), 0, 30);
                    $holder = mb_substr(trim((string)($account['holder'] ?? '')), 0, 120);
                    if ($label === '' && $bank === '' && $phone === '' && $cedula === '' && $holder === '') {
                        continue;
                    }
                    $sort++;
                    $active = array_key_exists('active', $account) ? (!empty($account['active']) ? 1 : 0) : 1;
                    $stmt->execute(['pago_movil', $label, $bank, $phone, $cedula, $holder, $active, $sort]);
                    if ($active && $firstActive === null) {
                        $firstActive = ['bank' => $bank, 'phone' => $phone, 'cedula' => $cedula, 'holder' => $holder];
                    }
                }
                $pdo->commit();
                if ($firstActive !== null) {
                    Settings::update([
                        'payment_pago_movil_bank' => $firstActive['bank'],
                        'payment_pago_movil_phone' => $firstActive['phone'],
                        'payment_pago_movil_cedula' => $firstActive['cedula'],
                        'payment_pago_movil_holder' => $firstActive['holder'],
                    ]);
                } else {
                    Settings::update([
                        'payment_pago_movil_bank' => '',
                        'payment_pago_movil_phone' => '',
                        'payment_pago_movil_cedula' => '',
                        'payment_pago_movil_holder' => '',
                    ]);
                }
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        Response::ok(['saved' => true]);
    }

    if ($action === 'admin/password' && $method === 'POST') {
        $body = json_body();
        $current = (string)($body['current_password'] ?? '');
        $new = (string)($body['new_password'] ?? '');
        if (strlen($new) < 8) {
            Response::error('La nueva contraseña debe tener al menos 8 caracteres.');
        }
        $stmt = $pdo->prepare('SELECT password_hash FROM admin_users WHERE id = ?');
        $stmt->execute([$user['id']]);
        $hash = (string)$stmt->fetchColumn();
        if (!password_verify($current, $hash)) {
            Response::error('La contraseña actual no es correcta.');
        }
        $pdo->prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?')
            ->execute([password_hash($new, PASSWORD_DEFAULT), $user['id']]);
        Response::ok(['updated' => true]);
    }

    Response::error('Acción administrativa no encontrada.', 404);
}
