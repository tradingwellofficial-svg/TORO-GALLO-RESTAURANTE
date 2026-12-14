<?php

final class OrderService
{
    private const TRANSITIONS = [
        'pending_confirmation' => ['confirmed', 'cancelled'],
        'confirmed' => ['preparing', 'cancelled'],
        'preparing' => ['ready', 'cancelled'],
        'ready' => ['on_the_way', 'delivered', 'cancelled'],
        'on_the_way' => ['delivered'],
        'delivered' => [],
        'cancelled' => [],
    ];

    public static function create(array $payload): array
    {
        $pdo = Database::pdo();
        $settings = Settings::all();
        $rate = Settings::exchangeRate();

        $orderType = (string)($payload['order_type'] ?? 'delivery');
        if (!in_array($orderType, ['delivery', 'pickup', 'dinein'], true)) {
            Response::error('Selecciona una modalidad de entrega válida.');
        }
        if ($orderType === 'delivery' && empty($settings['delivery_enabled'])) {
            Response::error('Delivery no está disponible en este momento.');
        }
        if ($orderType === 'pickup' && empty($settings['pickup_enabled'])) {
            Response::error('Retiro Express no está disponible en este momento.');
        }
        if ($orderType === 'dinein' && empty($settings['dinein_enabled'])) {
            Response::error('Consumo en local no está disponible en este momento.');
        }

        $customer = is_array($payload['customer'] ?? null) ? $payload['customer'] : [];
        $name = trim((string)($customer['name'] ?? ''));
        $phone = trim((string)($customer['phone'] ?? ''));
        $phoneNormalized = normalize_phone($phone);
        if ($name === '' || mb_strlen($name) < 2) {
            Response::error('Indica tu nombre completo.');
        }
        if (strlen($phoneNormalized) < 10) {
            Response::error('Indica un teléfono válido (ej. 0412-0000000).');
        }
        $email = trim((string)($customer['email'] ?? ''));
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('El correo no tiene un formato válido.');
        }
        $cedula = trim((string)($customer['cedula'] ?? ''));

        $itemsInput = is_array($payload['items'] ?? null) ? $payload['items'] : [];
        if (!$itemsInput) {
            Response::error('Tu pedido está vacío.');
        }
        $items = self::prepareItems($itemsInput);
        if (!$items) {
            Response::error('No pudimos validar los productos del pedido.');
        }
        InventoryService::assertOrderItemsAvailable($items);
        $subtotal = 0.0;
        foreach ($items as $item) {
            $subtotal += $item['line_total'];
        }
        $subtotal = money_round($subtotal);

        $deliveryFee = 0.0;
        $zoneId = null;
        $zoneName = null;
        $address = null;
        $reference = null;
        $deliveryLat = null;
        $deliveryLng = null;
        $dineinTable = null;
        $dineinGuests = null;
        $requestedTime = trim((string)($payload['requested_time'] ?? ''));

        if ($orderType === 'delivery') {
            $zoneIdInput = safe_int($payload['delivery_zone_id'] ?? 0);
            $stmt = $pdo->prepare('SELECT * FROM delivery_zones WHERE id = ? AND active = 1');
            $stmt->execute([$zoneIdInput]);
            $zone = $stmt->fetch();
            if (!$zone) {
                Response::error('Selecciona una zona de delivery válida.');
            }
            $zoneId = (int)$zone['id'];
            $zoneName = $zone['name'];
            $deliveryFee = money_round((float)$zone['fee']);
            $address = trim((string)($payload['delivery_address'] ?? ''));
            $reference = trim((string)($payload['delivery_reference'] ?? ''));
            if (mb_strlen($address) < 8) {
                Response::error('Escribe una dirección de entrega más completa.');
            }
            $latInput = $payload['delivery_lat'] ?? null;
            $lngInput = $payload['delivery_lng'] ?? null;
            if (Geo::validCoords($latInput, $lngInput)) {
                $deliveryLat = round((float)$latInput, 7);
                $deliveryLng = round((float)$lngInput, 7);
                $resolved = Geo::resolveZone($deliveryLat, $deliveryLng);
                if (!empty($resolved['in_coverage']) && is_array($resolved['zone'])) {
                    $zoneId = (int)$resolved['zone']['id'];
                    $zoneName = $resolved['zone']['name'];
                    $deliveryFee = money_round((float)$resolved['zone']['fee']);
                }
            }
            $minOrder = (float)($settings['delivery_min_order'] ?? 0);
            if ($minOrder > 0 && $subtotal < $minOrder) {
                Response::error('El mínimo de delivery es $' . number_format($minOrder, 2) . '.');
            }
        } elseif ($orderType === 'pickup') {
            $requestedTime = mb_substr($requestedTime ?: 'Lo antes posible (15-25 min)', 0, 80);
        } else {
            $dineinTable = trim((string)($payload['dinein_table'] ?? ''));
            if ($dineinTable === '') {
                Response::error('Indica el número o nombre de tu mesa.');
            }
            $dineinGuests = safe_int($payload['dinein_guests'] ?? 0, 0, 0, 80);
        }

        $total = money_round($subtotal + $deliveryFee);
        $payments = self::preparePayments($payload['payments'] ?? [], $total, $rate, $settings);

        $orderCode = self::generateOrderCode($pdo);
        $proofPayloads = [];
        foreach ($payments['items'] as $index => $payment) {
            if (!empty($payment['proof_data'])) {
                $proofPayloads[$index] = self::decodeProof($payment['proof_data']);
            }
        }

        $notes = trim((string)($payload['notes'] ?? ''));
        $notes = mb_substr($notes, 0, 800);

