-- TORO GALLO · esquema para Cloudflare D1 (SQLite). Generado desde el dump MySQL.
CREATE TABLE IF NOT EXISTS "admin_users" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'manager',
  "permissions" TEXT DEFAULT NULL CHECK (json_valid(`permissions`)),
  "active" INTEGER NOT NULL DEFAULT 1,
  "last_login_at" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("email")
);

CREATE TABLE IF NOT EXISTS "categories" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT DEFAULT NULL,
  "emoji" TEXT NOT NULL DEFAULT '🍽️',
  "accent" TEXT NOT NULL DEFAULT '#d84a2b',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "active" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("slug")
);

CREATE TABLE IF NOT EXISTS "customers" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "phone_normalized" TEXT NOT NULL,
  "email" TEXT DEFAULT NULL,
  "cedula" TEXT DEFAULT NULL,
  "points" INTEGER NOT NULL DEFAULT 0,
  "orders_count" INTEGER NOT NULL DEFAULT 0,
  "total_spent" REAL NOT NULL DEFAULT 0.00,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("phone_normalized")
);

CREATE TABLE IF NOT EXISTS "delivery_zones" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "fee" REAL NOT NULL DEFAULT 0.00,
  "eta_min" INTEGER NOT NULL DEFAULT 30,
  "eta_max" INTEGER NOT NULL DEFAULT 50,
  "center_lat" REAL DEFAULT NULL,
  "center_lng" REAL DEFAULT NULL,
  "radius_km" REAL NOT NULL DEFAULT 3.00,
  "active" INTEGER NOT NULL DEFAULT 1,
  "sort_order" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "drivers" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "document_id" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "phone_normalized" TEXT NOT NULL DEFAULT '',
  "vehicle_type" TEXT NOT NULL DEFAULT 'moto',
  "vehicle_brand" TEXT NOT NULL DEFAULT '',
  "vehicle_model" TEXT NOT NULL DEFAULT '',
  "vehicle_color" TEXT NOT NULL DEFAULT '',
  "vehicle_plate" TEXT NOT NULL DEFAULT '',
  "availability" TEXT NOT NULL DEFAULT 'available',
  "active" INTEGER NOT NULL DEFAULT 0,
  "last_seen_at" TEXT DEFAULT NULL,
  "last_login_at" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("email")
);

