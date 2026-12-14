<?php

/**
 * Repartidores ("Transporte"): registro, sesión, perfiles y pedidos asignados.
 * La sesión es independiente de la del panel administrativo.
 */
final class DriverService
{
    public const VEHICLE_TYPES = [
        'moto' => 'Moto',
        'carro' => 'Carro',
        'bicicleta' => 'Bicicleta',
        'otro' => 'Otro',
    ];

    public const STAGES = [
        'assigned' => 'Asignado',
        'at_restaurant' => 'Recibido en el restaurante',
        'on_route' => 'En camino',
        'delivered' => 'Entregado al cliente',
        'confirmed' => 'Entrega confirmada',
    ];

    public static function driver(): ?array
    {
        $id = $_SESSION['driver_id'] ?? null;
        if (!$id) {
            return null;
        }
        $stmt = Database::pdo()->prepare('SELECT * FROM drivers WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $driver = $stmt->fetch();
        if (!$driver || !(int)$driver['active']) {
            self::logout();
            return null;
        }
        Database::pdo()->prepare('UPDATE drivers SET last_seen_at = NOW() WHERE id = ?')->execute([$driver['id']]);
        return self::present($driver, true);
    }

    public static function requireDriver(): array
    {
        $driver = self::driver();
        if (!$driver) {
            Response::error('Debes iniciar sesión como repartidor.', 401);
        }
        return $driver;
    }

    public static function attempt(string $email, string $password): array
    {
        $attempts = $_SESSION['driver_login_attempts'] ?? ['count' => 0, 'until' => 0];
        if (($attempts['until'] ?? 0) > time()) {
            Response::error('Demasiados intentos. Espera unos minutos.', 429);
        }

        $stmt = Database::pdo()->prepare('SELECT * FROM drivers WHERE email = ? LIMIT 1');
        $stmt->execute([strtolower(trim($email))]);
        $driver = $stmt->fetch();
        if (!$driver || !password_verify($password, $driver['password_hash'])) {
            $attempts['count'] = (int)($attempts['count'] ?? 0) + 1;
            if ($attempts['count'] >= 6) {
                $attempts = ['count' => 0, 'until' => time() + 300];
            }
            $_SESSION['driver_login_attempts'] = $attempts;
            Response::error('Correo o contraseña incorrectos.', 401);
        }
        if (!(int)$driver['active']) {
            Response::error('Tu cuenta aún no está activada. El equipo de TORO GALLO debe aprobarla.', 403);
        }

        unset($_SESSION['driver_login_attempts']);
        session_regenerate_id(true);
        $_SESSION['driver_id'] = (int)$driver['id'];
        $_SESSION['driver_csrf'] = bin2hex(random_bytes(32));
        Database::pdo()->prepare('UPDATE drivers SET last_login_at = NOW(), last_seen_at = NOW() WHERE id = ?')
            ->execute([$driver['id']]);

        $current = self::driver();
        if ($current) {
            return $current;
        }
        return self::present($driver, true);
    }

    public static function register(array $payload): array
    {
        $pdo = Database::pdo();
        $name = trim((string)($payload['name'] ?? ''));
        $email = strtolower(trim((string)($payload['email'] ?? '')));
        $password = (string)($payload['password'] ?? '');
        $documentId = trim((string)($payload['document_id'] ?? ''));
        $phone = trim((string)($payload['phone'] ?? ''));
        $phoneNormalized = normalize_phone($phone);
        $vehicleType = (string)($payload['vehicle_type'] ?? 'moto');
        $brand = mb_substr(trim((string)($payload['vehicle_brand'] ?? '')), 0, 80);
        $model = mb_substr(trim((string)($payload['vehicle_model'] ?? '')), 0, 80);
        $color = mb_substr(trim((string)($payload['vehicle_color'] ?? '')), 0, 60);
        $plate = mb_strtoupper(mb_substr(trim((string)($payload['vehicle_plate'] ?? '')), 0, 30));

        if (mb_strlen($name) < 3) {
            Response::error('Escribe tu nombre y apellido.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Escribe un correo válido.');
        }
        if (strlen($password) < 8) {
            Response::error('La contraseña debe tener al menos 8 caracteres.');
        }
        if (mb_strlen($documentId) < 5) {
            Response::error('Indica tu cédula o documento de identidad.');
        }
        if (strlen($phoneNormalized) < 10) {
            Response::error('Indica un teléfono válido (ej. 0414-0000000).');
        }
        if (!isset(self::VEHICLE_TYPES[$vehicleType])) {
            $vehicleType = 'otro';
        }
        if ($plate === '') {
            Response::error('Indica la placa o identificación de tu vehículo.');
        }

        $exists = $pdo->prepare('SELECT id FROM drivers WHERE email = ? LIMIT 1');
        $exists->execute([$email]);
        if ($exists->fetch()) {
            Response::error('Ya existe una cuenta con ese correo.');
        }

        $pdo->prepare('
            INSERT INTO drivers (name, email, password_hash, document_id, phone, phone_normalized, vehicle_type, vehicle_brand, vehicle_model, vehicle_color, vehicle_plate, active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        ')->execute([
            mb_substr($name, 0, 160),
            $email,
            password_hash($password, PASSWORD_DEFAULT),
            mb_substr($documentId, 0, 40),
            mb_substr($phone, 0, 40),
            $phoneNormalized,
            $vehicleType,
            $brand,
            $model,
            $color,
            $plate,
        ]);
        $driverId = (int)$pdo->lastInsertId();

        $photo = self::decodeImage($payload['photo_data'] ?? null);
        $documentPhoto = self::decodeImage($payload['document_photo_data'] ?? null);
        if ($photo) {
            self::storePhoto($driverId, $photo, 'photo');
        }
        if ($documentPhoto) {
            self::storePhoto($driverId, $documentPhoto, 'document');
        }

        return [
            'pending' => true,
            'message' => 'Registro recibido. El equipo de TORO GALLO revisará tus datos y activará tu cuenta.',
        ];
    }

    public static function logout(): void
    {
        unset($_SESSION['driver_id'], $_SESSION['driver_csrf'], $_SESSION['driver_login_attempts']);
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
    }

    public static function csrf(): string
    {
        if (empty($_SESSION['driver_csrf'])) {
            $_SESSION['driver_csrf'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['driver_csrf'];
    }

    public static function requireCsrf(): void
    {
        self::requireDriver();
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? '');
        if (!is_string($token) || !hash_equals(self::csrf(), $token)) {
            Response::error('Token de seguridad inválido. Recarga la página.', 419);
        }
    }

    public static function sessionPayload(): array
    {
        $driver = self::requireDriver();
        $orders = self::assignedOrders((int)$driver['id']);
        return [
            'driver' => $driver,
            'csrf' => self::csrf(),
            'stats' => [
                'active' => count($orders['active']),
                'delivered_today' => (int)Database::pdo()->query("
                    SELECT COUNT(*) FROM orders
                    WHERE driver_id = " . (int)$driver['id'] . "
                      AND delivery_status = 'confirmed'
                      AND DATE(updated_at) = CURDATE()
                ")->fetchColumn(),
            ],
        ];
    }

    public static function present(array $driver, bool $withCounts = false): array
    {
        $driver['id'] = (int)$driver['id'];
        $driver['active'] = (int)$driver['active'];
        $driver['photo_url'] = public_upload_url($driver['photo_path'] ?? null);
        $driver['document_photo_url'] = public_upload_url($driver['document_photo_path'] ?? null);
        $driver['vehicle_type_label'] = self::VEHICLE_TYPES[$driver['vehicle_type'] ?? 'otro'] ?? 'Otro';
        $driver['availability_label'] = ($driver['availability'] ?? 'available') === 'available' ? 'Disponible' : 'Fuera de servicio';
        unset($driver['password_hash']);
        if ($withCounts) {
            $stmt = Database::pdo()->prepare("
                SELECT
                    SUM(CASE WHEN status NOT IN ('delivered','cancelled') THEN 1 ELSE 0 END) AS active_orders,
                    SUM(CASE WHEN delivery_status = 'confirmed' AND DATE(updated_at) = CURDATE() THEN 1 ELSE 0 END) AS delivered_today
                FROM orders WHERE driver_id = ?
            ");
            $stmt->execute([$driver['id']]);
            $counts = $stmt->fetch() ?: [];
            $driver['active_orders'] = (int)($counts['active_orders'] ?? 0);
            $driver['delivered_today'] = (int)($counts['delivered_today'] ?? 0);
        }
        return $driver;
    }

    public static function getDriver(int $id): ?array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM drivers WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $driver = $stmt->fetch();
        return $driver ? self::present($driver, true) : null;
    }

    public static function listDrivers(): array
    {        $rows = Database::pdo()->query('
            SELECT d.*,
                (SELECT COUNT(*) FROM orders o WHERE o.driver_id = d.id AND o.status NOT IN (\'delivered\',\'cancelled\')) AS active_orders,
                (SELECT COUNT(*) FROM orders o WHERE o.driver_id = d.id AND o.delivery_status = \'confirmed\' AND DATE(o.updated_at) = CURDATE()) AS delivered_today
            FROM drivers d
            ORDER BY d.active DESC, d.availability = \'available\' DESC, d.name
        ')->fetchAll();
        $drivers = array_map(fn($row) => self::present($row, false), $rows);
        $stats = [
            'total' => count($drivers),
            'active' => count(array_filter($drivers, fn($d) => (int)$d['active'] === 1)),
            'available' => count(array_filter($drivers, fn($d) => (int)$d['active'] === 1 && ($d['availability'] ?? '') === 'available')),
            'pending' => count(array_filter($drivers, fn($d) => (int)$d['active'] === 0)),
            'on_route' => (int)Database::pdo()->query("SELECT COUNT(*) FROM orders WHERE delivery_status IN ('at_restaurant','on_route')")->fetchColumn(),
        ];
        return [
            'drivers' => $drivers,
            'stats' => $stats,
            'vehicle_types' => self::VEHICLE_TYPES,
            'delivery_orders' => self::deliveryOrders(),
        ];
    }

    public static function deliveryOrders(): array
    {
        $stmt = Database::pdo()->query("
            SELECT o.id, o.code, o.status, o.delivery_status, o.customer_name, o.customer_phone,
                   o.delivery_address, o.delivery_zone_name, o.total_usd, o.driver_id, o.created_at,
                   d.name AS driver_name
            FROM orders o
            LEFT JOIN drivers d ON d.id = o.driver_id
            WHERE o.order_type = 'delivery' AND o.status NOT IN ('delivered','cancelled')
            ORDER BY o.created_at DESC
            LIMIT 60
        ");
        $rows = $stmt->fetchAll();
        foreach ($rows as &$row) {
            $row['id'] = (int)$row['id'];
            $row['driver_id'] = $row['driver_id'] !== null ? (int)$row['driver_id'] : null;
            $row['total_usd'] = (float)$row['total_usd'];
            $row['delivery_stage_label'] = self::stageLabel((string)$row['delivery_status']);
        }
        unset($row);
        return $rows;
    }

    public static function saveDriver(array $payload): array
    {
        $pdo = Database::pdo();
        $id = safe_int($payload['id'] ?? 0);
        $name = trim((string)($payload['name'] ?? ''));
        $email = strtolower(trim((string)($payload['email'] ?? '')));
        $password = (string)($payload['password'] ?? '');
        $documentId = mb_substr(trim((string)($payload['document_id'] ?? '')), 0, 40);
        $phone = mb_substr(trim((string)($payload['phone'] ?? '')), 0, 40);
        $phoneNormalized = normalize_phone($phone);
        $vehicleType = (string)($payload['vehicle_type'] ?? 'moto');
        $brand = mb_substr(trim((string)($payload['vehicle_brand'] ?? '')), 0, 80);
        $model = mb_substr(trim((string)($payload['vehicle_model'] ?? '')), 0, 80);
        $color = mb_substr(trim((string)($payload['vehicle_color'] ?? '')), 0, 60);
        $plate = mb_strtoupper(mb_substr(trim((string)($payload['vehicle_plate'] ?? '')), 0, 30));
        $availability = (string)($payload['availability'] ?? 'available');
        $active = array_key_exists('active', $payload) ? (!empty($payload['active']) ? 1 : 0) : 1;

        if (mb_strlen($name) < 3) {
            Response::error('Escribe el nombre completo del repartidor.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Escribe un correo válido.');
        }
        if (!$id && strlen($password) < 8) {
            Response::error('La contraseña debe tener al menos 8 caracteres.');
        }
        if ($password !== '' && strlen($password) < 8) {
            Response::error('La nueva contraseña debe tener al menos 8 caracteres.');
        }
        if (mb_strlen($documentId) < 5) {
            Response::error('Indica la cédula o documento del repartidor.');
        }
        if (strlen($phoneNormalized) < 10) {
            Response::error('Indica un teléfono válido.');
        }
        if ($plate === '') {
            Response::error('Indica la placa del vehículo.');
        }
        if (!isset(self::VEHICLE_TYPES[$vehicleType])) {
            $vehicleType = 'otro';
        }
        if (!in_array($availability, ['available', 'off_duty'], true)) {
            $availability = 'available';
        }

        $existing = null;
        if ($id) {
            $stmt = $pdo->prepare('SELECT * FROM drivers WHERE id = ?');
            $stmt->execute([$id]);
            $existing = $stmt->fetch();
            if (!$existing) {
                Response::error('Repartidor no encontrado.', 404);
            }
        }

        $unique = $pdo->prepare('SELECT id FROM drivers WHERE email = ? AND id <> ? LIMIT 1');
        $unique->execute([$email, $id]);
        if ($unique->fetch()) {
            Response::error('Ya existe un repartidor con ese correo.');
        }

        if ($id) {
            $fields = [
                $name, $email, $documentId, $phone, $phoneNormalized, $vehicleType,
                $brand, $model, $color, $plate, $availability, $active,
            ];
            if ($password !== '') {
                $pdo->prepare('
                    UPDATE drivers SET name=?, email=?, document_id=?, phone=?, phone_normalized=?,
                        vehicle_type=?, vehicle_brand=?, vehicle_model=?, vehicle_color=?, vehicle_plate=?,
                        availability=?, active=?, password_hash=? WHERE id=?
                ')->execute([...$fields, password_hash($password, PASSWORD_DEFAULT), $id]);
            } else {
                $pdo->prepare('
                    UPDATE drivers SET name=?, email=?, document_id=?, phone=?, phone_normalized=?,
                        vehicle_type=?, vehicle_brand=?, vehicle_model=?, vehicle_color=?, vehicle_plate=?,
                        availability=?, active=? WHERE id=?
                ')->execute([...$fields, $id]);
            }
        } else {
            $pdo->prepare('
                INSERT INTO drivers (name, email, password_hash, document_id, phone, phone_normalized,
                    vehicle_type, vehicle_brand, vehicle_model, vehicle_color, vehicle_plate, availability, active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ')->execute([
                $name, $email, password_hash($password, PASSWORD_DEFAULT), $documentId, $phone, $phoneNormalized,
                $vehicleType, $brand, $model, $color, $plate, $availability, $active,
            ]);
            $id = (int)$pdo->lastInsertId();
        }

        $photo = self::decodeImage($payload['photo_data'] ?? null);
        if ($photo) {
            self::removeFile($existing['photo_path'] ?? null);
            self::storePhoto($id, $photo, 'photo');
        } elseif (!empty($payload['remove_photo'])) {
            self::removeFile($existing['photo_path'] ?? null);
            $pdo->prepare('UPDATE drivers SET photo_path = NULL WHERE id = ?')->execute([$id]);
        }
        $documentPhoto = self::decodeImage($payload['document_photo_data'] ?? null);
        if ($documentPhoto) {
            self::removeFile($existing['document_photo_path'] ?? null);
            self::storePhoto($id, $documentPhoto, 'document');
        } elseif (!empty($payload['remove_document_photo'])) {
            self::removeFile($existing['document_photo_path'] ?? null);
            $pdo->prepare('UPDATE drivers SET document_photo_path = NULL WHERE id = ?')->execute([$id]);
        }

        return ['id' => $id];
    }

    public static function deleteDriver(int $id): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM drivers WHERE id = ?');
        $stmt->execute([$id]);
        $driver = $stmt->fetch();
        if (!$driver) {
            Response::error('Repartidor no encontrado.', 404);
        }
        $active = $pdo->prepare("SELECT COUNT(*) FROM orders WHERE driver_id = ? AND status NOT IN ('delivered','cancelled')");
        $active->execute([$id]);
        if ((int)$active->fetchColumn() > 0) {
            Response::error('No puedes eliminar un repartidor con pedidos activos. Reasigna sus pedidos primero.');
        }
        self::removeFile($driver['photo_path'] ?? null);
        self::removeFile($driver['document_photo_path'] ?? null);
        $pdo->prepare('DELETE FROM drivers WHERE id = ?')->execute([$id]);
    }

    public static function assignedOrders(int $driverId): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare("
            SELECT o.*, (SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id = o.id) AS items_count
            FROM orders o
            WHERE o.driver_id = ? AND o.status <> 'cancelled'
            ORDER BY (o.delivery_status IN ('delivered','confirmed')) ASC, o.created_at DESC
            LIMIT 80
        ");
        $stmt->execute([$driverId]);
        $rows = $stmt->fetchAll();
        $active = [];
        $history = [];
        foreach ($rows as $row) {
            $order = self::driverOrderSummary($row);
            if (in_array($order['delivery_status'], ['delivered', 'confirmed'], true) || $order['status'] === 'delivered') {
                $history[] = $order;
            } else {
                $active[] = $order;
            }
        }
        return ['active' => $active, 'history' => array_slice($history, 0, 30), 'stats' => [
            'active' => count($active),
            'delivered_today' => (int)Database::pdo()->query("
                SELECT COUNT(*) FROM orders
                WHERE driver_id = " . $driverId . "
                  AND delivery_status = 'confirmed'
                  AND DATE(updated_at) = CURDATE()
            ")->fetchColumn(),
        ]];
    }

    public static function orderDetail(int $orderId, int $driverId): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? AND driver_id = ? LIMIT 1');
        $stmt->execute([$orderId, $driverId]);
        $order = $stmt->fetch();
        if (!$order) {
            Response::error('Este pedido no está asignado a tu cuenta.', 404);
        }
        return OrderService::getOrderById($orderId);
    }

    public static function updateStage(int $orderId, int $driverId, string $stage, ?float $lat, ?float $lng, string $note = ''): array
    {
        return OrderService::setDeliveryStage($orderId, $driverId, $stage, $lat, $lng, $note);
    }

    public static function setAvailability(int $driverId, string $availability): array
    {
        if (!in_array($availability, ['available', 'off_duty'], true)) {
            Response::error('Disponibilidad inválida.');
        }
        Database::pdo()->prepare('UPDATE drivers SET availability = ? WHERE id = ?')->execute([$availability, $driverId]);
        $stmt = Database::pdo()->prepare('SELECT * FROM drivers WHERE id = ?');
        $stmt->execute([$driverId]);
        return self::present($stmt->fetch(), true);
    }

    public static function stageLabel(string $stage): string
    {
        return self::STAGES[$stage] ?? $stage;
    }

    private static function driverOrderSummary(array $order): array
    {
        $order['id'] = (int)$order['id'];
        $order['total_usd'] = (float)$order['total_usd'];
        $order['items_count'] = (int)$order['items_count'];
        $order['status_label'] = order_status_label($order['status']);
        $order['delivery_status'] = $order['delivery_status'] ?: 'assigned';
        $order['delivery_stage_label'] = self::stageLabel($order['delivery_status']);
        $order['delivery_lat'] = $order['delivery_lat'] !== null ? (float)$order['delivery_lat'] : null;
        $order['delivery_lng'] = $order['delivery_lng'] !== null ? (float)$order['delivery_lng'] : null;
        return $order;
    }

    private static function decodeImage(mixed $data): ?array
    {
        if (!is_string($data) || $data === '') {
            return null;
        }
        if (!preg_match('#^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$#', $data, $matches)) {
            Response::error('La foto debe ser JPG, PNG o WEBP.');
        }
        $binary = base64_decode($matches[2], true);
        if ($binary === false) {
            Response::error('La foto está dañada.');
        }
        $max = (int)app_config('app.max_proof_bytes', 5 * 1024 * 1024);
        if (strlen($binary) > $max) {
            Response::error('La foto supera el máximo permitido (5 MB).');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->buffer($binary);
        $ext = match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => null,
        };
        if ($ext === null) {
            Response::error('El archivo no es una imagen válida.');
        }
        return ['binary' => $binary, 'ext' => $ext];
    }

    private static function storePhoto(int $driverId, array $photo, string $kind): string
    {
        $uploads = rtrim((string)app_config('app.uploads_dir'), '/\\');
        $directory = $uploads . DIRECTORY_SEPARATOR . 'drivers';
        if (!is_dir($directory) && !mkdir($directory, 0775, true) && !is_dir($directory)) {
            throw new RuntimeException('No se pudo crear la carpeta de repartidores.');
        }
        $filename = $driverId . '-' . $kind . '-' . bin2hex(random_bytes(4)) . '.' . $photo['ext'];
        $path = $directory . DIRECTORY_SEPARATOR . $filename;
        if (file_put_contents($path, $photo['binary']) === false) {
            throw new RuntimeException('No se pudo guardar la foto.');
        }
        $relative = 'drivers/' . $filename;
        $column = $kind === 'document' ? 'document_photo_path' : 'photo_path';
        Database::pdo()->prepare("UPDATE drivers SET {$column} = ? WHERE id = ?")->execute([$relative, $driverId]);
        return $relative;
    }

    private static function removeFile(?string $path): void
    {
        if (!$path) {
            return;
        }
        $full = rtrim((string)app_config('app.uploads_dir'), '/\\') . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, ltrim($path, '/\\'));
        if (is_file($full)) {
            @unlink($full);
        }
    }
}
