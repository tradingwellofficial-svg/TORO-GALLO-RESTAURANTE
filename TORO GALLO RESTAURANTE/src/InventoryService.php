<?php

final class InventoryService
{
    public const UNITS = [
        'kg' => ['label' => 'Kilos', 'short' => 'kg', 'dimension' => 'mass', 'factor' => 1000.0, 'precision' => 3],
        'g' => ['label' => 'Gramos', 'short' => 'g', 'dimension' => 'mass', 'factor' => 1.0, 'precision' => 2],
        'L' => ['label' => 'Litros', 'short' => 'L', 'dimension' => 'volume', 'factor' => 1000.0, 'precision' => 3],
        'ml' => ['label' => 'Mililitros', 'short' => 'ml', 'dimension' => 'volume', 'factor' => 1.0, 'precision' => 2],
        'und' => ['label' => 'Unidades', 'short' => 'und', 'dimension' => 'count', 'factor' => 1.0, 'precision' => 2],
    ];

    public static function normalizeUnit(string $unit): string
    {
        $key = strtolower(trim($unit));
        $map = [
            'kg' => 'kg', 'kilo' => 'kg', 'kilos' => 'kg', 'kilogramo' => 'kg', 'kilogramos' => 'kg',
            'g' => 'g', 'gr' => 'g', 'gramo' => 'g', 'gramos' => 'g',
            'l' => 'L', 'lt' => 'L', 'lts' => 'L', 'litro' => 'L', 'litros' => 'L',
            'ml' => 'ml', 'mililitro' => 'ml', 'mililitros' => 'ml',
            'und' => 'und', 'un' => 'und', 'unidad' => 'und', 'unidades' => 'und',
            'paquete' => 'und', 'paquetes' => 'und',
        ];
        return $map[$key] ?? 'und';
    }

    public static function unitMeta(string $unit): array
    {
        $unit = self::normalizeUnit($unit);
        return ['value' => $unit] + self::UNITS[$unit];
    }

    public static function unitsCatalog(): array
    {
        $units = [];
        foreach (self::UNITS as $value => $meta) {
            $units[] = ['value' => $value] + $meta;
        }
        return $units;
    }

    /**
     * Returns how many units of $to equal one unit of $from.
     * Returns null when the units measure different things (mass vs volume vs count).
     */
    public static function conversionFactor(string $from, string $to): ?float
    {
        $from = self::normalizeUnit($from);
        $to = self::normalizeUnit($to);
        if ($from === $to) {
            return 1.0;
        }
        $a = self::UNITS[$from];
        $b = self::UNITS[$to];
        if ($a['dimension'] !== $b['dimension']) {
            return null;
        }
        return $a['factor'] / $b['factor'];
    }