CREATE TABLE IF NOT EXISTS "inventory_items" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'und',
  "stock" REAL NOT NULL DEFAULT 0.000,
  "min_stock" REAL NOT NULL DEFAULT 0.000,
  "unit_cost" REAL NOT NULL DEFAULT 0.00,
  "expiry_date" TEXT DEFAULT NULL,
  "active" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "orders" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "code" TEXT NOT NULL,
  "customer_id" INTEGER DEFAULT NULL,
  "customer_name" TEXT NOT NULL,
  "customer_phone" TEXT NOT NULL,
  "customer_phone_normalized" TEXT NOT NULL,
  "customer_email" TEXT DEFAULT NULL,
  "customer_cedula" TEXT DEFAULT NULL,
  "order_type" TEXT NOT NULL DEFAULT 'delivery',
  "status" TEXT NOT NULL DEFAULT 'pending_confirmation',
  "availability_check_status" TEXT NOT NULL DEFAULT 'not_requested',
  "availability_requested_at" TEXT DEFAULT NULL,
  "availability_reviewed_by" INTEGER DEFAULT NULL,
  "availability_reviewed_at" TEXT DEFAULT NULL,
  "payment_status" TEXT NOT NULL DEFAULT 'pending',
  "subtotal" REAL NOT NULL DEFAULT 0.00,
  "delivery_fee" REAL NOT NULL DEFAULT 0.00,
  "discount" REAL NOT NULL DEFAULT 0.00,
  "total_usd" REAL NOT NULL DEFAULT 0.00,
  "exchange_rate" REAL NOT NULL DEFAULT 0.0000,
  "total_bs" REAL NOT NULL DEFAULT 0.00,
  "delivery_zone_id" INTEGER DEFAULT NULL,
  "delivery_zone_name" TEXT DEFAULT NULL,
  "delivery_address" TEXT DEFAULT NULL,
  "delivery_reference" TEXT DEFAULT NULL,
  "delivery_lat" REAL DEFAULT NULL,
  "delivery_lng" REAL DEFAULT NULL,
  "driver_id" INTEGER DEFAULT NULL,
  "delivery_status" TEXT NOT NULL DEFAULT 'unassigned',
  "dinein_table" TEXT DEFAULT NULL,
  "dinein_guests" INTEGER DEFAULT NULL,
  "requested_time" TEXT DEFAULT NULL,
  "notes" TEXT DEFAULT NULL,
  "whatsapp_sent" INTEGER NOT NULL DEFAULT 0,
  "inventory_deducted" INTEGER NOT NULL DEFAULT 0,
  "loyalty_earned" INTEGER NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("code"),
  FOREIGN KEY ("availability_reviewed_by") REFERENCES "admin_users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("delivery_zone_id") REFERENCES "delivery_zones" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("driver_id") REFERENCES "drivers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "inventory_movements" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "inventory_item_id" INTEGER NOT NULL,
  "movement_type" TEXT NOT NULL,
  "quantity" REAL NOT NULL,
  "balance_after" REAL NOT NULL DEFAULT 0.000,
  "note" TEXT DEFAULT NULL,
  "order_id" INTEGER DEFAULT NULL,
  "admin_user_id" INTEGER DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("admin_user_id") REFERENCES "admin_users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "payment_accounts" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "method" TEXT NOT NULL DEFAULT 'pago_movil',
  "category" TEXT NOT NULL DEFAULT 'bank',
  "label" TEXT NOT NULL DEFAULT '',
  "bank" TEXT NOT NULL DEFAULT '',
  "account_number" TEXT NOT NULL DEFAULT '',
  "account_type" TEXT NOT NULL DEFAULT '',
  "network" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "cedula" TEXT NOT NULL DEFAULT '',
  "holder" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "currency" TEXT NOT NULL DEFAULT '',
  "instructions" TEXT NOT NULL DEFAULT '',
  "active" INTEGER NOT NULL DEFAULT 1,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "archived_at" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "payments" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_id" INTEGER NOT NULL,
  "method" TEXT NOT NULL,
  "account_id" INTEGER DEFAULT NULL,
  "account_label" TEXT DEFAULT NULL,
  "platform_name" TEXT DEFAULT NULL,
  "amount_usd" REAL NOT NULL DEFAULT 0.00,
  "amount_bs" REAL NOT NULL DEFAULT 0.00,
  "reference" TEXT DEFAULT NULL,
  "reference_hash" TEXT DEFAULT NULL,
  "bank" TEXT DEFAULT NULL,
  "phone" TEXT DEFAULT NULL,
  "cedula" TEXT DEFAULT NULL,
  "submitted_by_customer_id" INTEGER DEFAULT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "note" TEXT DEFAULT NULL,
  "verified_by" INTEGER DEFAULT NULL,
  "verified_at" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("reference_hash"),
  FOREIGN KEY ("account_id") REFERENCES "payment_accounts" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("verified_by") REFERENCES "admin_users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("submitted_by_customer_id") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "invoices" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "invoice_number" TEXT NOT NULL,
  "order_id" INTEGER NOT NULL,
  "payment_id" INTEGER DEFAULT NULL,
  "customer_id" INTEGER DEFAULT NULL,
  "subtotal" REAL NOT NULL,
  "delivery_fee" REAL NOT NULL DEFAULT 0.00,
  "total_usd" REAL NOT NULL,
  "total_bs" REAL NOT NULL DEFAULT 0.00,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "payment_platform" TEXT NOT NULL,
  "payment_reference" TEXT NOT NULL,
  "payment_status" TEXT NOT NULL DEFAULT 'under_review',
  "details" TEXT NOT NULL CHECK (json_valid(`details`)),
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("invoice_number"),
  UNIQUE ("order_id"),
  FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("payment_id") REFERENCES "payments" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "loyalty_transactions" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "customer_id" INTEGER NOT NULL,
  "order_id" INTEGER DEFAULT NULL,
  "points" INTEGER NOT NULL,
  "transaction_type" TEXT NOT NULL DEFAULT 'earn',
  "note" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "products" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "category_id" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT DEFAULT NULL,
  "base_price" REAL NOT NULL DEFAULT 0.00,
  "emoji" TEXT NOT NULL DEFAULT '🍽️',
  "badge" TEXT DEFAULT NULL,
  "available" INTEGER NOT NULL DEFAULT 1,
  "featured" INTEGER NOT NULL DEFAULT 0,
  "prep_minutes" INTEGER NOT NULL DEFAULT 20,
  "pricing_rule" TEXT NOT NULL DEFAULT 'standard',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("slug"),
  FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "option_groups" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "product_id" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "group_type" TEXT NOT NULL DEFAULT 'single',
  "is_required" INTEGER NOT NULL DEFAULT 0,
  "min_select" INTEGER NOT NULL DEFAULT 0,
  "max_select" INTEGER NOT NULL DEFAULT 1,
  "pricing_rule" TEXT NOT NULL DEFAULT 'standard',
  "helper_text" TEXT DEFAULT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "options" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "group_id" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "price_delta" REAL NOT NULL DEFAULT 0.00,
  "is_default" INTEGER NOT NULL DEFAULT 0,
  "active" INTEGER NOT NULL DEFAULT 1,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY ("group_id") REFERENCES "option_groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "order_delivery_events" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_id" INTEGER NOT NULL,
  "driver_id" INTEGER DEFAULT NULL,
  "stage" TEXT NOT NULL,
  "note" TEXT DEFAULT NULL,
  "lat" REAL DEFAULT NULL,
  "lng" REAL DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("driver_id") REFERENCES "drivers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "product_variants" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "product_id" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "price" REAL NOT NULL DEFAULT 0.00,
  "is_default" INTEGER NOT NULL DEFAULT 0,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "order_items" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_id" INTEGER NOT NULL,
  "product_id" INTEGER DEFAULT NULL,
  "variant_id" INTEGER DEFAULT NULL,
  "product_name" TEXT NOT NULL,
  "variant_name" TEXT DEFAULT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "unit_price" REAL NOT NULL DEFAULT 0.00,
  "line_total" REAL NOT NULL DEFAULT 0.00,
  "notes" TEXT DEFAULT NULL,
  "price_breakdown" TEXT DEFAULT NULL CHECK (json_valid(`price_breakdown`)),
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("variant_id") REFERENCES "product_variants" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "order_item_options" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_item_id" INTEGER NOT NULL,
  "group_name" TEXT NOT NULL,
  "option_name" TEXT NOT NULL,
  "price_delta" REAL NOT NULL DEFAULT 0.00,
  FOREIGN KEY ("order_item_id") REFERENCES "order_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "order_reviews" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_id" INTEGER NOT NULL,
  "customer_id" INTEGER NOT NULL,
  "rating_food" INTEGER NOT NULL DEFAULT 5 CHECK (`rating_food` between 1 and 5),
  "rating_service" INTEGER NOT NULL DEFAULT 5 CHECK (`rating_service` between 1 and 5),
  "rating_delivery" INTEGER NOT NULL DEFAULT 5 CHECK (`rating_delivery` between 1 and 5),
  "comment" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("order_id"),
  FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "order_status_history" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_id" INTEGER NOT NULL,
  "status" TEXT NOT NULL,
  "note" TEXT DEFAULT NULL,
  "created_by" TEXT NOT NULL DEFAULT 'Cliente',
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "product_favorites" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "customer_id" INTEGER NOT NULL,
  "product_id" INTEGER NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("customer_id", "product_id"),
  FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "product_ingredients" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "product_id" INTEGER NOT NULL,
  "variant_id" INTEGER DEFAULT NULL,
  "inventory_item_id" INTEGER NOT NULL,
  "quantity" REAL NOT NULL DEFAULT 0.0000,
  UNIQUE ("product_id", "variant_id", "inventory_item_id"),
  FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items" ("id") ON UPDATE CASCADE,
  FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("variant_id") REFERENCES "product_variants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "product_reviews" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "product_id" INTEGER NOT NULL,
  "customer_id" INTEGER NOT NULL,
  "order_id" INTEGER DEFAULT NULL,
  "rating" INTEGER NOT NULL DEFAULT 5 CHECK (`rating` between 1 and 5),
  "comment" TEXT DEFAULT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "settings" (
  "setting_key" TEXT NOT NULL,
  "setting_value" TEXT DEFAULT NULL,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("setting_key")
);