        $pdo->beginTransaction();
        try {
            $customerStmt = $pdo->prepare('
                INSERT INTO customers (name, phone, phone_normalized, email, cedula, orders_count)
                VALUES (?, ?, ?, ?, ?, 1)
                ON DUPLICATE KEY UPDATE
                    id = LAST_INSERT_ID(id),
                    name = VALUES(name),
                    email = IF(VALUES(email) = \'\', email, VALUES(email)),
                    cedula = IF(VALUES(cedula) = \'\', cedula, VALUES(cedula)),
                    orders_count = orders_count + 1
            ');
            $customerStmt->execute([$name, $phone, $phoneNormalized, $email ?: null, $cedula ?: null]);
            $customerId = (int)$pdo->lastInsertId();

            $pdo->prepare('
                INSERT INTO orders (
                    code, customer_id, customer_name, customer_phone, customer_phone_normalized,
                    customer_email, customer_cedula, order_type, status, payment_status, subtotal,
                    delivery_fee, discount, total_usd, exchange_rate, total_bs, delivery_zone_id,
                    delivery_zone_name, delivery_address, delivery_reference, delivery_lat, delivery_lng,
                    delivery_status, dinein_table, dinein_guests, requested_time, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ')->execute([
                $orderCode, $customerId, $name, $phone, $phoneNormalized, $email ?: null, $cedula ?: null,
                $orderType, 'pending_confirmation', $payments['order_payment_status'], $subtotal,
                $deliveryFee, 0, $total, $rate, money_round($total * $rate), $zoneId, $zoneName,
                $address, $reference, $deliveryLat, $deliveryLng,
                'unassigned',
                $dineinTable, $dineinGuests, $requestedTime ?: null, $notes ?: null,
            ]);
            $orderId = (int)$pdo->lastInsertId();

            $itemStmt = $pdo->prepare('
                INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, quantity, unit_price, line_total, notes, price_breakdown)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ');
            $optionStmt = $pdo->prepare('INSERT INTO order_item_options (order_item_id, group_name, option_name, price_delta) VALUES (?, ?, ?, ?)');
            foreach ($items as $item) {
                $itemStmt->execute([
                    $orderId,
                    $item['product_id'],
                    $item['variant_id'],
                    $item['product_name'],
                    $item['variant_name'],
                    $item['quantity'],
                    $item['unit_price'],
                    $item['line_total'],
                    $item['notes'] ?: null,
                    json_encode($item['breakdown'], JSON_UNESCAPED_UNICODE),
                ]);
                $orderItemId = (int)$pdo->lastInsertId();
                foreach ($item['options'] as $option) {
                    $optionStmt->execute([$orderItemId, $option['group_name'], $option['option_name'], $option['price_delta']]);
                }
            }

            $paymentStmt = $pdo->prepare('
                INSERT INTO payments (order_id, method, account_id, account_label, amount_usd, amount_bs, reference, bank, phone, cedula, proof_path, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ');
            foreach ($payments['items'] as $index => $payment) {
                $proofPath = null;
                if (isset($proofPayloads[$index])) {
                    $proofPath = self::storeProof($orderCode, $index, $proofPayloads[$index]);
                }
                $paymentStmt->execute([
                    $orderId,
                    $payment['method'],
                    $payment['account_id'],
                    $payment['account_label'],
                    $payment['amount_usd'],
                    money_round($payment['amount_usd'] * $rate),
                    $payment['reference'] ?: null,
                    $payment['bank'] ?: null,
                    $payment['phone'] ?: null,
                    $payment['cedula'] ?: null,
                    $proofPath,
                    $payment['status'],
                ]);
            }

            $pdo->prepare('INSERT INTO order_status_history (order_id, status, note, created_by) VALUES (?, \'pending_confirmation\', ?, \'Cliente\')')
                ->execute([$orderId, 'Pedido recibido desde la web.']);

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $fullOrder = self::getOrderById($orderId);
        $whatsappUrl = WhatsApp::comandaUrl($fullOrder);

        return [
            'order_id' => $orderId,
            'code' => $orderCode,
            'status' => 'pending_confirmation',
            'status_label' => order_status_label('pending_confirmation'),
            'payment_status' => $payments['order_payment_status'],
            'payment_status_label' => payment_status_label($payments['order_payment_status']),
            'subtotal' => $subtotal,
            'delivery_fee' => $deliveryFee,
            'total_usd' => $total,
            'exchange_rate' => $rate,
            'total_bs' => money_round($total * $rate),
            'whatsapp_url' => $whatsappUrl,
            'whatsapp_message' => WhatsApp::comanda($fullOrder),
        ];
    }

    private static function prepareItems(array $itemsInput): array
    {
        if (count($itemsInput) > 40) {
            Response::error('El pedido supera el máximo de 40 líneas. Divide el pedido o contáctanos.');
        }
        $pdo = Database::pdo();
        $prepared = [];
        foreach ($itemsInput as $raw) {
            $productId = safe_int($raw['product_id'] ?? 0);
            $quantity = safe_int($raw['qty'] ?? $raw['quantity'] ?? 1, 1, 1, 30);
            $stmt = $pdo->prepare('
                SELECT p.*, c.active AS category_active
                FROM products p INNER JOIN categories c ON c.id = p.category_id
                WHERE p.id = ?
            ');
            $stmt->execute([$productId]);
            $product = $stmt->fetch();
            if (!$product || !(int)$product['available'] || !(int)$product['category_active']) {
                Response::error('Uno de los productos ya no está disponible. Actualiza tu carrito.');
            }

            $variantId = safe_int($raw['variant_id'] ?? 0);
            $variantName = null;
            $basePrice = (float)$product['base_price'];
            $variantRows = $pdo->prepare('SELECT * FROM product_variants WHERE product_id = ? ORDER BY sort_order, id');
            $variantRows->execute([$productId]);
            $variants = $variantRows->fetchAll();
            if ($variants) {
                if (!$variantId) {
                    Response::error('Selecciona una presentación para ' . $product['name'] . '.');
                }
                $selectedVariant = null;
                foreach ($variants as $variant) {
                    if ((int)$variant['id'] === $variantId) {
                        $selectedVariant = $variant;
                        break;
                    }
                }
                if (!$selectedVariant) {
                    Response::error('La presentación de ' . $product['name'] . ' no es válida.');
                }
                $variantName = $selectedVariant['name'];
                $basePrice = (float)$selectedVariant['price'];
            } elseif ($variantId) {
                Response::error('Presentación inválida para ' . $product['name'] . '.');
            }

            $groupsStmt = $pdo->prepare('SELECT * FROM option_groups WHERE product_id = ? ORDER BY sort_order, id');
            $groupsStmt->execute([$productId]);
            $groups = $groupsStmt->fetchAll();
            $optionIdsInput = is_array($raw['option_ids'] ?? null) ? array_map('intval', $raw['option_ids']) : [];
            $optionIdsInput = array_values(array_unique($optionIdsInput));
            $selectedIds = [];
            $optionSnapshots = [];
            $breakdownGroups = [];
            $optionsTotal = 0.0;

            foreach ($groups as $group) {
                $optStmt = $pdo->prepare('SELECT * FROM options WHERE group_id = ? AND active = 1 ORDER BY sort_order, id');
                $optStmt->execute([$group['id']]);
                $groupOptions = $optStmt->fetchAll();
                $validMap = [];
                foreach ($groupOptions as $option) {
                    $validMap[(int)$option['id']] = $option;
                }
                $selected = [];
                foreach ($optionIdsInput as $selectedId) {
                    if (isset($validMap[$selectedId])) {
                        $selected[] = $validMap[$selectedId];
                    }
                }
                $count = count($selected);
                $min = (int)$group['min_select'];
                $max = (int)$group['max_select'];
                if ($group['group_type'] === 'single') {
                    $max = 1;
                }
                if (!empty($group['is_required']) && $count < max(1, $min)) {
                    Response::error('Completa la opción "' . $group['name'] . '" de ' . $product['name'] . '.');
                }
                if ($count < $min) {
                    Response::error('Selecciona al menos ' . $min . ' en "' . $group['name'] . '".');
                }
                if ($count > $max) {
                    Response::error('Selecciona máximo ' . $max . ' en "' . $group['name'] . '".');
                }
                if ($count === 0) {
                    continue;
                }

                $groupTotal = 0.0;
                if (($group['pricing_rule'] ?? 'standard') === 'three_for_2_50' && $count === 3) {
                    $groupTotal = 2.50;
                    $optionSnapshots[] = [
                        'group_name' => $group['name'],
                        'option_name' => '3 sabores adicionales (promo)',
                        'price_delta' => 2.50,
                    ];
                    $breakdownGroups[] = [
                        'name' => $group['name'],
                        'total' => 2.50,
                        'selections' => array_map(fn($o) => $o['name'], $selected),
                    ];
                } else {
                    foreach ($selected as $option) {
                        $delta = (float)$option['price_delta'];
                        $groupTotal += $delta;
                        $optionSnapshots[] = [
                            'group_name' => $group['name'],
                            'option_name' => $option['name'],
                            'price_delta' => money_round($delta),
                        ];
                    }
                    $breakdownGroups[] = [
                        'name' => $group['name'],
                        'total' => money_round($groupTotal),
                        'selections' => array_map(fn($o) => $o['name'], $selected),
                    ];
                }
                $optionsTotal += $groupTotal;
                foreach ($selected as $option) {
                    $selectedIds[] = (int)$option['id'];
                }
            }

            $unitPrice = money_round($basePrice + $optionsTotal);
            $lineTotal = money_round($unitPrice * $quantity);
            $prepared[] = [
                'product_id' => $productId,
                'variant_id' => $variantId ?: null,
                'product_name' => $product['name'],
                'variant_name' => $variantName,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'line_total' => $lineTotal,
                'notes' => mb_substr(trim((string)($raw['notes'] ?? '')), 0, 400),
                'options' => $optionSnapshots,
                'breakdown' => [
                    'base' => money_round($basePrice),
                    'variant' => $variantName,
                    'options_total' => money_round($optionsTotal),
                    'groups' => $breakdownGroups,
                ],
            ];
        }
        return $prepared;
    }

    private static function preparePayments(mixed $rawPayments, float $total, float $rate, array $settings): array
    {
        $allowed = [
            'pago_movil' => 'payment_pago_movil_enabled',
            'zelle' => 'payment_zelle_enabled',
            'efectivo_usd' => 'payment_cash_enabled',
            'punto_venta' => 'payment_pos_enabled',
            'c2p' => 'payment_c2p_enabled',
        ];
        if (!is_array($rawPayments) || !$rawPayments) {
            Response::error('Selecciona un método de pago.');
        }
        if (count($rawPayments) > 3) {
            Response::error('Máximo 3 métodos de pago por pedido.');
        }
        $normalized = [];
        $sum = 0.0;
        foreach (array_values($rawPayments) as $payment) {
            if (!is_array($payment)) {
                continue;
            }
            $method = (string)($payment['method'] ?? '');
            if (!isset($allowed[$method])) {
                Response::error('Método de pago no válido.');
            }
            if (empty($settings[$allowed[$method]])) {
                Response::error('El método ' . payment_method_label($method) . ' no está disponible.');
            }
            $amount = safe_float($payment['amount_usd'] ?? 0);
            if (count($rawPayments) === 1) {
                $amount = $total;
            }
            if ($amount <= 0) {
                Response::error('Indica el monto de cada método de pago.');
            }
            $reference = trim((string)($payment['reference'] ?? ''));
            if (in_array($method, ['pago_movil', 'zelle', 'c2p'], true) && $reference === '') {
                Response::error('Indica la referencia de ' . payment_method_label($method) . '.');
            }
            $accountId = safe_int($payment['account_id'] ?? 0);
            $accountLabel = null;
            if ($method === 'pago_movil') {
                $accounts = Settings::paymentAccounts(true);
                $account = null;
                if ($accountId > 0) {
                    foreach ($accounts as $candidate) {
                        if ((int)$candidate['id'] === $accountId) {
                            $account = $candidate;
                            break;
                        }
                    }
                }
                if (!$account && $accounts) {
                    $account = $accounts[0];
                }
                if ($account) {
                    $accountId = (int)$account['id'];
                    $accountLabel = trim((string)($account['label'] ?? ''));
                    if ($accountLabel === '') {
                        $accountLabel = trim((string)($account['bank'] ?? ''));
                    }
                }
            } else {
                $accountId = 0;
            }
            $normalized[] = [
                'method' => $method,
                'account_id' => $accountId > 0 ? $accountId : null,
                'account_label' => $accountLabel,
                'amount_usd' => money_round($amount),
                'reference' => mb_substr($reference, 0, 120),
                'bank' => mb_substr(trim((string)($payment['bank'] ?? '')), 0, 120),
                'phone' => mb_substr(trim((string)($payment['phone'] ?? '')), 0, 40),
                'cedula' => mb_substr(trim((string)($payment['cedula'] ?? '')), 0, 30),
                'proof_data' => $payment['proof_data'] ?? null,
                'status' => in_array($method, ['pago_movil', 'zelle', 'c2p'], true) ? 'under_review' : 'pending',
            ];
            $sum += $amount;
        }
        if (!$normalized) {
            Response::error('Selecciona un método de pago válido.');
        }
        if (count($normalized) > 1 && abs($sum - $total) > 0.02) {
            Response::error('La suma de los pagos no coincide con el total. Ajusta los montos.');
        }
        if (count($normalized) === 1) {
            $normalized[0]['amount_usd'] = money_round($total);
        }
        $anyDigital = false;
        foreach ($normalized as $payment) {
            if (in_array($payment['method'], ['pago_movil', 'zelle', 'c2p'], true)) {
                $anyDigital = true;
            }
        }
        return [
            'items' => $normalized,
            'order_payment_status' => $anyDigital ? 'under_review' : 'pending',
        ];
    }

    private static function decodeProof(mixed $data): array
    {
        if (!is_string($data) || $data === '') {
            Response::error('El comprobante no pudo leerse.');
        }
        if (!preg_match('#^data:(image/(?:jpeg|png|webp)|application/pdf);base64,([A-Za-z0-9+/=\r\n]+)$#', $data, $matches)) {
            Response::error('El comprobante debe ser JPG, PNG, WEBP o PDF.');
        }
        $binary = base64_decode($matches[2], true);
        if ($binary === false) {
            Response::error('El comprobante está dañado.');
        }
        $max = (int)app_config('app.max_proof_bytes', 5 * 1024 * 1024);
        if (strlen($binary) > $max) {
            Response::error('El comprobante supera el máximo de 5 MB.');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->buffer($binary);
        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!in_array($mime, $allowedMimes, true)) {
            Response::error('El archivo no es una imagen o PDF válido.');
        }
        $ext = match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'application/pdf' => 'pdf',
            default => 'bin',
        };
        return ['binary' => $binary, 'ext' => $ext];
    }

    private static function storeProof(string $orderCode, int $index, array $proof): string
    {
        $uploadDir = rtrim((string)app_config('app.uploads_dir'), '/\\') . DIRECTORY_SEPARATOR . 'proofs';
        if (!is_dir($uploadDir) && !mkdir($uploadDir, 0775, true) && !is_dir($uploadDir)) {
            throw new RuntimeException('No se pudo crear la carpeta de comprobantes.');
        }
        $safeCode = preg_replace('/[^A-Za-z0-9\-]/', '', $orderCode);
        $filename = $safeCode . '-' . ($index + 1) . '-' . bin2hex(random_bytes(4)) . '.' . $proof['ext'];
        $path = $uploadDir . DIRECTORY_SEPARATOR . $filename;
        if (file_put_contents($path, $proof['binary']) === false) {
            throw new RuntimeException('No se pudo guardar el comprobante.');
        }
        return 'proofs/' . $filename;
    }

    private static function generateOrderCode(PDO $pdo): string
    {
        for ($i = 0; $i < 20; $i++) {
            $code = 'TG-' . date('ymd') . '-' . random_int(1000, 9999);
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM orders WHERE code = ?');
            $stmt->execute([$code]);
            if (!(int)$stmt->fetchColumn()) {
                return $code;
            }
        }
        return 'TG-' . date('ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 6));
    }

    public static function getOrderById(int $orderId): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
        $stmt->execute([$orderId]);
        $order = $stmt->fetch();
        if (!$order) {
            throw new RuntimeException('Pedido no encontrado.');
        }
        return self::hydrateOrder($order);
    }

    private static function hydrateOrder(array $order): array
    {
        $pdo = Database::pdo();
        $orderId = (int)$order['id'];
        $itemsStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id');
        $itemsStmt->execute([$orderId]);
        $items = $itemsStmt->fetchAll();
        $optionsStmt = $pdo->prepare('SELECT * FROM order_item_options WHERE order_item_id = ? ORDER BY id');
        foreach ($items as &$item) {
            $optionsStmt->execute([$item['id']]);
            $item['options'] = $optionsStmt->fetchAll();
            $item['price_breakdown'] = json_decode((string)($item['price_breakdown'] ?? 'null'), true);
            $item['quantity'] = (int)$item['quantity'];
            $item['unit_price'] = (float)$item['unit_price'];
            $item['line_total'] = (float)$item['line_total'];
        }
        unset($item);

        $paymentsStmt = $pdo->prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id');
        $paymentsStmt->execute([$orderId]);
        $payments = $paymentsStmt->fetchAll();
        foreach ($payments as &$payment) {
            $payment['amount_usd'] = (float)$payment['amount_usd'];
            $payment['amount_bs'] = (float)$payment['amount_bs'];
            $payment['proof_url'] = public_upload_url($payment['proof_path']);
        }
        unset($payment);

        $historyStmt = $pdo->prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id');
        $historyStmt->execute([$orderId]);
        $history = $historyStmt->fetchAll();

        $eventsStmt = $pdo->prepare('
            SELECT e.*, d.name AS driver_name
            FROM order_delivery_events e
            LEFT JOIN drivers d ON d.id = e.driver_id
            WHERE e.order_id = ?
            ORDER BY e.created_at, e.id
        ');
        $eventsStmt->execute([$orderId]);
        $events = $eventsStmt->fetchAll();
        foreach ($events as &$event) {
            $event['driver_id'] = $event['driver_id'] !== null ? (int)$event['driver_id'] : null;
            $event['lat'] = $event['lat'] !== null ? (float)$event['lat'] : null;
            $event['lng'] = $event['lng'] !== null ? (float)$event['lng'] : null;
            $event['stage_label'] = DriverService::stageLabel((string)$event['stage']);
        }
        unset($event);

        $driver = null;
        if (!empty($order['driver_id'])) {
            $driverStmt = $pdo->prepare('SELECT id, name, phone, phone_normalized, photo_path, vehicle_type, vehicle_plate, availability FROM drivers WHERE id = ?');
            $driverStmt->execute([$order['driver_id']]);
            $driver = $driverStmt->fetch() ?: null;
            if ($driver) {
                $driver['id'] = (int)$driver['id'];
                $driver['photo_url'] = public_upload_url($driver['photo_path'] ?? null);
                $driver['vehicle_type_label'] = DriverService::VEHICLE_TYPES[$driver['vehicle_type'] ?? 'otro'] ?? 'Otro';
            }
        }

        $order['delivery_lat'] = $order['delivery_lat'] !== null ? (float)$order['delivery_lat'] : null;
        $order['delivery_lng'] = $order['delivery_lng'] !== null ? (float)$order['delivery_lng'] : null;
        $order['delivery_status'] = $order['delivery_status'] ?: 'unassigned';
        $order['delivery_status_label'] = DriverService::stageLabel($order['delivery_status']);
        $order['driver'] = $driver;
        $order['delivery_events'] = $events;

        $order['id'] = $orderId;
        $order['subtotal'] = (float)$order['subtotal'];
        $order['delivery_fee'] = (float)$order['delivery_fee'];
        $order['discount'] = (float)$order['discount'];
        $order['total_usd'] = (float)$order['total_usd'];
        $order['exchange_rate'] = (float)$order['exchange_rate'];
        $order['total_bs'] = (float)$order['total_bs'];
        $order['items'] = $items;
        $order['payments'] = $payments;
        $order['history'] = $history;
        $order['items_count'] = array_sum(array_map(fn($i) => $i['quantity'], $items));
        $order['status_label'] = order_status_label($order['status']);
        $order['payment_status_label'] = payment_status_label($order['payment_status']);
        $order['type_label'] = order_type_label($order['order_type']);
        return $order;
    }

    public static function publicOrder(string $code, string $phone): array
    {
        $normalized = normalize_phone($phone);
        if ($code === '' || strlen($normalized) < 10) {
            Response::error('Indica el código del pedido y el teléfono con el que lo hiciste.');
        }
        $stmt = Database::pdo()->prepare('SELECT * FROM orders WHERE code = ? AND customer_phone_normalized = ? LIMIT 1');
        $stmt->execute([strtoupper(trim($code)), $normalized]);
        $order = $stmt->fetch();
        if (!$order) {
            Response::error('No encontramos un pedido con esos datos.', 404);
        }
        $full = self::hydrateOrder($order);
        return [
            'code' => $full['code'],
            'status' => $full['status'],
            'status_label' => $full['status_label'],
            'payment_status' => $full['payment_status'],
            'payment_status_label' => $full['payment_status_label'],
            'order_type' => $full['order_type'],
            'type_label' => $full['type_label'],
            'customer_name' => $full['customer_name'],
            'subtotal' => $full['subtotal'],
            'delivery_fee' => $full['delivery_fee'],
            'total_usd' => $full['total_usd'],
            'total_bs' => $full['total_bs'],
            'exchange_rate' => $full['exchange_rate'],
            'delivery_zone_name' => $full['delivery_zone_name'],
            'delivery_address' => $full['delivery_address'],
            'delivery_status' => $full['delivery_status'],
            'delivery_status_label' => $full['delivery_status_label'],
            'driver_name' => $full['driver']['name'] ?? null,
            'delivery_events' => array_map(fn($e) => [
                'stage' => $e['stage'],
                'stage_label' => $e['stage_label'],
                'note' => $e['note'],
                'created_at' => $e['created_at'],
                'driver_name' => $e['driver_name'],
            ], $full['delivery_events']),
            'requested_time' => $full['requested_time'],
            'dinein_table' => $full['dinein_table'],
            'created_at' => $full['created_at'],
            'items' => array_map(function ($item) {
                return [
                    'product_name' => $item['product_name'],
                    'variant_name' => $item['variant_name'],
                    'quantity' => $item['quantity'],
                    'line_total' => $item['line_total'],
                    'options' => $item['options'],
                    'notes' => $item['notes'],
                ];
            }, $full['items']),
            'payments' => array_map(fn($p) => [
                'method' => $p['method'],
                'method_label' => payment_method_label($p['method']),
                'amount_usd' => $p['amount_usd'],
                'status' => $p['status'],
                'status_label' => payment_status_label($p['status'] === 'under_review' ? 'under_review' : ($p['status'] === 'verified' ? 'verified' : ($p['status'] === 'rejected' ? 'rejected' : 'pending'))),
            ], $full['payments']),
            'history' => array_map(fn($h) => [
                'status' => $h['status'],
                'status_label' => order_status_label($h['status']),
                'note' => $h['note'],
                'created_at' => $h['created_at'],
            ], $full['history']),
        ];
    }

    public static function loyaltyLookup(string $phone): array
    {
        $normalized = normalize_phone($phone);
        if (strlen($normalized) < 10) {
            Response::error('Indica un teléfono válido.');
        }
        $stmt = Database::pdo()->prepare('SELECT name, points, orders_count, total_spent FROM customers WHERE phone_normalized = ?');
        $stmt->execute([$normalized]);
        $customer = $stmt->fetch();
        if (!$customer) {
            return ['found' => false, 'points' => 0, 'orders_count' => 0, 'total_spent' => 0];
        }
        $firstName = explode(' ', trim($customer['name']))[0] ?? '';
        return [
            'found' => true,
            'name' => $firstName,
            'points' => (int)$customer['points'],
            'orders_count' => (int)$customer['orders_count'],
            'total_spent' => (float)$customer['total_spent'],
        ];
    }

    public static function customerByPhone(string $phone): ?array
    {
        $normalized = normalize_phone($phone);
        if (strlen($normalized) < 10) {
            return null;
        }
        $stmt = Database::pdo()->prepare('SELECT id, name, phone, phone_normalized FROM customers WHERE phone_normalized = ?');
        $stmt->execute([$normalized]);
        return $stmt->fetch() ?: null;
    }

    public static function adminList(array $filters): array
    {
        $pdo = Database::pdo();
        $where = [];
        $params = [];
        $status = (string)($filters['status'] ?? '');
        $allowedStatuses = ['pending_confirmation', 'confirmed', 'preparing', 'ready', 'on_the_way', 'delivered', 'cancelled'];
        if ($status !== '' && in_array($status, $allowedStatuses, true)) {
            $where[] = 'o.status = ?';
            $params[] = $status;
        }
        $paymentStatus = (string)($filters['payment_status'] ?? '');
        if (in_array($paymentStatus, ['pending', 'under_review', 'verified', 'rejected', 'partial'], true)) {
            $where[] = 'o.payment_status = ?';
            $params[] = $paymentStatus;
        }
        $search = trim((string)($filters['q'] ?? ''));
        if ($search !== '') {
            $where[] = '(o.code LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }
        $sql = 'SELECT o.*, (SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id = o.id) AS items_count,
                    d.name AS driver_name
                FROM orders o
                LEFT JOIN drivers d ON d.id = o.driver_id';
        if ($where) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY o.created_at DESC, o.id DESC LIMIT 100';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $orders = $stmt->fetchAll();
        foreach ($orders as &$order) {
            $order['total_usd'] = (float)$order['total_usd'];
            $order['total_bs'] = (float)$order['total_bs'];
            $order['status_label'] = order_status_label($order['status']);
            $order['payment_status_label'] = payment_status_label($order['payment_status']);
            $order['type_label'] = order_type_label($order['order_type']);
            $order['delivery_status'] = $order['delivery_status'] ?: 'unassigned';
            $order['delivery_status_label'] = DriverService::stageLabel($order['delivery_status']);
        }
        unset($order);
        return $orders;
    }

    public static function adminDetail(int $orderId): array
    {
        return self::getOrderById($orderId);
    }

    public static function updateStatus(int $orderId, string $newStatus, array $admin, string $note = ''): array
    {
        $pdo = Database::pdo();
        $allowed = ['pending_confirmation', 'confirmed', 'preparing', 'ready', 'on_the_way', 'delivered', 'cancelled'];
        if (!in_array($newStatus, $allowed, true)) {
            Response::error('Estado inválido.');
        }
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();
            if (!$order) {
                throw new RuntimeException('Pedido no encontrado.');
            }
            $current = $order['status'];
            if ($current !== $newStatus && !in_array($newStatus, self::TRANSITIONS[$current] ?? [], true)) {
                throw new RuntimeException('No se puede pasar de "' . order_status_label($current) . '" a "' . order_status_label($newStatus) . '".');
            }

            if ($newStatus === 'confirmed') {
                InventoryService::deductForOrder($orderId, (int)$admin['id']);
            }
            if ($newStatus === 'cancelled' && (int)$order['inventory_deducted'] === 1) {
                InventoryService::restoreForOrder($orderId, (int)$admin['id']);
            }

            $pdo->prepare('UPDATE orders SET status = ? WHERE id = ?')->execute([$newStatus, $orderId]);
            $message = trim($note) ?: 'Estado actualizado a ' . order_status_label($newStatus) . '.';
            $pdo->prepare('INSERT INTO order_status_history (order_id, status, note, created_by) VALUES (?, ?, ?, ?)')
                ->execute([$orderId, $newStatus, mb_substr($message, 0, 300), $admin['name']]);

            if ($newStatus === 'delivered') {
                self::awardLoyalty($orderId, $admin['name']);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        return self::getOrderById($orderId);
    }

    public static function assignDriver(int $orderId, int $driverId, array $admin, string $note = ''): array
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();
            if (!$order) {
                Response::error('Pedido no encontrado.', 404);
            }
            if ($order['order_type'] !== 'delivery') {
                Response::error('Solo los pedidos de delivery pueden asignarse a un repartidor.');
            }
            if (in_array($order['status'], ['delivered', 'cancelled'], true)) {
                Response::error('Este pedido ya está cerrado y no puede reasignarse.');
            }

            if ($driverId <= 0) {
                $pdo->prepare("UPDATE orders SET driver_id = NULL, delivery_status = 'unassigned' WHERE id = ?")->execute([$orderId]);
                $pdo->prepare("INSERT INTO order_delivery_events (order_id, driver_id, stage, note) VALUES (?, NULL, 'unassigned', ?)")
                    ->execute([$orderId, mb_substr(trim($note) ?: 'Repartidor retirado del pedido.', 0, 300)]);
                $pdo->prepare('INSERT INTO order_status_history (order_id, status, note, created_by) VALUES (?, ?, ?, ?)')
                    ->execute([$orderId, $order['status'], 'Pedido sin repartidor asignado.', $admin['name']]);
                $pdo->commit();
                return self::getOrderById($orderId);
            }

            $driverStmt = $pdo->prepare('SELECT * FROM drivers WHERE id = ? LIMIT 1');
            $driverStmt->execute([$driverId]);
            $driver = $driverStmt->fetch();
            if (!$driver || !(int)$driver['active']) {
                Response::error('Selecciona un repartidor activo.');
            }

            $pdo->prepare("UPDATE orders SET driver_id = ?, delivery_status = 'assigned' WHERE id = ?")
                ->execute([$driverId, $orderId]);
            $message = mb_substr(trim($note) ?: 'Pedido asignado a ' . $driver['name'] . '.', 0, 300);
            $pdo->prepare("INSERT INTO order_delivery_events (order_id, driver_id, stage, note) VALUES (?, ?, 'assigned', ?)")
                ->execute([$orderId, $driverId, $message]);
            $pdo->prepare('INSERT INTO order_status_history (order_id, status, note, created_by) VALUES (?, ?, ?, ?)')
                ->execute([$orderId, $order['status'], $message, $admin['name']]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        return self::getOrderById($orderId);
    }

    public static function setDeliveryStage(int $orderId, int $driverId, string $stage, ?float $lat, ?float $lng, string $note = ''): array
    {
        $allowed = ['at_restaurant', 'on_route', 'delivered', 'confirmed'];
        if (!in_array($stage, $allowed, true)) {
            Response::error('Etapa de entrega inválida.');
        }
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? AND driver_id = ? FOR UPDATE');
            $stmt->execute([$orderId, $driverId]);
            $order = $stmt->fetch();
            if (!$order) {
                Response::error('Este pedido no está asignado a tu cuenta.', 404);
            }
            if ($order['status'] === 'cancelled') {
                Response::error('El pedido fue cancelado.');
            }

            $driverStmt = $pdo->prepare('SELECT name FROM drivers WHERE id = ?');
            $driverStmt->execute([$driverId]);
            $driverName = (string)$driverStmt->fetchColumn();

            $current = $order['delivery_status'] ?: 'assigned';
            $required = [
                'at_restaurant' => ['assigned'],
                'on_route' => ['at_restaurant'],
                'delivered' => ['on_route'],
                'confirmed' => ['delivered'],
            ];
            if ($current === $stage) {
                Response::error('Ese paso ya quedó registrado.');
            }
            if (!in_array($current, $required[$stage], true)) {
                Response::error('Completa los pasos anteriores antes de marcar "' . DriverService::stageLabel($stage) . '".');
            }
            if ($stage !== 'confirmed' && $order['status'] === 'pending_confirmation') {
                Response::error('El restaurante aún no ha confirmado este pedido.');
            }
            if ($stage !== 'confirmed' && $order['status'] === 'delivered') {
                Response::error('El pedido ya fue marcado como entregado por el equipo.');
            }

            $latValue = Geo::validCoords($lat, $lng) ? round((float)$lat, 7) : null;
            $lngValue = Geo::validCoords($lat, $lng) ? round((float)$lng, 7) : null;
            $pdo->prepare('UPDATE orders SET delivery_status = ? WHERE id = ?')->execute([$stage, $orderId]);

            $defaultNotes = [
                'at_restaurant' => 'Pedido recibido en el restaurante.',
                'on_route' => 'Repartidor en camino al cliente.',
                'delivered' => 'Pedido entregado al cliente.',
                'confirmed' => 'Entrega confirmada con éxito.',
            ];
            $eventNote = mb_substr(trim($note) ?: $defaultNotes[$stage], 0, 300);
            $pdo->prepare('INSERT INTO order_delivery_events (order_id, driver_id, stage, note, lat, lng) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$orderId, $driverId, $stage, $eventNote, $latValue, $lngValue]);

            $statusNote = null;
            $newStatus = null;
            if ($stage === 'on_route' && $order['status'] !== 'on_the_way' && in_array($order['status'], ['confirmed', 'preparing', 'ready'], true)) {
                $newStatus = 'on_the_way';
                $statusNote = 'En camino con ' . $driverName . '.';
            } elseif ($stage === 'delivered' && $order['status'] !== 'delivered') {
                $newStatus = 'delivered';
                $statusNote = 'Pedido entregado por ' . $driverName . '.';
            } elseif ($stage === 'confirmed') {
                $statusNote = 'Entrega confirmada por ' . $driverName . '.';
            }

            if ($newStatus !== null) {
                $pdo->prepare('UPDATE orders SET status = ? WHERE id = ?')->execute([$newStatus, $orderId]);
                if ($newStatus === 'delivered') {
                    self::awardLoyalty($orderId, $driverName);
                }
            }
            if ($statusNote !== null) {
                $pdo->prepare('INSERT INTO order_status_history (order_id, status, note, created_by) VALUES (?, ?, ?, ?)')
                    ->execute([$orderId, $newStatus ?? $order['status'], mb_substr($statusNote, 0, 300), $driverName ?: 'Transporte']);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        return self::getOrderById($orderId);
    }

    private static function awardLoyalty(int $orderId, string $adminName): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
        $stmt->execute([$orderId]);
        $order = $stmt->fetch();
        if (!$order || (int)$order['loyalty_earned'] > 0 || !$order['customer_id']) {
            return;
        }
        $rate = (float)Settings::get('loyalty_rate', 1);
        $points = (int)floor((float)$order['total_usd'] * max(0, $rate));
        if ($points <= 0) {
            return;
        }
        $pdo->prepare('UPDATE customers SET points = points + ?, total_spent = total_spent + ? WHERE id = ?')
            ->execute([$points, $order['total_usd'], $order['customer_id']]);
        $pdo->prepare('INSERT INTO loyalty_transactions (customer_id, order_id, points, transaction_type, note) VALUES (?, ?, ?, \'earn\', ?)')
            ->execute([$order['customer_id'], $orderId, $points, 'Puntos por pedido ' . $order['code'] . ' · ' . $adminName]);
        $pdo->prepare('UPDATE orders SET loyalty_earned = ? WHERE id = ?')->execute([$points, $orderId]);
    }

    public static function updatePaymentStatus(int $orderId, string $action, array $admin, string $note = ''): array
    {
        if (!in_array($action, ['verify', 'reject'], true)) {
            Response::error('Acción de pago inválida.');
        }
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();
            if (!$order) {
                throw new RuntimeException('Pedido no encontrado.');
            }
            $paymentStatus = $action === 'verify' ? 'verified' : 'rejected';
            $paymentRowStatus = $action === 'verify' ? 'verified' : 'rejected';
            $pdo->prepare('UPDATE payments SET status = ?, verified_by = ?, verified_at = NOW(), note = ? WHERE order_id = ?')
                ->execute([$paymentRowStatus, $admin['id'], mb_substr($note, 0, 300) ?: null, $orderId]);
            $pdo->prepare('UPDATE orders SET payment_status = ? WHERE id = ?')->execute([$paymentStatus, $orderId]);
            $message = $action === 'verify' ? 'Pago verificado por ' . $admin['name'] . '.' : 'Pago rechazado por ' . $admin['name'] . '.';
            if ($note) {
                $message .= ' ' . $note;
            }
            $pdo->prepare('INSERT INTO order_status_history (order_id, status, note, created_by) VALUES (?, ?, ?, ?)')
                ->execute([$orderId, $order['status'], mb_substr($message, 0, 300), $admin['name']]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        return self::getOrderById($orderId);
    }

    public static function dashboard(): array
    {
        $pdo = Database::pdo();
        $today = $pdo->query("
            SELECT COUNT(*) AS orders_count,
                   COALESCE(SUM(total_usd),0) AS sales_usd,
                   COALESCE(AVG(total_usd),0) AS avg_ticket,
                   COALESCE(SUM(CASE WHEN payment_status = 'verified' THEN total_usd ELSE 0 END),0) AS verified_usd
            FROM orders
            WHERE DATE(created_at) = CURDATE() AND status <> 'cancelled'
        ")->fetch();
        $week = $pdo->query("
            SELECT COUNT(*) AS orders_count, COALESCE(SUM(total_usd),0) AS sales_usd
            FROM orders
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND status <> 'cancelled'
        ")->fetch();
        $yesterday = $pdo->query("
            SELECT COALESCE(SUM(total_usd),0) AS sales_usd
            FROM orders
            WHERE DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND status <> 'cancelled'
        ")->fetchColumn();
        $pendingPayments = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE payment_status IN ('pending','under_review','partial') AND status <> 'cancelled'")->fetchColumn();
        $pendingOrders = (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status IN ('pending_confirmation','confirmed','preparing','ready','on_the_way')")->fetchColumn();
        $customers = (int)$pdo->query('SELECT COUNT(*) FROM customers')->fetchColumn();
        $lowStock = $pdo->query('SELECT id, name, unit, stock, min_stock FROM inventory_items WHERE active = 1 AND stock <= min_stock ORDER BY stock ASC LIMIT 10')->fetchAll();
        $lowStockCount = (int)$pdo->query('SELECT COUNT(*) FROM inventory_items WHERE active = 1 AND stock <= min_stock')->fetchColumn();
        $topProducts = $pdo->query("
            SELECT oi.product_name, SUM(oi.quantity) AS qty, SUM(oi.line_total) AS revenue
            FROM order_items oi
            INNER JOIN orders o ON o.id = oi.order_id
            WHERE o.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND o.status <> 'cancelled'
            GROUP BY oi.product_name
            ORDER BY qty DESC
            LIMIT 6
        ")->fetchAll();
        $statusCounts = $pdo->query('SELECT status, COUNT(*) AS total FROM orders GROUP BY status')->fetchAll();
        $recent = self::adminList([]);
        $recent = array_slice($recent, 0, 6);
        $rate = Settings::exchangeRate();

        foreach ($topProducts as &$product) {
            $product['qty'] = (int)$product['qty'];
            $product['revenue'] = (float)$product['revenue'];
        }
        unset($product);

        return [
            'today' => [
                'orders_count' => (int)$today['orders_count'],
                'sales_usd' => (float)$today['sales_usd'],
                'sales_bs' => money_round((float)$today['sales_usd'] * $rate),
                'avg_ticket' => (float)$today['avg_ticket'],
                'verified_usd' => (float)$today['verified_usd'],
                'verified_bs' => money_round((float)$today['verified_usd'] * $rate),
                'yesterday_usd' => (float)$yesterday,
            ],
            'week' => [
                'orders_count' => (int)$week['orders_count'],
                'sales_usd' => (float)$week['sales_usd'],
                'sales_bs' => money_round((float)$week['sales_usd'] * $rate),
            ],
            'pending_payments' => $pendingPayments,
            'pending_orders' => $pendingOrders,
            'customers' => $customers,
            'low_stock_count' => $lowStockCount,
            'low_stock' => $lowStock,
            'top_products' => $topProducts,
            'status_counts' => $statusCounts,
            'recent_orders' => $recent,
            'exchange_rate' => $rate,
        ];
    }

    public static function adminCustomers(string $search = ''): array
    {
        $sql = 'SELECT id, name, phone, email, cedula, points, orders_count, total_spent, created_at, updated_at FROM customers';
        $params = [];
        if (trim($search) !== '') {
            $sql .= ' WHERE name LIKE ? OR phone LIKE ? OR email LIKE ?';
            $like = '%' . trim($search) . '%';
            $params = [$like, $like, $like];
        }
        $sql .= ' ORDER BY updated_at DESC, id DESC LIMIT 200';
        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }
}
