<?php

final class Installer
{
    public static function createDatabaseAndInstall(): void
    {
        $db = app_config('db');
        $dsn = sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $db['host'], $db['port']);
        $server = new PDO($dsn, $db['user'], $db['pass'], self::pdoOptions());
        $name = str_replace('`', '', $db['name']);
        $server->exec("CREATE DATABASE IF NOT EXISTS `{$name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");

        $pdo = new PDO($dsn . ';dbname=' . $name, $db['user'], $db['pass'], self::pdoOptions());
        self::migrate($pdo);
        self::seedIfNeeded($pdo);
    }

    public static function migrate(PDO $pdo): void
    {
        $schemaPath = __DIR__ . '/../database/schema.sql';
        $sql = file_get_contents($schemaPath);
        if ($sql === false) {
            throw new RuntimeException('No se pudo leer database/schema.sql');
        }
        $sql = preg_replace('/^--.*$/m', '', $sql) ?? $sql;
        $statements = preg_split('/;\s*(?=\r?\n|$)/', $sql) ?: [];
        foreach ($statements as $statement) {
            $statement = trim($statement);
            if ($statement !== '') {
                $pdo->exec($statement);
            }
        }
    }

    public static function seedIfNeeded(PDO $pdo): void
    {
        $count = (int)$pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();
        if ($count > 0) {
            return;
        }
        require_once __DIR__ . '/../database/seed.php';
        $pdo->beginTransaction();
        try {
            tg_seed($pdo);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public static function upgrade(PDO $pdo): void
    {
        self::migrate($pdo);
        self::ensureColumn($pdo, 'payments', 'account_id', 'INT UNSIGNED NULL AFTER `method`');
        self::ensureColumn($pdo, 'payments', 'account_label', 'VARCHAR(120) NULL AFTER `account_id`');
        self::ensureColumn($pdo, 'inventory_items', 'expiry_date', 'DATE NULL AFTER `unit_cost`');
        self::ensureColumn($pdo, 'admin_users', 'permissions', 'JSON NULL AFTER `role`');
        self::ensureColumn($pdo, 'delivery_zones', 'center_lat', 'DECIMAL(10,7) NULL AFTER `eta_max`');
        self::ensureColumn($pdo, 'delivery_zones', 'center_lng', 'DECIMAL(10,7) NULL AFTER `center_lat`');
        self::ensureColumn($pdo, 'delivery_zones', 'radius_km', 'DECIMAL(6,2) NOT NULL DEFAULT 3.00 AFTER `center_lng`');
        self::ensureColumn($pdo, 'orders', 'delivery_lat', 'DECIMAL(10,7) NULL AFTER `delivery_reference`');
        self::ensureColumn($pdo, 'orders', 'delivery_lng', 'DECIMAL(10,7) NULL AFTER `delivery_lat`');
        self::ensureColumn($pdo, 'orders', 'driver_id', 'INT UNSIGNED NULL AFTER `delivery_lng`');
        self::ensureColumn($pdo, 'orders', 'delivery_status', "ENUM('unassigned','assigned','at_restaurant','on_route','delivered','confirmed') NOT NULL DEFAULT 'unassigned' AFTER `driver_id`");

        $pdo->exec("INSERT IGNORE INTO settings (setting_key, setting_value) VALUES
            ('map_lat', '10.078600'),
            ('map_lng', '-69.126500'),
            ('map_zoom', '16')");

        $zoneGeo = [
            ['Yaritagua · Centro', 10.078600, -69.126500, 2.50],
            ['Cimarrón Andresote · vía de servicio', 10.088000, -69.118000, 3.00],
            ['La Villa / El Cardonal', 10.070000, -69.140000, 3.50],
            ['San Andrés / El Rodeo', 10.062000, -69.108000, 3.50],
            ['Guama', 10.095000, -69.095000, 4.00],
            ['Chivacoa', 10.155000, -68.895000, 7.00],
            ['Urachiche', 10.162000, -69.005000, 7.00],
        ];
        $zoneGeoStmt = $pdo->prepare('UPDATE delivery_zones SET center_lat = ?, center_lng = ?, radius_km = ? WHERE name = ? AND center_lat IS NULL');
        foreach ($zoneGeo as $row) {
            $zoneGeoStmt->execute([$row[1], $row[2], $row[3], $row[0]]);
        }
        $pdo->exec("UPDATE delivery_zones SET radius_km = 0 WHERE name LIKE 'Otra zona%'");

        $pdo->exec("UPDATE inventory_items SET unit = CASE
            WHEN LOWER(unit) IN ('kilo','kilos','kilogramo','kilogramos') THEN 'kg'
            WHEN LOWER(unit) IN ('gramo','gramos','gr') THEN 'g'
            WHEN LOWER(unit) IN ('litro','litros','lt','lts') THEN 'L'
            WHEN LOWER(unit) IN ('mililitro','mililitros','ml') THEN 'ml'
            WHEN LOWER(unit) IN ('unidad','unidades','un','paquete','paquetes') THEN 'und'
            WHEN LOWER(unit) = 'l' THEN 'L'
            ELSE unit END");

        $pdo->exec("CREATE TABLE IF NOT EXISTS product_favorites (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          customer_id INT UNSIGNED NOT NULL,
          product_id INT UNSIGNED NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uk_favorite_customer_product (customer_id, product_id),
          CONSTRAINT fk_fav_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE CASCADE,
          CONSTRAINT fk_fav_product FOREIGN KEY (product_id) REFERENCES products(id) ON UPDATE CASCADE ON DELETE CASCADE,
          INDEX idx_fav_customer (customer_id),
          INDEX idx_fav_product (product_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS product_reviews (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          product_id INT UNSIGNED NOT NULL,
          customer_id INT UNSIGNED NOT NULL,
          order_id BIGINT UNSIGNED NULL,
          rating TINYINT UNSIGNED NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
          comment TEXT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES products(id) ON UPDATE CASCADE ON DELETE CASCADE,
          CONSTRAINT fk_review_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE CASCADE,
          CONSTRAINT fk_review_order FOREIGN KEY (order_id) REFERENCES orders(id) ON UPDATE CASCADE ON DELETE SET NULL,
          INDEX idx_review_product (product_id),
          INDEX idx_review_customer (customer_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS order_reviews (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          order_id BIGINT UNSIGNED NOT NULL,
          customer_id INT UNSIGNED NOT NULL,
          rating_food TINYINT UNSIGNED NOT NULL DEFAULT 5 CHECK (rating_food BETWEEN 1 AND 5),
          rating_service TINYINT UNSIGNED NOT NULL DEFAULT 5 CHECK (rating_service BETWEEN 1 AND 5),
          rating_delivery TINYINT UNSIGNED NOT NULL DEFAULT 5 CHECK (rating_delivery BETWEEN 1 AND 5),
          comment TEXT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uk_order_review (order_id),
          CONSTRAINT fk_oreview_order FOREIGN KEY (order_id) REFERENCES orders(id) ON UPDATE CASCADE ON DELETE CASCADE,
          CONSTRAINT fk_oreview_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE CASCADE,
          INDEX idx_oreview_customer (customer_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("INSERT IGNORE INTO settings (setting_key, setting_value) VALUES
            ('map_lat', '10.086356'),
            ('map_lng', '-69.126849'),
            ('map_zoom', '17'),
            ('google_review_url', 'https://www.google.com/maps/place/Torogallo/@10.0863022,-69.1269092,20.56z/data=!4m8!3m7!1s0x8e875ac21f1e18bf:0x3b6f9cd9fba4ae1d!8m2!3d10.0863334!4d-69.1268465!9m1!1b1!16s/g/12hm6lrzz?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw==')");

        $pdo->exec("UPDATE settings SET setting_value = '10.086356' WHERE setting_key = 'map_lat'");
        $pdo->exec("UPDATE settings SET setting_value = '-69.126849' WHERE setting_key = 'map_lng'");
        $pdo->exec("UPDATE settings SET setting_value = '17' WHERE setting_key = 'map_zoom'");
    }

    private static function ensureColumn(PDO $pdo, string $table, string $column, string $definition): void
    {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
        $stmt->execute([$table, $column]);
        if ((int)$stmt->fetchColumn() === 0) {
            $pdo->exec("ALTER TABLE `{$table}` ADD COLUMN `{$column}` {$definition}");
        }
    }

    public static function pdoOptions(): array
    {
        return [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
    }
}
