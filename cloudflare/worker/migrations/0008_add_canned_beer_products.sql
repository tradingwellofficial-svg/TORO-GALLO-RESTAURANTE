-- TORO GALLO · Presentaciones de cerveza en lata
-- Se crean registros de inventario independientes. La existencia comienza en cero
-- porque el conteo físico debe ingresarlo el restaurante antes de venderlas.

INSERT OR IGNORE INTO inventory_items (name, unit, stock, min_stock, unit_cost, active)
VALUES
('Cerveza Polar Pilsen - Lata', 'und', 0, 0, 0, 1),
('Cerveza Polar Light - Lata', 'und', 0, 0, 0, 1),
('Cerveza Solera - Lata', 'und', 0, 0, 0, 1);

INSERT OR IGNORE INTO products
(category_id, name, slug, description, base_price, emoji, badge, available, featured, prep_minutes, pricing_rule, sort_order)
SELECT 12, 'Cerveza Polar Pilsen (Lata)', 'cerveza-polar-pilsen-lata',
       'Presentación en lata. Precio por unidad.', 2.50, '🍺', 'Lata', 1, 0, 0, 'standard', 83
WHERE EXISTS (SELECT 1 FROM categories WHERE id = 12);

INSERT OR IGNORE INTO products
(category_id, name, slug, description, base_price, emoji, badge, available, featured, prep_minutes, pricing_rule, sort_order)
SELECT 12, 'Cerveza Polar Light (Lata)', 'cerveza-polar-light-lata',
       'Presentación en lata. Precio por unidad.', 2.50, '🍺', 'Lata', 1, 0, 0, 'standard', 84
WHERE EXISTS (SELECT 1 FROM categories WHERE id = 12);

INSERT OR IGNORE INTO products
(category_id, name, slug, description, base_price, emoji, badge, available, featured, prep_minutes, pricing_rule, sort_order)
SELECT 12, 'Cerveza Solera (Lata)', 'cerveza-solera-lata',
       'Presentación en lata. Precio por unidad.', 2.50, '🍺', 'Lata', 1, 0, 0, 'standard', 85
WHERE EXISTS (SELECT 1 FROM categories WHERE id = 12);

INSERT OR IGNORE INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity)
SELECT p.id, NULL, i.id, 1
FROM products p JOIN inventory_items i
  ON i.name = 'Cerveza Polar Pilsen - Lata'
WHERE p.slug = 'cerveza-polar-pilsen-lata';

INSERT OR IGNORE INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity)
SELECT p.id, NULL, i.id, 1
FROM products p JOIN inventory_items i
  ON i.name = 'Cerveza Polar Light - Lata'
WHERE p.slug = 'cerveza-polar-light-lata';

INSERT OR IGNORE INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity)
SELECT p.id, NULL, i.id, 1
FROM products p JOIN inventory_items i
  ON i.name = 'Cerveza Solera - Lata'
WHERE p.slug = 'cerveza-solera-lata';