    public static function deductForOrder(int $orderId, ?int $adminUserId = null): void
    {
        $pdo = Database::pdo();
        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) {
            $pdo->beginTransaction();
        }
        try {
            $stmt = $pdo->prepare('SELECT id, inventory_deducted FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();
            if (!$order || (int)$order['inventory_deducted'] === 1) {
                if ($ownsTransaction) {
                    $pdo->commit();
                }
                return;
            }

            $items = $pdo->prepare('SELECT id, product_id, variant_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL');
            $items->execute([$orderId]);
            $orderItems = $items->fetchAll();

            foreach ($orderItems as $item) {
                $recipeStmt = $pdo->prepare('
                    SELECT inventory_item_id, quantity, variant_id
                    FROM product_ingredients
                    WHERE product_id = ? AND (variant_id = ? OR variant_id IS NULL)
                ');
                $recipeStmt->execute([$item['product_id'], $item['variant_id']]);
                $recipes = $recipeStmt->fetchAll();
                $variantRecipes = array_values(array_filter($recipes, fn($r) => $r['variant_id'] !== null));
                $selected = $variantRecipes ?: array_values(array_filter($recipes, fn($r) => $r['variant_id'] === null));
                if (!$selected) {
                    continue;
                }
                foreach ($selected as $recipe) {
                    $quantity = (float)$recipe['quantity'] * (int)$item['quantity'];
                    if ($quantity <= 0) {
                        continue;
                    }
                    self::applyMovement(
                        (int)$recipe['inventory_item_id'],
                        -$quantity,
                        'sale',
                        'Venta pedido #' . $orderId,
                        $orderId,
                        $adminUserId,
                        false
                    );
                }
            }

            $pdo->prepare('UPDATE orders SET inventory_deducted = 1 WHERE id = ?')->execute([$orderId]);
            if ($ownsTransaction) {
                $pdo->commit();
            }
        } catch (Throwable $e) {
            if ($ownsTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public static function restoreForOrder(int $orderId, ?int $adminUserId = null): void
    {
        $pdo = Database::pdo();
        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) {
            $pdo->beginTransaction();
        }
        try {
            $stmt = $pdo->prepare('SELECT inventory_deducted FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();
            if (!$order || (int)$order['inventory_deducted'] === 0) {
                if ($ownsTransaction) {
                    $pdo->commit();
                }
                return;
            }

            $movements = $pdo->prepare("
                SELECT inventory_item_id, SUM(quantity) AS total
                FROM inventory_movements
                WHERE order_id = ? AND movement_type = 'sale'
                GROUP BY inventory_item_id
            ");
            $movements->execute([$orderId]);
            foreach ($movements->fetchAll() as $movement) {
                $qty = abs((float)$movement['total']);
                if ($qty <= 0) {
                    continue;
                }
                self::applyMovement(
                    (int)$movement['inventory_item_id'],
                    $qty,
                    'sale_return',
                    'Reversión pedido #' . $orderId,
                    $orderId,
                    $adminUserId,
                    false
                );
            }
            $pdo->prepare('UPDATE orders SET inventory_deducted = 0 WHERE id = ?')->execute([$orderId]);
            if ($ownsTransaction) {
                $pdo->commit();
            }
        } catch (Throwable $e) {
            if ($ownsTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Checks that current stock can cover an order before it is created.
     * Quantities are expressed in each inventory item's unit and recipes use that same unit.
     */
    public static function assertOrderItemsAvailable(array $items): void
    {
        $pdo = Database::pdo();
        $requirements = [];
        foreach ($items as $item) {
            $productId = safe_int($item['product_id'] ?? 0);
            $orderQty = safe_int($item['quantity'] ?? 0);
            if ($productId <= 0 || $orderQty <= 0) {
                continue;
            }
            $recipeStmt = $pdo->prepare('
                SELECT inventory_item_id, quantity, variant_id
                FROM product_ingredients
                WHERE product_id = ? AND (variant_id = ? OR variant_id IS NULL)
            ');
            $recipeStmt->execute([$productId, $item['variant_id'] ?? null]);
            $recipes = $recipeStmt->fetchAll();
            $variantRecipes = array_values(array_filter($recipes, fn($r) => $r['variant_id'] !== null));
            $selected = $variantRecipes ?: array_values(array_filter($recipes, fn($r) => $r['variant_id'] === null));
            foreach ($selected as $recipe) {
                $inventoryId = (int)$recipe['inventory_item_id'];
                $needed = (float)$recipe['quantity'] * $orderQty;
                if ($needed <= 0) {
                    continue;
                }
                $requirements[$inventoryId] = ($requirements[$inventoryId] ?? 0.0) + $needed;
            }
        }

        if (!$requirements) {
            return;
        }

        $stockStmt = $pdo->prepare('SELECT name, stock FROM inventory_items WHERE id = ?');
        foreach ($requirements as $inventoryId => $needed) {
            $stockStmt->execute([$inventoryId]);
            $row = $stockStmt->fetch();
            if (!$row) {
                continue;
            }
            if ((float)$row['stock'] + 0.000001 < $needed) {
                Response::error('No hay stock suficiente de “' . $row['name'] . '” para completar el pedido. Ajusta las cantidades o contáctanos.');
            }
        }
    }

    /**
     * Calculates how many units of each product can be prepared with current stock.
     * Returns product_id => [available, max_quantity, limiting].
     */
    public static function availabilityForProducts(array $productIds): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $productIds), fn($id) => $id > 0)));
        if (!$ids) {
            return [];
        }
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = Database::pdo()->prepare("
            SELECT pi.product_id, pi.quantity, ii.name, ii.stock
            FROM product_ingredients pi
            INNER JOIN inventory_items ii ON ii.id = pi.inventory_item_id
            WHERE pi.product_id IN ({$placeholders}) AND pi.quantity > 0
        ");
        $stmt->execute($ids);

        $map = [];
        foreach ($stmt->fetchAll() as $row) {
            $productId = (int)$row['product_id'];
            if (!isset($map[$productId])) {
                $map[$productId] = ['available' => true, 'max_quantity' => 30, 'limiting' => null];
            }
            $stock = (float)$row['stock'];
            $need = (float)$row['quantity'];
            $servings = $need > 0 ? (int)floor(($stock + 0.000001) / $need) : 30;
            if ($servings < $map[$productId]['max_quantity']) {
                $map[$productId]['max_quantity'] = max(0, $servings);
            }
            if ($stock + 0.000001 < $need) {
                $map[$productId]['available'] = false;
                $map[$productId]['limiting'] = $row['name'];
            }
        }
        foreach ($map as &$info) {
            $info['max_quantity'] = (int)$info['max_quantity'];
            if ($info['max_quantity'] <= 0) {
                $info['available'] = false;
            }
        }
        unset($info);
        return $map;
    }

    public static function recordMovement(int $itemId, string $type, float $quantity, ?string $note, ?int $adminUserId): array
    {
        if (!in_array($type, ['waste', 'restock', 'adjustment'], true)) {
            Response::error('Tipo de movimiento inválido.');
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM inventory_items WHERE id = ?');
        $stmt->execute([$itemId]);
        $item = $stmt->fetch();
        if (!$item) {
            Response::error('Insumo no encontrado.');
        }
        if ($type === 'adjustment') {
            $delta = $quantity - (float)$item['stock'];
            $movementQty = $delta;
            $label = 'Ajuste de inventario';
        } elseif ($type === 'waste') {
            if ($quantity <= 0) {
                Response::error('Indica una cantidad de merma mayor a cero.');
            }
            $movementQty = -abs($quantity);
            $label = 'Merma';
        } else {
            if ($quantity <= 0) {
                Response::error('Indica una cantidad mayor a cero.');
            }
            $movementQty = abs($quantity);
            $label = 'Reposición';
        }
        if ($movementQty === 0.0) {
            return ['stock' => (float)$item['stock']];
        }
        self::applyMovement($itemId, $movementQty, $type, trim(($note ?: $label) . ''), null, $adminUserId, true);
        $stmt = $pdo->prepare('SELECT stock FROM inventory_items WHERE id = ?');
        $stmt->execute([$itemId]);
        return ['stock' => (float)$stmt->fetchColumn()];
    }

    private static function applyMovement(
        int $itemId,
        float $delta,
        string $type,
        ?string $note,
        ?int $orderId,
        ?int $adminUserId,
        bool $ownTransaction
    ): void {
        $pdo = Database::pdo();
        if ($ownTransaction) {
            $pdo->beginTransaction();
        }
        $stmt = $pdo->prepare('SELECT stock FROM inventory_items WHERE id = ? FOR UPDATE');
        $stmt->execute([$itemId]);
        $current = $stmt->fetchColumn();
        if ($current === false) {
            if ($ownTransaction) {
                $pdo->rollBack();
            }
            return;
        }
        $balance = (float)$current + $delta;
        $pdo->prepare('UPDATE inventory_items SET stock = ? WHERE id = ?')->execute([$balance, $itemId]);
        $pdo->prepare('INSERT INTO inventory_movements (inventory_item_id, movement_type, quantity, balance_after, note, order_id, admin_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$itemId, $type, $delta, $balance, $note, $orderId, $adminUserId]);
        if ($ownTransaction) {
            $pdo->commit();
        }
    }

    public static function adminPayload(): array
    {
        $pdo = Database::pdo();
        $items = $pdo->query('SELECT * FROM inventory_items ORDER BY active DESC, name')->fetchAll();
        $today = new DateTimeImmutable('today');
        $totalValue = 0.0;
        foreach ($items as &$item) {
            $unit = self::normalizeUnit((string)$item['unit']);
            $meta = self::UNITS[$unit];
            $item['unit'] = $unit;
            $item['unit_label'] = $meta['label'];
            $item['unit_short'] = $meta['short'];
            $item['precision'] = $meta['precision'];
            $item['stock'] = (float)$item['stock'];
            $item['min_stock'] = (float)$item['min_stock'];
            $item['unit_cost'] = (float)$item['unit_cost'];
            $item['value'] = money_round($item['stock'] * $item['unit_cost']);
            $item['total_value'] = $item['value'];
            $item['low_stock'] = $item['stock'] <= $item['min_stock'];
            $item['expired'] = false;
            $item['expiring_soon'] = false;
            $item['days_to_expiry'] = null;
            $item['expiry_label'] = null;
            if (!empty($item['expiry_date'])) {
                try {
                    $expiry = new DateTimeImmutable((string)$item['expiry_date']);
                    $days = (int)$today->diff($expiry)->format('%r%a');
                    $item['days_to_expiry'] = $days;
                    $item['expired'] = $days < 0;
                    $item['expiring_soon'] = $days >= 0 && $days <= 7;
                    $item['expiry_label'] = $expiry->format('d/m/Y');
                } catch (Throwable $e) {
                    // Invalid stored dates are simply ignored in the payload.
                }
            }
            $totalValue += $item['value'];
        }
        unset($item);

        $movements = $pdo->query('
            SELECT m.*, i.name AS inventory_name, i.unit
            FROM inventory_movements m
            INNER JOIN inventory_items i ON i.id = m.inventory_item_id
            ORDER BY m.created_at DESC, m.id DESC
            LIMIT 80
        ')->fetchAll();
        foreach ($movements as &$movement) {
            $movement['quantity'] = (float)$movement['quantity'];
            $movement['unit'] = self::normalizeUnit((string)$movement['unit']);
            $movement['unit_short'] = self::UNITS[$movement['unit']]['short'];
        }
        unset($movement);

        return [
            'items' => $items,
            'movements' => $movements,
            'total_value' => money_round($totalValue),
            'units' => self::unitsCatalog(),
        ];
    }

    public static function saveItem(array $payload): array
    {
        $pdo = Database::pdo();
        $id = safe_int($payload['id'] ?? 0);
        $name = trim((string)($payload['name'] ?? ''));
        if ($name === '') {
            Response::error('El nombre del insumo es obligatorio.');
        }
        $unit = self::normalizeUnit((string)($payload['unit'] ?? 'und'));
        $stock = max(0, safe_float($payload['stock'] ?? 0));
        $minStock = max(0, safe_float($payload['min_stock'] ?? 0));
        $cost = max(0, safe_float($payload['unit_cost'] ?? 0));
        $active = array_key_exists('active', $payload) ? (!empty($payload['active']) ? 1 : 0) : 1;

        $expiry = trim((string)($payload['expiry_date'] ?? ''));
        if ($expiry !== '') {
            $date = DateTimeImmutable::createFromFormat('!Y-m-d', $expiry);
            if (!$date || $date->format('Y-m-d') !== $expiry) {
                Response::error('La fecha de caducidad no es válida.');
            }
        } else {
            $expiry = null;
        }

        $existing = null;
        if ($id) {
            $stmt = $pdo->prepare('SELECT * FROM inventory_items WHERE id = ?');
            $stmt->execute([$id]);
            $existing = $stmt->fetch();
            if (!$existing) {
                Response::error('Insumo no encontrado.');
            }
        }

        $recipeFactor = null;
        if ($existing && self::normalizeUnit((string)$existing['unit']) !== $unit) {
            $recipeFactor = self::conversionFactor((string)$existing['unit'], $unit);
            if ($recipeFactor === null) {
                $countStmt = $pdo->prepare('SELECT COUNT(*) FROM product_ingredients WHERE inventory_item_id = ?');
                $countStmt->execute([$id]);
                if ((int)$countStmt->fetchColumn() > 0) {
                    Response::error('No puedes cambiar entre unidades de peso, volumen y conteo mientras el insumo tenga recetas asociadas.');
                }
            }
        }

        $pdo->beginTransaction();
        try {
            if ($id) {
                if ($recipeFactor !== null && abs($recipeFactor - 1.0) > 0.000001) {
                    $pdo->prepare('UPDATE product_ingredients SET quantity = quantity * ? WHERE inventory_item_id = ?')
                        ->execute([$recipeFactor, $id]);
                }
                $pdo->prepare('UPDATE inventory_items SET name=?, unit=?, stock=?, min_stock=?, unit_cost=?, expiry_date=?, active=? WHERE id=?')
                    ->execute([$name, $unit, $stock, $minStock, $cost, $expiry, $active, $id]);
            } else {
                $pdo->prepare('INSERT INTO inventory_items (name, unit, stock, min_stock, unit_cost, expiry_date, active) VALUES (?, ?, ?, ?, ?, ?, ?)')
                    ->execute([$name, $unit, $stock, $minStock, $cost, $expiry, $active]);
                $id = (int)$pdo->lastInsertId();
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        return ['id' => $id];
    }
}
