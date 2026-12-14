<?php
/**
 * Catálogo semilla de TORO GALLO.
 * Se ejecuta una sola vez desde Installer::seed().
 */

function tg_seed(PDO $pdo): void
{
    $settings = [
        'business_name' => 'TORO GALLO',
        'tagline' => 'Since 1979 · Parrilla, desayunos y sabor de casa',
        'whatsapp_number' => '584125887722',
        'whatsapp_display' => '+58 412-5887722',
        'address' => 'Autopista Centro-Occidental Cimarrón Andresote, vía de servicio, frente al elevado de Yaritagua, Municipio Peña, Yaracuy, Venezuela.',
        'landmark' => 'Frente al elevado de Yaritagua · vía de servicio',
        'instagram_url' => 'https://www.instagram.com/torogallo_oficial/?hl=en',
        'facebook_url' => '',
        'threads_url' => '',
        'telegram_url' => '',
        'x_url' => '',
        'youtube_url' => '',
        'twitch_url' => '',
        'discord_url' => '',
        'linkedin_url' => '',
        'tiktok_url' => 'https://www.tiktok.com/@torogallo_oficial',
        'map_lat' => '10.078600',
        'map_lng' => '-69.126500',
        'map_zoom' => '16',
        'exchange_rate' => '40.00',
        'exchange_rate_note' => 'Tasa referencial editable desde el panel. El monto en bolívares se calcula al momento del pedido.',
        'business_hours' => json_encode([
            'mon' => ['open' => '07:00', 'close' => '23:00', 'closed' => false],
            'tue' => ['open' => '07:00', 'close' => '23:00', 'closed' => false],
            'wed' => ['open' => '07:00', 'close' => '23:00', 'closed' => false],
            'thu' => ['open' => '07:00', 'close' => '23:00', 'closed' => false],
            'fri' => ['open' => '07:00', 'close' => '00:00', 'closed' => false],
            'sat' => ['open' => '07:00', 'close' => '00:00', 'closed' => false],
            'sun' => ['open' => '07:00', 'close' => '23:00', 'closed' => false],
        ], JSON_UNESCAPED_UNICODE),
        'delivery_enabled' => '1',
        'pickup_enabled' => '1',
        'dinein_enabled' => '1',
        'delivery_note' => 'Delivery en Yaritagua y zonas cercanas. Coordinamos por WhatsApp si tu sector no aparece.',
        'pickup_note' => 'Retiro Express en nuestra vía de servicio, frente al elevado de Yaritagua.',
        'dinein_note' => 'Te esperamos. Indica tu mesa y llevamos tu pedido.',
        'delivery_min_order' => '0',
        'pickup_eta_min' => '15',
        'pickup_eta_max' => '25',
        'loyalty_enabled' => '1',
        'loyalty_rate' => '1',
        'payment_pago_movil_enabled' => '1',
        'payment_pago_movil_bank' => 'Configurar banco',
        'payment_pago_movil_phone' => '0412-5887722',
        'payment_pago_movil_cedula' => 'Configurar cédula/RIF',
        'payment_pago_movil_holder' => 'TORO GALLO',
        'payment_zelle_enabled' => '1',
        'payment_zelle_email' => 'Configurar correo Zelle',
        'payment_zelle_holder' => 'TORO GALLO',
        'payment_cash_enabled' => '1',
        'payment_pos_enabled' => '1',
        'payment_c2p_enabled' => '1',
        'payment_instructions' => 'Los pagos digitales quedan en revisión hasta que el equipo valide la referencia. Conserva tu comprobante.',
        'delivery_fee_note' => 'Tarifa calculada según tu zona.',
        'whatsapp_order_footer' => '¡Gracias por elegir TORO GALLO desde 1979!',
        'announcement' => 'Delivery Yaritagua · Retiro Express · Pago Móvil, Zelle y punto de venta',
        'meta_description' => 'TORO GALLO, tradición desde 1979 en Yaritagua. Desayunos, almuerzos, parrillas, pizzas, delivery y retiro express.',
        'public_email' => '',
    ];

    $stmt = $pdo->prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
    foreach ($settings as $key => $value) {
        $stmt->execute([$key, $value]);
    }

    $pdo->exec('DELETE FROM payment_accounts');
    $accountStmt = $pdo->prepare('INSERT INTO payment_accounts (method, label, bank, phone, cedula, holder, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $accountStmt->execute([
        'pago_movil',
        'Cuenta principal',
        'Configurar banco',
        '0412-5887722',
        'Configurar cédula/RIF',
        'TORO GALLO',
        1,
        1,
    ]);

    $adminEmail = 'admin@torogallo.com';
    $adminPass = 'ToroGallo1979!';
    $checkAdmin = $pdo->prepare('SELECT id FROM admin_users WHERE email = ?');
    $checkAdmin->execute([$adminEmail]);
    if (!$checkAdmin->fetchColumn()) {
        $pdo->prepare('INSERT INTO admin_users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
            ->execute(['Administrador TORO GALLO', $adminEmail, password_hash($adminPass, PASSWORD_DEFAULT), 'owner']);
    }

    $zones = [
        ['Yaritagua · Centro', 2.00, 25, 40, 10.078600, -69.126500, 2.50],
        ['Cimarrón Andresote · vía de servicio', 1.50, 20, 35, 10.088000, -69.118000, 3.00],
        ['La Villa / El Cardonal', 2.50, 30, 45, 10.070000, -69.140000, 3.50],
        ['San Andrés / El Rodeo', 2.50, 30, 45, 10.062000, -69.108000, 3.50],
        ['Guama', 3.50, 35, 55, 10.095000, -69.095000, 4.00],
        ['Chivacoa', 5.00, 40, 65, 10.155000, -68.895000, 7.00],
        ['Urachiche', 5.00, 40, 65, 10.162000, -69.005000, 7.00],
        ['Otra zona (coordinar por WhatsApp)', 4.00, 45, 75, null, null, 0],
    ];
    $pdo->exec('DELETE FROM delivery_zones');
    $zoneStmt = $pdo->prepare('INSERT INTO delivery_zones (name, fee, eta_min, eta_max, center_lat, center_lng, radius_km, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)');
    foreach ($zones as $i => $zone) {
        $zoneStmt->execute([$zone[0], $zone[1], $zone[2], $zone[3], $zone[4], $zone[5], $zone[6], $i + 1]);
    }

    $inventory = [
        ['Harina de maíz precocida', 'kg', 45, 10, 1.20],
        ['Harina de trigo', 'kg', 35, 8, 1.10],
        ['Queso amarillo', 'kg', 12, 3, 7.50],
        ['Queso de año', 'kg', 6, 2, 8.50],
        ['Pollo', 'kg', 28, 8, 4.20],
        ['Carne de res', 'kg', 22, 6, 7.80],
        ['Pernil', 'kg', 14, 4, 6.50],
        ['Jamón', 'kg', 9, 2, 5.90],
        ['Caraotas', 'kg', 12, 3, 2.40],
        ['Carne molida', 'kg', 16, 4, 6.80],
        ['Papas', 'kg', 55, 15, 1.40],
        ['Yuca', 'kg', 25, 6, 1.10],
        ['Plátano', 'kg', 22, 6, 0.90],
        ['Arroz', 'kg', 40, 10, 1.30],
        ['Pasta', 'kg', 16, 4, 1.60],
        ['Chorizo', 'und', 48, 12, 1.75],
        ['Solomo', 'kg', 18, 5, 11.50],
        ['Pulpa de cerdo', 'kg', 15, 4, 6.90],
        ['Milanesa de pollo', 'kg', 18, 5, 5.20],
        ['Huevos', 'und', 120, 30, 0.22],
        ['Leche', 'L', 24, 6, 1.45],
        ['Nutella', 'kg', 4, 1, 9.90],
        ['Avena en hojuelas', 'kg', 10, 3, 2.30],
        ['Corn flakes', 'kg', 5, 2, 4.50],
        ['Pan de sándwich', 'und', 40, 10, 1.80],
        ['Vegetales', 'kg', 18, 5, 1.80],
        ['Salsas', 'L', 8, 2, 3.20],
        ['Aceite', 'L', 20, 5, 2.10],
        ['Refresco 2 Lts', 'und', 24, 6, 2.60],
        ['Refresco de lata', 'und', 48, 12, 1.10],
        ['Malta', 'und', 30, 8, 0.45],
        ['Agua Minalba', 'und', 40, 10, 0.70],
        ['Cerveza Polar', 'und', 48, 12, 0.80],
        ['Coco', 'und', 25, 6, 0.80],
        ['Frutas para batidos', 'kg', 20, 5, 2.20],
        ['Oreo', 'paquete', 12, 3, 1.20],
        ['Hielo', 'kg', 30, 8, 0.20],
        ['Azúcar', 'kg', 15, 4, 1.00],
        ['Tocineta', 'kg', 5, 1.5, 8.40],
    ];
    $pdo->exec('DELETE FROM inventory_items');
    $invStmt = $pdo->prepare('INSERT INTO inventory_items (name, unit, stock, min_stock, unit_cost) VALUES (?, ?, ?, ?, ?)');
    $inventoryIds = [];
    foreach ($inventory as $item) {
        $invStmt->execute($item);
        $inventoryIds[$item[0]] = (int)$pdo->lastInsertId();
    }

    $categories = [
        ['Desayunos · Arepas', 'arepas', 'El alma de la mañana. Recién hechas, bien rellenas.', '🫓', '#e06a32', 10],
        ['Desayunos · Empanadas', 'empanadas', 'Criollas, crujientes y con sabor de casa.', '🥟', '#d99b2b', 20],
        ['Desayunos · Sándwiches', 'sandwiches', 'Pan suave, relleno generoso y papas fritas.', '🥪', '#c78334', 30],
        ['Panquecas, Avena y Más', 'dulces', 'Desayunos cálidos para empezar distinto.', '🥞', '#ba6d42', 40],
        ['Almuerzos', 'almuerzos', 'Platos criollos y combos para compartir.', '🍛', '#b44b2f', 50],
        ['Parrillas', 'parrillas', 'Cortes al fuego, chorizos, contornos y guasacaca.', '🥩', '#c52f23', 60],
        ['Comida Rápida', 'comida-rapida', 'Hamburguesas, perros y combos sin vueltas.', '🍔', '#e36f25', 70],
        ['Pizzas', 'pizzas', 'Masa artesanal, queso y tus ingredientes favoritos.', '🍕', '#db3b2a', 80],
        ['Cajitas Broster', 'cajitas', 'Pollo broster, papas y salsas para compartir.', '🍗', '#d58724', 90],
        ['Raciones y Ensaladas', 'raciones', 'Contornos, ensaladas, guasacaca y postres.', '🍟', '#a97c2a', 100],
        ['Batidos y Cocadas', 'batidos', 'Frescura venezolana, coco y frutas.', '🥤', '#d66b32', 110],
        ['Bebidas', 'bebidas', 'Refrescos, aguas, maltas y cervezas.', '🍻', '#a86b2c', 120],
        ['Botellas', 'botellas', 'Para brindar y compartir.', '🍾', '#8c5a26', 130],
    ];
    $pdo->exec('DELETE FROM products');
    $pdo->exec('DELETE FROM categories');
    $catStmt = $pdo->prepare('INSERT INTO categories (name, slug, description, emoji, accent, sort_order) VALUES (?, ?, ?, ?, ?, ?)');
    $catIds = [];
    foreach ($categories as $cat) {
        $catStmt->execute($cat);
        $catIds[$cat[1]] = (int)$pdo->lastInsertId();
    }

    $fillings = ['Pollo', 'Jamón con Queso', 'Caraotas', 'Carne Molida'];
    $operadaBase = ['Queso amarillo', 'Mechada', 'Pollo'];
    $contornos = ['Papas fritas', 'Tostón', 'Yuca', 'Hallaquitas', 'Ensalada de gallina', 'Ensalada rallada'];
    $pizzaIngredients = ['Maíz', 'Jamón', 'Peperoni', 'Tocineta', 'Champiñón', 'Cebolla', 'Pimentón'];
    $pizzaExtras = [];
    foreach ($pizzaIngredients as $ingredient) {
        $pizzaExtras[] = [$ingredient, in_array($ingredient, ['Jamón', 'Peperoni', 'Tocineta', 'Champiñón'], true) ? 1.00 : 0.50];
    }

    $products = [
        // 1. Arepas
        [
            'cat' => 'arepas', 'name' => 'Arepa Sencilla', 'price' => 1.80, 'emoji' => '🫓', 'prep' => 10,
            'desc' => 'Arepa de maíz recién hecha con el relleno que elijas.',
            'groups' => [['name' => 'Elige tu relleno', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => $fillings]],
            'recipe' => [['Harina de maíz precocida', 0.08], ['Queso amarillo', 0.03]],
        ],
        [
            'cat' => 'arepas', 'name' => 'Arepa Mechada', 'price' => 3.00, 'emoji' => '🫓', 'prep' => 12,
            'desc' => 'Carne mechada guisada y queso, dentro de una arepa bien asada.',
            'recipe' => [['Harina de maíz precocida', 0.08], ['Carne de res', 0.08], ['Queso amarillo', 0.02]],
        ],
        [
            'cat' => 'arepas', 'name' => 'Arepa Operada', 'price' => 5.95, 'emoji' => '🔥', 'prep' => 15, 'featured' => 1, 'badge' => 'La consentida',
            'desc' => 'Elige tu sabor base y súmale los sabores que quieras. Tres sabores adicionales por $2.50.',
            'groups' => [
                ['name' => 'Sabor base', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => $operadaBase],
                ['name' => 'Sabores adicionales', 'type' => 'multiple', 'required' => 0, 'min' => 0, 'max' => 3, 'rule' => 'three_for_2_50', 'helper' => '1 o 2 sabores: +$1.00 c/u · 3 sabores: +$2.50', 'options' => array_map(fn($n) => [$n, 1.00], $operadaBase)],
            ],
            'recipe' => [['Harina de maíz precocida', 0.08], ['Queso amarillo', 0.04], ['Carne de res', 0.04], ['Pollo', 0.04]],
        ],
        [
            'cat' => 'arepas', 'name' => 'Arepa de Pernil', 'price' => 2.95, 'emoji' => '🫓', 'prep' => 12,
            'desc' => 'Pernil criollo y queso. También puedes operarla con sabores adicionales.',
            'groups' => [
                ['name' => 'Sabores adicionales', 'type' => 'multiple', 'required' => 0, 'min' => 0, 'max' => 3, 'rule' => 'three_for_2_50', 'helper' => '1 o 2 sabores: +$1.00 c/u · 3 sabores: +$2.50', 'options' => array_map(fn($n) => [$n, 1.00], $operadaBase)],
            ],
            'recipe' => [['Harina de maíz precocida', 0.08], ['Pernil', 0.08], ['Queso amarillo', 0.02]],
        ],

        // 2. Empanadas
        [
            'cat' => 'empanadas', 'name' => 'Empanada Sencilla', 'price' => 1.20, 'emoji' => '🥟', 'prep' => 8,
            'desc' => 'Empanada criolla frita al momento con el relleno que elijas.',
            'groups' => [['name' => 'Elige tu relleno', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => $fillings]],
            'recipe' => [['Harina de trigo', 0.06], ['Queso amarillo', 0.03], ['Aceite', 0.02]],
        ],
        [
            'cat' => 'empanadas', 'name' => 'Empanada Mechada', 'price' => 2.95, 'emoji' => '🥟', 'prep' => 10,
            'desc' => 'Rellena de carne mechada, sabrosa y bien criolla.',
            'recipe' => [['Harina de trigo', 0.06], ['Carne de res', 0.07], ['Aceite', 0.02]],
        ],
        [
            'cat' => 'empanadas', 'name' => 'Empanada Pabellón', 'price' => 3.99, 'emoji' => '🥟', 'prep' => 12,
            'desc' => 'Carne mechada, caraotas y queso: pabellón criollo en empanada.',
            'recipe' => [['Harina de trigo', 0.06], ['Carne de res', 0.04], ['Caraotas', 0.04], ['Queso amarillo', 0.02], ['Aceite', 0.02]],
        ],
        [
            'cat' => 'empanadas', 'name' => 'Empanada Operada', 'price' => 5.95, 'emoji' => '🔥', 'prep' => 14, 'featured' => 1,
            'desc' => 'Una empanada bien cargada: sabor base + adicionales. Tres sabores adicionales por $2.50.',
            'groups' => [
                ['name' => 'Sabor base', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => $operadaBase],
                ['name' => 'Sabores adicionales', 'type' => 'multiple', 'required' => 0, 'min' => 0, 'max' => 3, 'rule' => 'three_for_2_50', 'helper' => '1 o 2 sabores: +$1.00 c/u · 3 sabores: +$2.50', 'options' => array_map(fn($n) => [$n, 1.00], $operadaBase)],
            ],
            'recipe' => [['Harina de trigo', 0.06], ['Queso amarillo', 0.04], ['Carne de res', 0.04], ['Pollo', 0.04], ['Aceite', 0.02]],
        ],
        [
            'cat' => 'empanadas', 'name' => 'Combo 1 de Empanadas', 'price' => 2.00, 'emoji' => '🥟', 'prep' => 12,
            'desc' => '2 empanadas + bebida. Elige los dos rellenos y tu bebida.',
            'groups' => [
                ['name' => 'Empanada 1', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => $fillings],
                ['name' => 'Empanada 2', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => $fillings],
                ['name' => 'Bebida', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Refresco de vaso', 'Malta', 'Agua Minalba 355 ml']],
            ],
            'recipe' => [['Harina de trigo', 0.12], ['Queso amarillo', 0.05], ['Aceite', 0.04]],
        ],
        [
            'cat' => 'empanadas', 'name' => 'Combo 2 de Empanadas', 'price' => 3.99, 'emoji' => '🥟', 'prep' => 15,
            'desc' => '4 empanadas criollas. Elige los sabores de la casa.',
            'groups' => [
                ['name' => 'Sabores de tus empanadas', 'type' => 'multiple', 'required' => 1, 'min' => 4, 'max' => 4, 'options' => $fillings],
            ],
            'recipe' => [['Harina de trigo', 0.24], ['Queso amarillo', 0.08], ['Aceite', 0.06]],
        ],
        [
            'cat' => 'empanadas', 'name' => 'Combo 3 de Empanadas', 'price' => 10.99, 'emoji' => '🎉', 'prep' => 25, 'badge' => 'Para compartir',
            'desc' => '10 empanadas criollas + refresco de 1.5 Lts. Perfecto para la mesa.',
            'recipe' => [['Harina de trigo', 0.60], ['Queso amarillo', 0.18], ['Aceite', 0.15], ['Refresco 2 Lts', 1]],
        ],

        // 3. Sándwiches
        [
            'cat' => 'sandwiches', 'name' => 'Sándwich a la Canasta', 'price' => 3.50, 'emoji' => '🥪', 'prep' => 15,
            'desc' => 'Jamón, queso, huevo, vegetales, salsa y papas fritas.',
            'recipe' => [['Pan de sándwich', 1], ['Jamón', 0.04], ['Queso amarillo', 0.03], ['Huevos', 1], ['Vegetales', 0.05], ['Papas', 0.12], ['Aceite', 0.03]],
        ],
        [
            'cat' => 'sandwiches', 'name' => 'Sándwich Especial', 'price' => 4.50, 'emoji' => '🥪', 'prep' => 18,
            'desc' => 'La versión completa: jamón, queso, huevo, pollo, vegetales, salsa y papas fritas.',
            'recipe' => [['Pan de sándwich', 1], ['Jamón', 0.04], ['Queso amarillo', 0.03], ['Huevos', 1], ['Pollo', 0.07], ['Vegetales', 0.05], ['Papas', 0.12], ['Aceite', 0.03]],
        ],
        [
            'cat' => 'sandwiches', 'name' => 'Sándwich Pernil Criollo', 'price' => 4.50, 'emoji' => '🥪', 'prep' => 15,
            'desc' => 'Pernil criollo y guasacaca en pan suave.',
            'recipe' => [['Pan de sándwich', 1], ['Pernil', 0.10], ['Salsas', 0.03]],
        ],
        [
            'cat' => 'sandwiches', 'name' => 'Sándwich Pernil Pepón', 'price' => 9.99, 'emoji' => '👑', 'prep' => 20, 'badge' => 'Bien pepón',
            'desc' => 'Pernil, vegetales, guasacaca y papas fritas. Para los que vienen con hambre.',
            'recipe' => [['Pan de sándwich', 2], ['Pernil', 0.16], ['Vegetales', 0.08], ['Salsas', 0.04], ['Papas', 0.20], ['Aceite', 0.04]],
        ],

        // 4. Panquecas, avena, corn flakes y pastelitos
        [
            'cat' => 'dulces', 'name' => 'Panquecas Huevo y Tocino', 'price' => 2.80, 'emoji' => '🥞', 'prep' => 15,
            'desc' => '3 panquecas acompañadas de huevo y tocineta.',
            'recipe' => [['Harina de trigo', 0.10], ['Huevos', 2], ['Tocineta', 0.04], ['Leche', 0.08]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Panquecas Miel y Mantequilla', 'price' => 2.50, 'emoji' => '🥞', 'prep' => 12,
            'desc' => '3 panquecas acompañadas de miel y mantequilla.',
            'recipe' => [['Harina de trigo', 0.10], ['Leche', 0.08], ['Azúcar', 0.02]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Panquecas Nutella', 'price' => 3.90, 'emoji' => '🥞', 'prep' => 12, 'featured' => 1,
            'desc' => '3 panquecas con Nutella.',
            'recipe' => [['Harina de trigo', 0.10], ['Leche', 0.08], ['Nutella', 0.05]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Avena en Hojuelas', 'price' => 2.50, 'emoji' => '🥣', 'prep' => 10,
            'desc' => 'Plato de avena acompañado de hojuelas.',
            'recipe' => [['Avena en hojuelas', 0.08], ['Leche', 0.15]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Avena con Canela', 'price' => 2.80, 'emoji' => '🥣', 'prep' => 10,
            'desc' => 'Plato de avena con canela.',
            'recipe' => [['Avena en hojuelas', 0.08], ['Leche', 0.15]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Avena con Frutas', 'price' => 2.80, 'emoji' => '🥣', 'prep' => 10,
            'desc' => 'Plato de avena acompañado de frutas.',
            'recipe' => [['Avena en hojuelas', 0.08], ['Leche', 0.15], ['Frutas para batidos', 0.05]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Avena con Cacao', 'price' => 2.90, 'emoji' => '🥣', 'prep' => 10,
            'desc' => 'Plato de avena con cacao.',
            'recipe' => [['Avena en hojuelas', 0.08], ['Leche', 0.15], ['Azúcar', 0.02]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Corn Flakes', 'price' => 1.80, 'emoji' => '🥣', 'prep' => 5,
            'desc' => 'Taza de Corn Flakes con leche.',
            'recipe' => [['Corn flakes', 0.05], ['Leche', 0.15]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Pastelitos (5 unidades)', 'price' => 2.50, 'emoji' => '🥟', 'prep' => 10,
            'desc' => '5 pastelitos rellenos de queso.',
            'recipe' => [['Harina de trigo', 0.10], ['Queso amarillo', 0.05], ['Aceite', 0.04]],
        ],
        [
            'cat' => 'dulces', 'name' => 'Pastelito Pepón', 'price' => 2.40, 'emoji' => '🥟', 'prep' => 8,
            'desc' => 'Pastelito relleno de queso, bien pepón.',
            'recipe' => [['Harina de trigo', 0.06], ['Queso amarillo', 0.04], ['Aceite', 0.03]],
        ],

        // 5. Almuerzos
        [
            'cat' => 'almuerzos', 'name' => 'Sopa de Pollo', 'price' => 2.95, 'emoji' => '🍲', 'prep' => 15,
            'desc' => 'Sopa de pollo acompañada de arepa.',
            'recipe' => [['Pollo', 0.10], ['Vegetales', 0.08], ['Harina de maíz precocida', 0.06]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Arroz Toro Gallo', 'price' => 4.90, 'emoji' => '🍛', 'prep' => 20, 'featured' => 1,
            'desc' => 'Arroz frito con jamón, pollo y carne, salteado con vegetales.',
            'recipe' => [['Arroz', 0.20], ['Jamón', 0.03], ['Pollo', 0.06], ['Carne de res', 0.05], ['Vegetales', 0.06]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Pabellón Criollo', 'price' => 6.80, 'emoji' => '🍛', 'prep' => 20,
            'desc' => 'Tradicional pabellón venezolano.',
            'recipe' => [['Arroz', 0.20], ['Carne de res', 0.12], ['Caraotas', 0.10], ['Plátano', 0.10]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Arroz Asiático', 'price' => 4.49, 'emoji' => '🍚', 'prep' => 18,
            'desc' => 'Arroz frito sazonado con vegetales y pollo.',
            'recipe' => [['Arroz', 0.20], ['Pollo', 0.10], ['Vegetales', 0.08]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Pasta a la Boloñesa', 'price' => 4.49, 'emoji' => '🍝', 'prep' => 18,
            'desc' => 'Pasta con carne molida en salsa de tomate y queso; acompañada de pan.',
            'recipe' => [['Pasta', 0.18], ['Carne molida', 0.10], ['Queso amarillo', 0.03], ['Pan de sándwich', 1]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Pollo en Salsa', 'price' => 4.49, 'emoji' => '🍗', 'prep' => 20,
            'desc' => 'Jugoso pollo guisado acompañado de arroz, tajadas con queso y un vaso de jugo.',
            'recipe' => [['Pollo', 0.18], ['Arroz', 0.18], ['Plátano', 0.10], ['Queso amarillo', 0.03], ['Frutas para batidos', 0.05]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Pollo Empanizado', 'price' => 4.49, 'emoji' => '🍗', 'prep' => 20,
            'desc' => '3 piezas de pollo a la broaster, arroz, ensalada rallada y tajadas con queso.',
            'recipe' => [['Pollo', 0.20], ['Arroz', 0.15], ['Vegetales', 0.06], ['Plátano', 0.10], ['Queso amarillo', 0.03], ['Aceite', 0.05]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Chuleta de Cerdo', 'price' => 4.49, 'emoji' => '🍖', 'prep' => 20,
            'desc' => '1 chuleta, arroz, tostones y ensalada.',
            'recipe' => [['Pulpa de cerdo', 0.18], ['Arroz', 0.15], ['Plátano', 0.12], ['Vegetales', 0.06], ['Aceite', 0.04]],
        ],
        [
            'cat' => 'almuerzos', 'name' => 'Combo Almuerzos', 'price' => 16.99, 'emoji' => '🍱', 'prep' => 30, 'badge' => '4 personas',
            'desc' => '4 almuerzos + 1 refresco de 2 Lts. Consulta las opciones del día por WhatsApp.',
            'recipe' => [['Arroz', 0.70], ['Pollo', 0.30], ['Carne de res', 0.25], ['Refresco 2 Lts', 1]],
        ],

        // 6. Parrillas
        [
            'cat' => 'parrillas', 'name' => 'Parrilla Pepona', 'price' => 37.99, 'emoji' => '🔥', 'prep' => 40, 'featured' => 1, 'badge' => 'La más pedida',
            'desc' => '290 grs de solomo, 400 grs de milanesa de pollo, 300 grs de pulpa de cerdo, 3 chorizos + yuca o hallaquita, tostón, papas fritas, queso en cuadros, ensalada rallada, huevo sancochado y guasacaca.',
            'groups' => [
                ['name' => 'Elige yuca o hallaquita', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Yuca', 'Hallaquitas']],
            ],
            'recipe' => [['Solomo', 0.29], ['Milanesa de pollo', 0.40], ['Pulpa de cerdo', 0.30], ['Chorizo', 3], ['Yuca', 0.15], ['Plátano', 0.10], ['Papas', 0.15], ['Queso de año', 0.06], ['Vegetales', 0.08], ['Huevos', 1], ['Aceite', 0.05]],
        ],
        [
            'cat' => 'parrillas', 'name' => 'Parrilla Especial', 'price' => 28.99, 'emoji' => '🥩', 'prep' => 35,
            'desc' => '290 grs de solomo, 300 grs de milanesa de pollo, 300 grs de pulpa de cerdo, 2 chorizos + tequeños, queso en cuadros, ensalada rallada, guasacaca + 2 contornos.',
            'groups' => [['name' => 'Elige 2 contornos', 'type' => 'multiple', 'required' => 1, 'min' => 2, 'max' => 2, 'options' => $contornos]],
            'recipe' => [['Solomo', 0.29], ['Milanesa de pollo', 0.30], ['Pulpa de cerdo', 0.30], ['Chorizo', 2], ['Queso de año', 0.06], ['Vegetales', 0.08]],
        ],
        [
            'cat' => 'parrillas', 'name' => 'Parrilla Torogallo', 'price' => 25.99, 'emoji' => '🐂', 'prep' => 35,
            'desc' => '290 grs de solomo, 1/4 de pollo asado, 300 grs de pulpa de cerdo, 1 chorizo, tequeños, queso en cuadros, guasacaca + 2 contornos.',
            'groups' => [['name' => 'Elige 2 contornos', 'type' => 'multiple', 'required' => 1, 'min' => 2, 'max' => 2, 'options' => $contornos]],
            'recipe' => [['Solomo', 0.29], ['Pollo', 0.25], ['Pulpa de cerdo', 0.30], ['Chorizo', 1], ['Queso de año', 0.05], ['Harina de trigo', 0.06]],
        ],
        [
            'cat' => 'parrillas', 'name' => 'Parrilla Argentina', 'price' => 20.99, 'emoji' => '🥩', 'prep' => 35,
            'desc' => '290 grs de solomo, 300 grs de pulpa de cerdo, 2 chorizos, tequeños, queso en cuadros, guasacaca + 2 contornos.',
            'groups' => [['name' => 'Elige 2 contornos', 'type' => 'multiple', 'required' => 1, 'min' => 2, 'max' => 2, 'options' => $contornos]],
            'recipe' => [['Solomo', 0.29], ['Pulpa de cerdo', 0.30], ['Chorizo', 2], ['Queso de año', 0.05], ['Harina de trigo', 0.06]],
        ],
        [
            'cat' => 'parrillas', 'name' => 'Parrilla Venezolana', 'price' => 14.99, 'emoji' => '🥩', 'prep' => 30,
            'desc' => '290 grs de solomo, 1 chorizo, acompañada de 2 contornos (papas fritas, tostón, yuca, hallaquitas, ensalada de gallina o rallada).',
            'groups' => [['name' => 'Elige 2 contornos', 'type' => 'multiple', 'required' => 1, 'min' => 2, 'max' => 2, 'options' => $contornos]],
            'recipe' => [['Solomo', 0.29], ['Chorizo', 1]],
        ],

        // 7. Comida rápida
        [
            'cat' => 'comida-rapida', 'name' => 'Club House Sencillo', 'price' => 7.99, 'emoji' => '🥪', 'prep' => 20,
            'desc' => 'Club house tradicional.',
            'recipe' => [['Pan de sándwich', 3], ['Jamón', 0.06], ['Queso amarillo', 0.04], ['Huevos', 1], ['Pollo', 0.08], ['Vegetales', 0.06]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Club House Torogallo', 'price' => 11.99, 'emoji' => '👑', 'prep' => 25, 'featured' => 1,
            'desc' => 'Club house tradicional acompañado de ensalada de gallina, queso en cuadros, tequeños y huevo sancochado.',
            'recipe' => [['Pan de sándwich', 3], ['Jamón', 0.06], ['Queso amarillo', 0.05], ['Huevos', 2], ['Pollo', 0.10], ['Vegetales', 0.10], ['Harina de trigo', 0.06]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Perro Caliente', 'price' => 1.50, 'emoji' => '🌭', 'prep' => 8,
            'desc' => 'Perro caliente clásico con sus salsas.',
            'recipe' => [['Pan de sándwich', 1], ['Salsas', 0.03], ['Chorizo', 1]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Hamburguesa Sencilla', 'price' => 3.50, 'emoji' => '🍔', 'prep' => 15,
            'desc' => '1 proteína (res, pollo o cerdo), queso amarillo Kraft, jamón, vegetales y salsa.',
            'groups' => [['name' => 'Elige tu proteína', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Res', 'Pollo', 'Cerdo']]],
            'recipe' => [['Pan de sándwich', 1], ['Carne de res', 0.12], ['Queso amarillo', 0.03], ['Jamón', 0.03], ['Vegetales', 0.04], ['Salsas', 0.02]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Hamburguesa Doble', 'price' => 6.50, 'emoji' => '🍔', 'prep' => 18,
            'desc' => '2 proteínas (res, pollo o cerdo), huevo, queso amarillo Kraft, jamón, vegetales, salsa y papas fritas.',
            'groups' => [['name' => 'Elige 2 proteínas', 'type' => 'multiple', 'required' => 1, 'min' => 2, 'max' => 2, 'options' => ['Res', 'Pollo', 'Cerdo']]],
            'recipe' => [['Pan de sándwich', 1], ['Carne de res', 0.15], ['Pollo', 0.08], ['Queso amarillo', 0.04], ['Jamón', 0.03], ['Huevos', 1], ['Vegetales', 0.05], ['Papas', 0.12], ['Aceite', 0.03]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Hamburguesa Triple', 'price' => 6.99, 'emoji' => '🍔', 'prep' => 20, 'badge' => 'Triple sabor',
            'desc' => '3 proteínas (res, pollo o cerdo), queso amarillo Kraft, jamón, vegetales, salsa, huevo y papas fritas.',
            'groups' => [['name' => 'Elige 3 proteínas', 'type' => 'multiple', 'required' => 1, 'min' => 3, 'max' => 3, 'options' => ['Res', 'Pollo', 'Cerdo']]],
            'recipe' => [['Pan de sándwich', 1], ['Carne de res', 0.18], ['Pollo', 0.10], ['Pulpa de cerdo', 0.08], ['Queso amarillo', 0.05], ['Jamón', 0.04], ['Huevos', 1], ['Vegetales', 0.05], ['Papas', 0.12], ['Aceite', 0.03]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Combo 1 · Hamburguesa + Refresco', 'price' => 3.50, 'emoji' => '🍔', 'prep' => 15,
            'desc' => '1 hamburguesa + 1 refresco.',
            'groups' => [
                ['name' => 'Proteína', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Res', 'Pollo', 'Cerdo']],
                ['name' => 'Bebida', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Refresco de vaso', 'Malta', 'Agua Minalba 355 ml']],
            ],
            'recipe' => [['Pan de sándwich', 1], ['Carne de res', 0.12], ['Queso amarillo', 0.03], ['Vegetales', 0.04]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Combo 2 · 3 Hamburguesas', 'price' => 8.99, 'emoji' => '🍔', 'prep' => 25,
            'desc' => '3 hamburguesas + 3 vasos de refresco.',
            'recipe' => [['Pan de sándwich', 3], ['Carne de res', 0.36], ['Queso amarillo', 0.09], ['Vegetales', 0.12], ['Refresco de lata', 3]],
        ],
        [
            'cat' => 'comida-rapida', 'name' => 'Combo 3 · 3 Perros', 'price' => 4.50, 'emoji' => '🌭', 'prep' => 18,
            'desc' => '3 perros calientes + 1 vaso de refresco.',
            'recipe' => [['Pan de sándwich', 3], ['Chorizo', 3], ['Salsas', 0.06]],
        ],

        // 8. Pizzas
        [
            'cat' => 'pizzas', 'name' => 'Pizza Clásica', 'price' => 3.50, 'emoji' => '🍕', 'prep' => 20,
            'desc' => 'Salsa + queso. Elige el tamaño y agrégale ingredientes si quieres.',
            'variants' => [['Pequeña', 3.50, 1], ['Grande', 5.99, 0]],
            'groups' => [['name' => 'Ingredientes extra', 'type' => 'multiple', 'required' => 0, 'min' => 0, 'max' => 6, 'helper' => 'Vegetales +$0.50 · Otros +$1.00', 'options' => $pizzaExtras]],
            'recipe' => [['Harina de trigo', 0.20], ['Queso amarillo', 0.12], ['Salsas', 0.05]],
        ],
        [
            'cat' => 'pizzas', 'name' => 'Pizza Especial', 'price' => 5.50, 'emoji' => '🍕', 'prep' => 25, 'featured' => 1, 'badge' => '4 ingredientes',
            'desc' => 'Salsa + queso + 4 ingredientes a tu gusto. Los adicionales se cobran según el ingrediente.',
            'variants' => [['Pequeña', 5.50, 1], ['Grande', 8.99, 0]],
            'groups' => [
                ['name' => 'Elige 4 ingredientes incluidos', 'type' => 'multiple', 'required' => 1, 'min' => 4, 'max' => 4, 'options' => $pizzaIngredients],
                ['name' => 'Ingredientes extra', 'type' => 'multiple', 'required' => 0, 'min' => 0, 'max' => 5, 'helper' => 'Vegetales +$0.50 · Otros +$1.00', 'options' => $pizzaExtras],
            ],
            'recipe' => [['Harina de trigo', 0.20], ['Queso amarillo', 0.15], ['Salsas', 0.05]],
        ],

        // 9. Cajitas y choripapa
        [
            'cat' => 'cajitas', 'name' => 'Cajita Pepona 1', 'price' => 4.99, 'emoji' => '🍗', 'prep' => 18,
            'desc' => '150 grs de tender + ensalada rallada + papas fritas o bastones de yuca + salsa tártara y de tomate.',
            'groups' => [['name' => 'Elige tu contorno', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Papas fritas', 'Bastones de yuca']]],
            'recipe' => [['Pollo', 0.15], ['Vegetales', 0.06], ['Papas', 0.15], ['Aceite', 0.04], ['Salsas', 0.03]],
        ],
        [
            'cat' => 'cajitas', 'name' => 'Cajita Pepona 2', 'price' => 4.99, 'emoji' => '🍗', 'prep' => 20,
            'desc' => '4 piezas de pollo + ensalada rallada + papas fritas o bastones de yuca + salsa tártara y de tomate.',
            'groups' => [['name' => 'Elige tu contorno', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Papas fritas', 'Bastones de yuca']]],
            'recipe' => [['Pollo', 0.20], ['Vegetales', 0.06], ['Papas', 0.15], ['Aceite', 0.05], ['Salsas', 0.03]],
        ],
        [
            'cat' => 'cajitas', 'name' => 'Choripapa Clásico', 'price' => 4.25, 'emoji' => '🍟', 'prep' => 20, 'featured' => 1,
            'desc' => '400 grs de papas naturales + 200 grs de chorizo o salchicha + queso de año + salsas.',
            'groups' => [['name' => 'Elige chorizo o salchicha', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Chorizo', 'Salchicha']]],
            'recipe' => [['Papas', 0.40], ['Chorizo', 2], ['Queso de año', 0.05], ['Salsas', 0.03], ['Aceite', 0.05]],
        ],

        // 10. Raciones y ensaladas
        ['cat' => 'raciones', 'name' => 'Ración de Yuca', 'price' => 1.80, 'emoji' => '🍠', 'prep' => 12, 'desc' => 'Yuca sancochada, lista para acompañar.', 'recipe' => [['Yuca', 0.20]]],
        ['cat' => 'raciones', 'name' => 'Ración de Yuca Frita', 'price' => 2.50, 'emoji' => '🍟', 'prep' => 15, 'desc' => 'Bastones de yuca fritos, dorados por fuera y suaves por dentro.', 'recipe' => [['Yuca', 0.20], ['Aceite', 0.04]]],
        ['cat' => 'raciones', 'name' => 'Papas Fritas', 'price' => 2.95, 'emoji' => '🍟', 'prep' => 12, 'desc' => 'Papas fritas crocantes.', 'recipe' => [['Papas', 0.20], ['Aceite', 0.04]]],
        ['cat' => 'raciones', 'name' => 'Tostones', 'price' => 2.50, 'emoji' => '🍌', 'prep' => 12, 'desc' => 'Tostones de plátano bien criollos.', 'recipe' => [['Plátano', 0.18], ['Aceite', 0.03]]],
        ['cat' => 'raciones', 'name' => 'Hallaquitas por unidad', 'price' => 0.60, 'emoji' => '🌽', 'prep' => 10, 'desc' => 'Hallaquita de maíz, por unidad.', 'recipe' => [['Harina de maíz precocida', 0.06]]],
        ['cat' => 'raciones', 'name' => 'Ración de Queso a la Plancha', 'price' => 1.95, 'emoji' => '🧀', 'prep' => 8, 'desc' => 'Queso a la plancha, dorado y sabroso.', 'recipe' => [['Queso de año', 0.08]]],
        ['cat' => 'raciones', 'name' => 'Ración de Chorizo', 'price' => 4.50, 'emoji' => '🌭', 'prep' => 12, 'desc' => 'Chorizo a la parrilla.', 'recipe' => [['Chorizo', 2]]],
        ['cat' => 'raciones', 'name' => 'Ración de Arepa', 'price' => 1.50, 'emoji' => '🫓', 'prep' => 8, 'desc' => 'Arepa de maíz recién asada.', 'recipe' => [['Harina de maíz precocida', 0.08]]],
        ['cat' => 'raciones', 'name' => 'Tequeños', 'price' => 2.50, 'emoji' => '🧀', 'prep' => 12, 'desc' => 'Tequeños crujientes rellenos de queso.', 'recipe' => [['Harina de trigo', 0.06], ['Queso amarillo', 0.04], ['Aceite', 0.03]]],
        [
            'cat' => 'raciones', 'name' => 'Ensalada Rallada', 'price' => 1.80, 'emoji' => '🥗', 'prep' => 8,
            'desc' => 'Zanahoria y repollo rallados, frescos. Elige el tamaño.',
            'variants' => [['Pequeña', 1.80, 1], ['Mediana', 2.90, 0], ['Grande', 5.50, 0]],
            'recipe' => [['Vegetales', 0.08]],
        ],
        [
            'cat' => 'raciones', 'name' => 'Ensalada de Gallina', 'price' => 2.50, 'emoji' => '🥗', 'prep' => 10,
            'desc' => 'Ensalada de gallina criolla. Elige el tamaño.',
            'variants' => [['Pequeña', 2.50, 1], ['Mediana', 4.50, 0], ['Grande', 6.50, 0]],
            'recipe' => [['Pollo', 0.06], ['Papas', 0.06], ['Vegetales', 0.04]],
        ],
        [
            'cat' => 'raciones', 'name' => 'Guasacaca', 'price' => 1.50, 'emoji' => '🥑', 'prep' => 5,
            'desc' => 'Guasacaca de la casa. Elige el tamaño.',
            'variants' => [['Pequeña', 1.50, 1], ['Mediana', 2.99, 0], ['Grande', 4.50, 0]],
            'recipe' => [['Vegetales', 0.05], ['Salsas', 0.02]],
        ],
        [
            'cat' => 'raciones', 'name' => 'Yogur', 'price' => 2.00, 'emoji' => '🥛', 'prep' => 5,
            'desc' => 'Yogur frío. Elige presentación y sabor.',
            'variants' => [['Ración', 2.00, 1], ['Unidad', 3.00, 0]],
            'groups' => [['name' => 'Elige tu sabor', 'type' => 'single', 'required' => 1, 'min' => 1, 'max' => 1, 'options' => ['Fresa', 'Durazno', 'Piña', 'Ciruela']]],
            'recipe' => [['Leche', 0.20], ['Azúcar', 0.02]],
        ],
        [
            'cat' => 'raciones', 'name' => 'Quesillo', 'price' => 2.50, 'emoji' => '🍮', 'prep' => 5,
            'desc' => 'Quesillo venezolano. Elige ración o unidad.',
            'variants' => [['Ración', 2.50, 1], ['Unidad', 4.00, 0]],
            'recipe' => [['Leche', 0.10], ['Huevos', 1], ['Azúcar', 0.05]],
        ],

        // 11. Batidos, cocadas y bebidas especiales
        [
            'cat' => 'batidos', 'name' => 'Batido', 'price' => 1.50, 'emoji' => '🥤', 'prep' => 8, 'featured' => 1,
            'desc' => 'Batido natural de fruta. Elige tu sabor.',
            'variants' => [['Fresa', 2.50, 0], ['Mora', 2.50, 0], ['Lechoza', 2.00, 0], ['Melón', 2.00, 0], ['Piña', 2.00, 0], ['Mango', 1.50, 1]],
            'recipe' => [['Frutas para batidos', 0.15], ['Leche', 0.10], ['Azúcar', 0.02], ['Hielo', 0.10]],
        ],
        ['cat' => 'batidos', 'name' => 'Coco Frío', 'price' => 1.00, 'emoji' => '🥥', 'prep' => 5, 'desc' => 'Coco frío natural.', 'recipe' => [['Coco', 1], ['Hielo', 0.10]]],
        [
            'cat' => 'batidos', 'name' => 'Cocada Venezolana', 'price' => 2.00, 'emoji' => '🥥', 'prep' => 8,
            'desc' => 'Cocada criolla. Elige pequeña o grande.',
            'variants' => [['Pequeña', 2.00, 1], ['Grande', 3.00, 0]],
            'recipe' => [['Coco', 0.20], ['Leche', 0.10], ['Azúcar', 0.03]],
        ],
        ['cat' => 'batidos', 'name' => 'Cocada Torogallo', 'price' => 3.50, 'emoji' => '🥥', 'prep' => 10, 'badge' => 'Con frutas', 'desc' => 'Cocada con frutas de la casa.', 'recipe' => [['Coco', 0.20], ['Leche', 0.10], ['Frutas para batidos', 0.06], ['Azúcar', 0.03]]],
        [
            'cat' => 'batidos', 'name' => 'Piña Colada Pepona', 'price' => 5.99, 'emoji' => '🍍', 'prep' => 10, 'featured' => 1, 'badge' => 'Con topping',
            'desc' => 'Piña colada con topping. Elige sin licor o con licor.',
            'variants' => [['Sin licor', 5.99, 1], ['Con licor', 7.99, 0]],
            'recipe' => [['Frutas para batidos', 0.15], ['Coco', 0.10], ['Hielo', 0.12]],
        ],
        ['cat' => 'batidos', 'name' => 'Chocoreo', 'price' => 3.00, 'emoji' => '🍫', 'prep' => 10, 'desc' => 'Chocolate con Oreo.', 'recipe' => [['Leche', 0.20], ['Oreo', 0.05], ['Azúcar', 0.02], ['Hielo', 0.10]]],

        // 12. Bebidas
        [
            'cat' => 'bebidas', 'name' => 'Refresco', 'price' => 3.95, 'emoji' => '🥤', 'prep' => 2,
            'desc' => 'Elige tu presentación.',
            'variants' => [['2 Lts', 3.95, 0], ['1.50 Lts', 3.50, 0], ['1 Lt', 2.50, 0], ['1.25 Lts', 1.75, 0], ['Lata', 1.80, 0], ['Botella', 1.00, 1], ['Vaso', 0.95, 0]],
            'recipe' => [['Refresco de lata', 1]],
        ],
        ['cat' => 'bebidas', 'name' => 'Yukery', 'price' => 1.80, 'emoji' => '🧃', 'prep' => 2, 'desc' => 'Yukery frío.', 'recipe' => [['Leche', 0.2]]],
        ['cat' => 'bebidas', 'name' => 'Lipton', 'price' => 2.95, 'emoji' => '🧋', 'prep' => 2, 'desc' => 'Té Lipton frío.', 'recipe' => [['Hielo', 0.1]]],
        ['cat' => 'bebidas', 'name' => 'Gatorade', 'price' => 3.20, 'emoji' => '🥤', 'prep' => 2, 'desc' => 'Gatorade para recargar.', 'recipe' => [['Hielo', 0.1]]],
        [
            'cat' => 'bebidas', 'name' => 'Malta', 'price' => 0.70, 'emoji' => '🍺', 'prep' => 2,
            'desc' => 'Malta retornable o de 1.50 Lts.',
            'variants' => [['Retornable', 0.70, 1], ['1.50 Lts', 4.00, 0]],
            'recipe' => [['Malta', 1]],
        ],
        [
            'cat' => 'bebidas', 'name' => 'Agua Minalba', 'price' => 1.20, 'emoji' => '💧', 'prep' => 1,
            'desc' => 'Agua mineral Minalba. Elige tu presentación.',
            'variants' => [['355 ml', 1.20, 1], ['600 ml', 1.60, 0], ['1.50 Lts', 2.95, 0]],
            'recipe' => [['Agua Minalba', 1]],
        ],
        ['cat' => 'bebidas', 'name' => 'Cerveza Polar Pilsen', 'price' => 1.25, 'emoji' => '🍺', 'prep' => 1, 'desc' => 'Cerveza Polar Pilsen bien fría.', 'recipe' => [['Cerveza Polar', 1]]],
        ['cat' => 'bebidas', 'name' => 'Cerveza Polar Light', 'price' => 1.25, 'emoji' => '🍺', 'prep' => 1, 'desc' => 'Cerveza Polar Light bien fría.', 'recipe' => [['Cerveza Polar', 1]]],
        ['cat' => 'bebidas', 'name' => 'Cerveza Solera', 'price' => 1.50, 'emoji' => '🍻', 'prep' => 1, 'desc' => 'Cerveza Solera bien fría.', 'recipe' => [['Cerveza Polar', 1]]],

        // 13. Botellas
        ['cat' => 'botellas', 'name' => 'Ron 029', 'price' => 3.00, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Ron 029.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Ron Ronaldo', 'price' => 3.00, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Ron Ronaldo.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Dragon', 'price' => 3.99, 'emoji' => '🐉', 'prep' => 2, 'desc' => 'Botella Dragon.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Superior', 'price' => 4.99, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Superior.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Anís Rumbero', 'price' => 5.99, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Anís Rumbero.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Mal Portada', 'price' => 5.99, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Mal Portada.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Don Diego', 'price' => 6.99, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Don Diego.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => '12 Caballeros', 'price' => 6.99, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella 12 Caballeros.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Vodka Gordons', 'price' => 14.99, 'emoji' => '🍸', 'prep' => 2, 'desc' => 'Vodka Gordons.', 'recipe' => []],
        ['cat' => 'botellas', 'name' => 'Cattos', 'price' => 24.99, 'emoji' => '🥃', 'prep' => 2, 'desc' => 'Botella Cattos.', 'recipe' => []],
    ];

    $productStmt = $pdo->prepare('INSERT INTO products (category_id, name, slug, description, base_price, emoji, badge, available, featured, prep_minutes, pricing_rule, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)');
    $variantStmt = $pdo->prepare('INSERT INTO product_variants (product_id, name, price, is_default, sort_order) VALUES (?, ?, ?, ?, ?)');
    $groupStmt = $pdo->prepare('INSERT INTO option_groups (product_id, name, group_type, is_required, min_select, max_select, pricing_rule, helper_text, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    $optionStmt = $pdo->prepare('INSERT INTO options (group_id, name, price_delta, is_default, sort_order) VALUES (?, ?, ?, ?, ?)');
    $recipeStmt = $pdo->prepare('INSERT INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity) VALUES (?, NULL, ?, ?)');

    $usedSlugs = [];
    foreach ($products as $index => $p) {
        $slug = tg_slug($p['name']);
        $baseSlug = $slug;
        $n = 2;
        while (in_array($slug, $usedSlugs, true)) {
            $slug = $baseSlug . '-' . $n++;
        }
        $usedSlugs[] = $slug;
        $productStmt->execute([
            $catIds[$p['cat']],
            $p['name'],
            $slug,
            $p['desc'] ?? '',
            $p['price'],
            $p['emoji'] ?? '🍽️',
            $p['badge'] ?? null,
            !empty($p['featured']) ? 1 : 0,
            $p['prep'] ?? 20,
            $p['rule'] ?? 'standard',
            $index + 1,
        ]);
        $productId = (int)$pdo->lastInsertId();

        foreach (($p['variants'] ?? []) as $vi => $variant) {
            $variantStmt->execute([$productId, $variant[0], $variant[1], !empty($variant[2]) ? 1 : 0, $vi + 1]);
        }

        foreach (($p['groups'] ?? []) as $gi => $group) {
            $groupStmt->execute([
                $productId,
                $group['name'],
                $group['type'] ?? 'single',
                !empty($group['required']) ? 1 : 0,
                $group['min'] ?? 0,
                $group['max'] ?? 1,
                $group['rule'] ?? 'standard',
                $group['helper'] ?? null,
                $gi + 1,
            ]);
            $groupId = (int)$pdo->lastInsertId();
            foreach (($group['options'] ?? []) as $oi => $option) {
                $name = is_array($option) ? $option[0] : $option;
                $delta = is_array($option) ? $option[1] : 0;
                $optionStmt->execute([$groupId, $name, $delta, 0, $oi + 1]);
            }
        }

        foreach (($p['recipe'] ?? []) as $ingredient) {
            if (isset($inventoryIds[$ingredient[0]])) {
                $recipeStmt->execute([$productId, $inventoryIds[$ingredient[0]], $ingredient[1]]);
            }
        }
    }

    $pdo->prepare("INSERT INTO settings (setting_key, setting_value) VALUES ('seed_version', '1.0.0') ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)")->execute();
}

function tg_slug(string $text): string
{
    $text = strtolower(trim($text));
    $replacements = [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n',
        'Á' => 'a', 'É' => 'e', 'Í' => 'i', 'Ó' => 'o', 'Ú' => 'u', 'Ñ' => 'n',
    ];
    $text = strtr($text, $replacements);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
    return trim($text, '-') ?: 'producto';
}
