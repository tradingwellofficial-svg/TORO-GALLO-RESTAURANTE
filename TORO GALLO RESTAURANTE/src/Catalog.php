<?php

final class Catalog
{
    public static function publicMenu(): array
    {
        $pdo = Database::pdo();
        $categories = $pdo->query("SELECT id, name, slug, description, emoji, accent, sort_order FROM categories WHERE active = 1 ORDER BY sort_order, id")->fetchAll();
        $products = $pdo->query("
            SELECT p.id, p.category_id, p.name, p.slug, p.description, p.base_price, p.emoji, p.badge,
                   p.featured, p.prep_minutes, p.sort_order
            FROM products p
            INNER JOIN categories c ON c.id = p.category_id
            WHERE p.available = 1 AND c.active = 1
            ORDER BY c.sort_order, p.sort_order, p.id
        ")->fetchAll();

        $productIds = array_map(fn($p) => (int)$p['id'], $products);
        $availability = InventoryService::availabilityForProducts($productIds);
        $variants = self::rowsForProducts('product_variants', $productIds, 'id, product_id, name, price, is_default, sort_order', 'sort_order, id');
        $groups = self::rowsForProducts('option_groups', $productIds, 'id, product_id, name, group_type, is_required, min_select, max_select, pricing_rule, helper_text, sort_order', 'sort_order, id');
        $groupIds = array_map(fn($g) => (int)$g['id'], $groups);
        $options = self::rowsForGroups($groupIds);

        $groupMap = [];
        foreach ($groups as $group) {
            $group['options'] = [];
            $group['options'] = $options[(int)$group['id']] ?? [];
            $groupMap[(int)$group['id']] = $group;
        }
        $productGroups = [];
        foreach ($groupMap as $group) {
            $productGroups[(int)$group['product_id']][] = $group;
        }
        $productVariants = [];
        foreach ($variants as $variant) {
            $productVariants[(int)$variant['product_id']][] = $variant;
        }

        $byCategory = [];
        foreach ($categories as $category) {
            $byCategory[(int)$category['id']] = $category + ['products' => []];
        }
        foreach ($products as &$product) {
            $pid = (int)$product['id'];
            $product['price'] = (float)$product['base_price'];
            $product['base_price'] = (float)$product['base_price'];
            $stockInfo = $availability[$pid] ?? ['available' => true, 'max_quantity' => 30, 'limiting' => null];
            $product['in_stock'] = (bool)$stockInfo['available'];
            $product['max_quantity'] = (int)$stockInfo['max_quantity'];
            $product['stock_note'] = $product['in_stock']
                ? ''
                : 'Agotado por ahora' . (!empty($stockInfo['limiting']) ? ' · falta ' . $stockInfo['limiting'] : '');
            $product['variants'] = $productVariants[$pid] ?? [];
            $product['option_groups'] = $productGroups[$pid] ?? [];
            foreach ($product['variants'] as &$variant) {
                $variant['price'] = (float)$variant['price'];
            }
            unset($variant);
            foreach ($product['option_groups'] as &$group) {
                $group['min_select'] = (int)$group['min_select'];
                $group['max_select'] = (int)$group['max_select'];
                $group['is_required'] = (bool)$group['is_required'];
                foreach ($group['options'] as &$option) {
                    $option['price_delta'] = (float)$option['price_delta'];
                    $option['is_default'] = (bool)$option['is_default'];
                }
                unset($option);
            }
            unset($group);
            if ($byCategory[(int)$product['category_id']] ?? null) {
                $byCategory[(int)$product['category_id']]['products'][] = $product;
            }
        }
        unset($product);

        return [
            'categories' => array_values($byCategory),
            'products' => array_values($products),
        ];
    }

    private static function rowsForProducts(string $table, array $ids, string $columns, string $order): array
    {
        if (!$ids) {
            return [];
        }
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = Database::pdo()->prepare("SELECT {$columns} FROM {$table} WHERE product_id IN ({$placeholders}) ORDER BY {$order}");
        $stmt->execute($ids);
        return $stmt->fetchAll();
    }

    private static function rowsForGroups(array $ids): array
    {
        if (!$ids) {
            return [];
        }
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = Database::pdo()->prepare("SELECT id, group_id, name, price_delta, is_default, active, sort_order FROM options WHERE group_id IN ({$placeholders}) ORDER BY sort_order, id");
        $stmt->execute($ids);
        $rows = $stmt->fetchAll();
        $map = [];
        foreach ($rows as $row) {
            $map[(int)$row['group_id']][] = $row;
        }
        return $map;
    }

    public static function adminMenu(): array
    {
        $pdo = Database::pdo();
        $categories = $pdo->query('SELECT * FROM categories ORDER BY sort_order, id')->fetchAll();
        $products = $pdo->query('SELECT * FROM products ORDER BY sort_order, id')->fetchAll();
        $variants = $pdo->query('SELECT * FROM product_variants ORDER BY product_id, sort_order, id')->fetchAll();
        $groups = $pdo->query('SELECT * FROM option_groups ORDER BY product_id, sort_order, id')->fetchAll();
        $options = $pdo->query('SELECT * FROM options ORDER BY group_id, sort_order, id')->fetchAll();
        $recipes = $pdo->query('
            SELECT pi.*, ii.name AS inventory_name, ii.unit
            FROM product_ingredients pi
            INNER JOIN inventory_items ii ON ii.id = pi.inventory_item_id
            ORDER BY pi.product_id, ii.name
        ')->fetchAll();
        $inventory = $pdo->query('SELECT * FROM inventory_items WHERE active = 1 ORDER BY name')->fetchAll();
        $counts = $pdo->query('SELECT category_id, COUNT(*) AS total FROM products GROUP BY category_id')->fetchAll();
        $countMap = [];
        foreach ($counts as $count) {
            $countMap[(int)$count['category_id']] = (int)$count['total'];
        }
        foreach ($categories as &$category) {
            $category['product_count'] = $countMap[(int)$category['id']] ?? 0;
        }
        unset($category);

        $variantMap = [];
        foreach ($variants as $variant) {
            $variantMap[(int)$variant['product_id']][] = $variant;
        }
        $optionMap = [];
        foreach ($options as $option) {
            $optionMap[(int)$option['group_id']][] = $option;
        }
        $groupMap = [];
        foreach ($groups as $group) {
            $group['options'] = $optionMap[(int)$group['id']] ?? [];
            $groupMap[(int)$group['product_id']][] = $group;
        }
        $recipeMap = [];
        foreach ($recipes as $recipe) {
            $recipeMap[(int)$recipe['product_id']][] = $recipe;
        }
        foreach ($products as &$product) {
            $product['variants'] = $variantMap[(int)$product['id']] ?? [];
            $product['option_groups'] = $groupMap[(int)$product['id']] ?? [];
            $product['recipe'] = $recipeMap[(int)$product['id']] ?? [];
        }
        unset($product);

        return compact('categories', 'products', 'inventory');
    }

    public static function saveCategory(array $payload): array
    {
        $pdo = Database::pdo();
        $id = safe_int($payload['id'] ?? 0, 0);
        $name = trim((string)($payload['name'] ?? ''));
        if ($name === '') {
            Response::error('El nombre de la categoría es obligatorio.');
        }
        $slug = slugify((string)($payload['slug'] ?? $name));
        $slug = self::uniqueSlug('categories', $slug, $id ?: null);
        $data = [
            $name,
            $slug,
            trim((string)($payload['description'] ?? '')),
            trim((string)($payload['emoji'] ?? '🍽️')) ?: '🍽️',
            trim((string)($payload['accent'] ?? '#d84a2b')) ?: '#d84a2b',
            safe_int($payload['sort_order'] ?? 0),
            !empty($payload['active']) ? 1 : 0,
        ];
        if ($id) {
            $stmt = $pdo->prepare('UPDATE categories SET name=?, slug=?, description=?, emoji=?, accent=?, sort_order=?, active=? WHERE id=?');
            $stmt->execute([...$data, $id]);
        } else {
            $stmt = $pdo->prepare('INSERT INTO categories (name, slug, description, emoji, accent, sort_order, active) VALUES (?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute($data);
            $id = (int)$pdo->lastInsertId();
        }
        return ['id' => $id];
    }

    public static function deleteCategory(int $id): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM products WHERE category_id = ?');
        $stmt->execute([$id]);
        if ((int)$stmt->fetchColumn() > 0) {
            Response::error('No puedes eliminar una categoría con productos. Muévelos o desactívalos primero.');
        }
        $pdo->prepare('DELETE FROM categories WHERE id = ?')->execute([$id]);
    }

    public static function saveProduct(array $payload): array
    {
        $pdo = Database::pdo();
        $id = safe_int($payload['id'] ?? 0, 0);
        $name = trim((string)($payload['name'] ?? ''));
        $categoryId = safe_int($payload['category_id'] ?? 0, 0);
        if ($name === '') {
            Response::error('El nombre del producto es obligatorio.');
        }
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM categories WHERE id = ?');
        $stmt->execute([$categoryId]);
        if (!(int)$stmt->fetchColumn()) {
            Response::error('Selecciona una categoría válida.');
        }
        $price = safe_float($payload['base_price'] ?? 0);
        if ($price < 0) {
            Response::error('El precio no puede ser negativo.');
        }
        $slug = slugify((string)($payload['slug'] ?? $name));
        $slug = self::uniqueSlug('products', $slug, $id ?: null);

        $variants = is_array($payload['variants'] ?? null) ? $payload['variants'] : [];
        $groups = is_array($payload['option_groups'] ?? null) ? $payload['option_groups'] : [];
        $recipe = is_array($payload['recipe'] ?? null) ? $payload['recipe'] : [];

        $pdo->beginTransaction();
        try {
            $fields = [
                $categoryId,
                $name,
                $slug,
                trim((string)($payload['description'] ?? '')),
                money_round($price),
                trim((string)($payload['emoji'] ?? '🍽️')) ?: '🍽️',
                trim((string)($payload['badge'] ?? '')) ?: null,
                !empty($payload['available']) ? 1 : 0,
                !empty($payload['featured']) ? 1 : 0,
                safe_int($payload['prep_minutes'] ?? 20, 20, 1, 240),
                trim((string)($payload['pricing_rule'] ?? 'standard')) ?: 'standard',
                safe_int($payload['sort_order'] ?? 0),
            ];
            if ($id) {
                $stmt = $pdo->prepare('UPDATE products SET category_id=?, name=?, slug=?, description=?, base_price=?, emoji=?, badge=?, available=?, featured=?, prep_minutes=?, pricing_rule=?, sort_order=? WHERE id=?');
                $stmt->execute([...$fields, $id]);
                $pdo->prepare('DELETE FROM product_variants WHERE product_id = ?')->execute([$id]);
                $pdo->prepare('DELETE FROM option_groups WHERE product_id = ?')->execute([$id]);
                $pdo->prepare('DELETE FROM product_ingredients WHERE product_id = ?')->execute([$id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO products (category_id, name, slug, description, base_price, emoji, badge, available, featured, prep_minutes, pricing_rule, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute($fields);
                $id = (int)$pdo->lastInsertId();
            }

            $variantStmt = $pdo->prepare('INSERT INTO product_variants (product_id, name, price, is_default, sort_order) VALUES (?, ?, ?, ?, ?)');
            $validVariantNames = [];
            foreach ($variants as $i => $variant) {
                $variantName = trim((string)($variant['name'] ?? ''));
                $variantPrice = safe_float($variant['price'] ?? 0);
                if ($variantName === '' || $variantPrice < 0) {
                    continue;
                }
                $variantStmt->execute([$id, $variantName, money_round($variantPrice), !empty($variant['is_default']) ? 1 : 0, $i + 1]);
                $validVariantNames[$variantName] = true;
            }

            $groupStmt = $pdo->prepare('INSERT INTO option_groups (product_id, name, group_type, is_required, min_select, max_select, pricing_rule, helper_text, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $optionStmt = $pdo->prepare('INSERT INTO options (group_id, name, price_delta, is_default, active, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
            foreach ($groups as $gi => $group) {
                $groupName = trim((string)($group['name'] ?? ''));
                if ($groupName === '') {
                    continue;
                }
                $type = ($group['group_type'] ?? 'single') === 'multiple' ? 'multiple' : 'single';
                $min = safe_int($group['min_select'] ?? 0, 0, 0, 50);
                $max = safe_int($group['max_select'] ?? 1, 1, 1, 50);
                if ($max < $min) {
                    $max = $min;
                }
                if ($type === 'single') {
                    $max = 1;
                    $min = !empty($group['is_required']) ? 1 : 0;
                }
                $groupStmt->execute([
                    $id,
                    $groupName,
                    $type,
                    !empty($group['is_required']) ? 1 : 0,
                    $min,
                    $max,
                    trim((string)($group['pricing_rule'] ?? 'standard')) ?: 'standard',
                    trim((string)($group['helper_text'] ?? '')) ?: null,
                    $gi + 1,
                ]);
                $groupId = (int)$pdo->lastInsertId();
                foreach (($group['options'] ?? []) as $oi => $option) {
                    $optionName = trim((string)($option['name'] ?? ''));
                    if ($optionName === '') {
                        continue;
                    }
                    $optionStmt->execute([
                        $groupId,
                        $optionName,
                        money_round(safe_float($option['price_delta'] ?? 0)),
                        !empty($option['is_default']) ? 1 : 0,
                        array_key_exists('active', $option) ? (!empty($option['active']) ? 1 : 0) : 1,
                        $oi + 1,
                    ]);
                }
            }

            $recipeStmt = $pdo->prepare('INSERT INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity) VALUES (?, NULL, ?, ?)');
            foreach ($recipe as $ingredient) {
                $itemId = safe_int($ingredient['inventory_item_id'] ?? 0);
                $qty = safe_float($ingredient['quantity'] ?? 0);
                if ($itemId > 0 && $qty > 0) {
                    $recipeStmt->execute([$id, $itemId, $qty]);
                }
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

    public static function deleteProduct(int $id): void
    {
        Database::pdo()->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);
    }

    private static function uniqueSlug(string $table, string $slug, ?int $ignoreId): string
    {
        $base = $slug;
        $n = 2;
        while (true) {
            $sql = "SELECT COUNT(*) FROM {$table} WHERE slug = ?" . ($ignoreId ? ' AND id <> ?' : '');
            $stmt = Database::pdo()->prepare($sql);
            $params = $ignoreId ? [$slug, $ignoreId] : [$slug];
            $stmt->execute($params);
            if (!(int)$stmt->fetchColumn()) {
                return $slug;
            }
            $slug = $base . '-' . $n++;
        }
    }
}