CREATE INDEX IF NOT EXISTS "customers_idx_customers_phone" ON "customers" ("phone_normalized");
CREATE INDEX IF NOT EXISTS "drivers_idx_drivers_active" ON "drivers" ("active", "availability");
CREATE INDEX IF NOT EXISTS "drivers_idx_drivers_phone" ON "drivers" ("phone_normalized");
CREATE INDEX IF NOT EXISTS "orders_idx_orders_status" ON "orders" ("status");
CREATE INDEX IF NOT EXISTS "orders_idx_orders_payment" ON "orders" ("payment_status");
CREATE INDEX IF NOT EXISTS "orders_idx_orders_created" ON "orders" ("created_at");
CREATE INDEX IF NOT EXISTS "orders_idx_orders_phone" ON "orders" ("customer_phone_normalized");
CREATE INDEX IF NOT EXISTS "orders_fk_orders_customer" ON "orders" ("customer_id");
CREATE INDEX IF NOT EXISTS "orders_fk_orders_zone" ON "orders" ("delivery_zone_id");
CREATE INDEX IF NOT EXISTS "orders_idx_orders_availability_check" ON "orders" ("availability_check_status", "created_at");
CREATE INDEX IF NOT EXISTS "orders_idx_orders_driver" ON "orders" ("driver_id", "delivery_status");
CREATE INDEX IF NOT EXISTS "orders_fk_orders_availability_reviewer" ON "orders" ("availability_reviewed_by");
CREATE INDEX IF NOT EXISTS "inventory_movements_fk_movements_item" ON "inventory_movements" ("inventory_item_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_fk_movements_order" ON "inventory_movements" ("order_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_fk_movements_admin" ON "inventory_movements" ("admin_user_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_idx_movements_created" ON "inventory_movements" ("created_at");
CREATE INDEX IF NOT EXISTS "payment_accounts_idx_payment_accounts_method" ON "payment_accounts" ("method", "active", "sort_order");
CREATE INDEX IF NOT EXISTS "payment_accounts_idx_payment_accounts_public" ON "payment_accounts" ("active", "archived_at", "sort_order");
CREATE INDEX IF NOT EXISTS "payments_fk_payments_admin" ON "payments" ("verified_by");
CREATE INDEX IF NOT EXISTS "payments_idx_payments_order_status" ON "payments" ("order_id", "status");
CREATE INDEX IF NOT EXISTS "payments_idx_payments_reference" ON "payments" ("reference");
CREATE INDEX IF NOT EXISTS "payments_fk_payments_account" ON "payments" ("account_id");
CREATE INDEX IF NOT EXISTS "payments_fk_payments_customer" ON "payments" ("submitted_by_customer_id");
CREATE INDEX IF NOT EXISTS "invoices_fk_invoices_payment" ON "invoices" ("payment_id");
CREATE INDEX IF NOT EXISTS "invoices_idx_invoices_customer" ON "invoices" ("customer_id", "created_at");
CREATE INDEX IF NOT EXISTS "loyalty_transactions_fk_loyalty_customer" ON "loyalty_transactions" ("customer_id");
CREATE INDEX IF NOT EXISTS "loyalty_transactions_fk_loyalty_order" ON "loyalty_transactions" ("order_id");
CREATE INDEX IF NOT EXISTS "products_fk_products_category" ON "products" ("category_id");
CREATE INDEX IF NOT EXISTS "option_groups_fk_groups_product" ON "option_groups" ("product_id");
CREATE INDEX IF NOT EXISTS "options_fk_options_group" ON "options" ("group_id");
CREATE INDEX IF NOT EXISTS "order_delivery_events_fk_delivery_events_driver" ON "order_delivery_events" ("driver_id");
CREATE INDEX IF NOT EXISTS "order_delivery_events_idx_delivery_events_order" ON "order_delivery_events" ("order_id", "created_at");
CREATE INDEX IF NOT EXISTS "product_variants_fk_variants_product" ON "product_variants" ("product_id");
CREATE INDEX IF NOT EXISTS "order_items_fk_order_items_order" ON "order_items" ("order_id");
CREATE INDEX IF NOT EXISTS "order_items_fk_order_items_product" ON "order_items" ("product_id");
CREATE INDEX IF NOT EXISTS "order_items_fk_order_items_variant" ON "order_items" ("variant_id");
CREATE INDEX IF NOT EXISTS "order_item_options_fk_item_options_item" ON "order_item_options" ("order_item_id");
CREATE INDEX IF NOT EXISTS "order_reviews_idx_oreview_customer" ON "order_reviews" ("customer_id");
CREATE INDEX IF NOT EXISTS "order_status_history_fk_history_order" ON "order_status_history" ("order_id");
CREATE INDEX IF NOT EXISTS "product_favorites_idx_fav_customer" ON "product_favorites" ("customer_id");
CREATE INDEX IF NOT EXISTS "product_favorites_idx_fav_product" ON "product_favorites" ("product_id");
CREATE INDEX IF NOT EXISTS "product_ingredients_fk_recipe_variant" ON "product_ingredients" ("variant_id");
CREATE INDEX IF NOT EXISTS "product_ingredients_fk_recipe_item" ON "product_ingredients" ("inventory_item_id");
CREATE INDEX IF NOT EXISTS "product_reviews_fk_review_order" ON "product_reviews" ("order_id");
CREATE INDEX IF NOT EXISTS "product_reviews_idx_review_product" ON "product_reviews" ("product_id");
CREATE INDEX IF NOT EXISTS "product_reviews_idx_review_customer" ON "product_reviews" ("customer_id");
