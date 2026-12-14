<?php

function handle_public(string $action, string $method): void
{
    $pdo = Database::pdo();

    if ($action === 'bootstrap') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $menu = Catalog::publicMenu();
        $zonesStmt = $pdo->query('SELECT id, name, fee, eta_min, eta_max, center_lat, center_lng, radius_km FROM delivery_zones WHERE active = 1 ORDER BY sort_order, id');
        $zones = $zonesStmt->fetchAll();
        foreach ($zones as &$zone) {
            $zone['fee'] = (float)$zone['fee'];
            $zone['eta_min'] = (int)$zone['eta_min'];
            $zone['eta_max'] = (int)$zone['eta_max'];
            $zone['center_lat'] = $zone['center_lat'] !== null ? (float)$zone['center_lat'] : null;
            $zone['center_lng'] = $zone['center_lng'] !== null ? (float)$zone['center_lng'] : null;
            $zone['radius_km'] = (float)$zone['radius_km'];
        }
        unset($zone);
        Response::ok([
            'settings' => Settings::publicPayload(),
            'zones' => $zones,
            'categories' => $menu['categories'],
            'app' => [
                'version' => app_config('app.version'),
                'server_time' => now_local()->format(DATE_ATOM),
                'currency_base' => 'USD',
            ],
        ]);
    }

    if ($action === 'geo/reverse') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $lat = $_GET['lat'] ?? null;
        $lng = $_GET['lng'] ?? null;
        if (!Geo::validCoords($lat, $lng)) {
            Response::error('Coordenadas inválidas.');
        }
        $latitude = (float)$lat;
        $longitude = (float)$lng;
        $address = Geo::reverse($latitude, $longitude);
        $resolved = Geo::resolveZone($latitude, $longitude);
        $zone = $resolved['zone'] ? [
            'id' => (int)$resolved['zone']['id'],
            'name' => $resolved['zone']['name'],
            'fee' => (float)$resolved['zone']['fee'],
            'eta_min' => (int)$resolved['zone']['eta_min'],
            'eta_max' => (int)$resolved['zone']['eta_max'],
            'distance_km' => (float)($resolved['distance_km'] ?? 0),
        ] : null;
        Response::ok([
            'lat' => round($latitude, 7),
            'lng' => round($longitude, 7),
            'address' => $address['address'] ?? '',
            'label' => $address['label'] ?? '',
            'cached' => !empty($address['cached']),
            'zone' => $zone,
            'in_coverage' => !empty($resolved['in_coverage']),
            'distance_km' => $resolved['distance_km'] ?? null,
        ]);
    }

    if ($action === 'geo/search') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $query = trim((string)($_GET['q'] ?? ''));
        Response::ok(['results' => Geo::search($query)]);
    }

    if ($action === 'order' && $method === 'POST') {
        $attempts = $_SESSION['order_attempts'] ?? [];
        $attempts = array_values(array_filter($attempts, fn($time) => $time > time() - 600));
        if (count($attempts) >= 12) {
            Response::error('Hicimos muchos intentos de pedido. Escríbenos por WhatsApp para ayudarte.', 429);
        }
        $payload = json_body();
        $result = OrderService::create($payload);
        $attempts[] = time();
        $_SESSION['order_attempts'] = $attempts;
        Response::ok($result);
    }

    if ($action === 'order-status') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $order = OrderService::publicOrder((string)($_GET['code'] ?? ''), (string)($_GET['phone'] ?? ''));
        Response::ok($order);
    }

    if ($action === 'loyalty') {
        if ($method !== 'GET') {
            Response::error('Método no permitido.', 405);
        }
        $customer = OrderService::loyaltyLookup((string)($_GET['phone'] ?? ''));
        Response::ok($customer);
    }

    if ($action === 'health') {
        Response::ok(['version' => app_config('app.version'), 'time' => now_local()->format(DATE_ATOM)]);
    }

    /* ================= Favoritos ================= */

    if ($action === 'favorites/list' && $method === 'GET') {
        $phone = trim((string)($_GET['phone'] ?? ''));
        if ($phone === '') {
            Response::error('Indica tu teléfono.');
        }
        $customer = OrderService::customerByPhone($phone);
        if (!$customer) {
            Response::ok(['favorites' => []]);
        }
        $rows = $pdo->prepare('SELECT product_id FROM product_favorites WHERE customer_id = ? ORDER BY created_at DESC');
        $rows->execute([$customer['id']]);
        $favorites = $rows->fetchAll(PDO::FETCH_COLUMN);
        Response::ok(['favorites' => array_map('intval', $favorites)]);
    }

    if ($action === 'favorites/toggle' && $method === 'POST') {
        $body = json_body();
        $phone = trim((string)($body['phone'] ?? ''));
        $productId = safe_int($body['product_id'] ?? 0);
        if ($phone === '') {
            Response::error('Indica tu teléfono.');
        }
        if ($productId <= 0) {
            Response::error('Producto inválido.');
        }
        $customer = OrderService::customerByPhone($phone);
        if (!$customer) {
            Response::error('Cliente no encontrado.');
        }
        $exists = $pdo->prepare('SELECT id FROM product_favorites WHERE customer_id = ? AND product_id = ?');
        $exists->execute([$customer['id'], $productId]);
        if ($exists->fetchColumn()) {
            $pdo->prepare('DELETE FROM product_favorites WHERE customer_id = ? AND product_id = ?')->execute([$customer['id'], $productId]);
            Response::ok(['favorited' => false]);
        }
        $pdo->prepare('INSERT INTO product_favorites (customer_id, product_id) VALUES (?, ?)')->execute([$customer['id'], $productId]);
        Response::ok(['favorited' => true]);
    }

    /* ================= Reseñas de producto ================= */

    if ($action === 'reviews/product' && $method === 'GET') {
        $productId = safe_int($_GET['product_id'] ?? 0);
        if ($productId <= 0) {
            Response::error('Producto inválido.');
        }
        $rows = $pdo->prepare('
            SELECT r.id, r.rating, r.comment, r.created_at, c.name AS customer_name
            FROM product_reviews r
            JOIN customers c ON c.id = r.customer_id
            WHERE r.product_id = ?
            ORDER BY r.created_at DESC
        ');
        $rows->execute([$productId]);
        $reviews = $rows->fetchAll();
        foreach ($reviews as &$review) {
            $review['rating'] = (int)$review['rating'];
            $review['customer_name'] = $review['customer_name'] ? substr($review['customer_name'], 0, 1) . str_repeat('•', strlen($review['customer_name']) - 1) : 'Cliente';
        }
        unset($review);
        $avg = $pdo->prepare('SELECT AVG(rating) AS avg, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ?');
        $avg->execute([$productId]);
        $stats = $avg->fetch();
        Response::ok([
            'reviews' => array_values($reviews),
            'stats' => ['avg' => round((float)($stats['avg'] ?? 0), 1), 'count' => (int)($stats['cnt'] ?? 0)]
        ]);
    }

    if ($action === 'reviews/product' && $method === 'POST') {
        $body = json_body();
        $phone = trim((string)($body['phone'] ?? ''));
        $productId = safe_int($body['product_id'] ?? 0);
        $rating = safe_int($body['rating'] ?? 5);
        $comment = trim((string)($body['comment'] ?? ''));
        $orderId = isset($body['order_id']) ? safe_int($body['order_id']) : null;
        if ($phone === '') {
            Response::error('Indica tu teléfono.');
        }
        if ($productId <= 0) {
            Response::error('Producto inválido.');
        }
        if ($rating < 1 || $rating > 5) {
            Response::error('La calificación debe estar entre 1 y 5 estrellas.');
        }
        $customer = OrderService::customerByPhone($phone);
        if (!$customer) {
            Response::error('Cliente no encontrado.');
        }
        $pdo->prepare('INSERT INTO product_reviews (product_id, customer_id, order_id, rating, comment) VALUES (?, ?, ?, ?, ?)')
            ->execute([$productId, $customer['id'], $orderId, $rating, $comment]);
        Response::ok(['ok' => true]);
    }

    /* ================= Reseñas de pedido ================= */

    if ($action === 'reviews/order' && $method === 'GET') {
        $orderId = safe_int($_GET['order_id'] ?? 0);
        if ($orderId <= 0) {
            Response::error('Pedido inválido.');
        }
        $row = $pdo->prepare('
            SELECT r.*, c.name AS customer_name
            FROM order_reviews r
            JOIN customers c ON c.id = r.customer_id
            WHERE r.order_id = ?
        ');
        $row->execute([$orderId]);
        $review = $row->fetch();
        if (!$review) {
            Response::ok(['review' => null]);
        }
        $review['rating_food'] = (int)$review['rating_food'];
        $review['rating_service'] = (int)$review['rating_service'];
        $review['rating_delivery'] = (int)$review['rating_delivery'];
        Response::ok(['review' => $review]);
    }

    if ($action === 'reviews/order' && $method === 'POST') {
        $body = json_body();
        $phone = trim((string)($body['phone'] ?? ''));
        $orderId = safe_int($body['order_id'] ?? 0);
        $ratingFood = safe_int($body['rating_food'] ?? 5);
        $ratingService = safe_int($body['rating_service'] ?? 5);
        $ratingDelivery = safe_int($body['rating_delivery'] ?? 5);
        $comment = trim((string)($body['comment'] ?? ''));
        if ($phone === '') {
            Response::error('Indica tu teléfono.');
        }
        if ($orderId <= 0) {
            Response::error('Pedido inválido.');
        }
        if ($ratingFood < 1 || $ratingFood > 5 || $ratingService < 1 || $ratingService > 5 || $ratingDelivery < 1 || $ratingDelivery > 5) {
            Response::error('Todas las calificaciones deben estar entre 1 y 5 estrellas.');
        }
        $customer = OrderService::customerByPhone($phone);
        if (!$customer) {
            Response::error('Cliente no encontrado.');
        }
        $order = $pdo->prepare('SELECT id FROM orders WHERE id = ? AND customer_phone_normalized = ?')->execute([$orderId, $customer['phone_normalized']]);
        if (!$order->fetchColumn()) {
            Response::error('No puedes reseñar este pedido.');
        }
        $pdo->prepare('INSERT INTO order_reviews (order_id, customer_id, rating_food, rating_service, rating_delivery, comment) VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE rating_food = VALUES(rating_food), rating_service = VALUES(rating_service), rating_delivery = VALUES(rating_delivery), comment = VALUES(comment), created_at = CURRENT_TIMESTAMP')
            ->execute([$orderId, $customer['id'], $ratingFood, $ratingService, $ratingDelivery, $comment]);
        Response::ok(['ok' => true]);
    }

    Response::error('Acción no encontrada.', 404);
}
