-- TORO GALLO · Cotización manual de delivery y transferencia bancaria
-- Aplicar una sola vez a torogallo-db. Columnas nuevas: aditivas y no destructivas.

ALTER TABLE orders ADD COLUMN delivery_fee_amount REAL NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN delivery_fee_currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE orders ADD COLUMN delivery_quote_status TEXT NOT NULL DEFAULT 'not_required';
ALTER TABLE orders ADD COLUMN delivery_fee_set_by INTEGER;
ALTER TABLE orders ADD COLUMN delivery_fee_set_at TEXT;

INSERT OR IGNORE INTO settings (setting_key, setting_value) VALUES
('payment_transfer_enabled', '0'),
('payment_transfer_bank', ''),
('payment_transfer_account', ''),
('payment_transfer_type', ''),
('payment_transfer_holder', ''),
('payment_transfer_document', '');

UPDATE settings
SET setting_value = 'La tarifa Delivery será establecida manualmente por el equipo al revisar y aprobar cada pedido.'
WHERE setting_key = 'delivery_note';

UPDATE settings
SET setting_value = 'El cliente envía su solicitud sin tarifa Delivery. Administrador, Encargado o Cajero registran la tarifa en USD o Bs; el total se calcula con la tasa guardada en el pedido y el cliente podrá pagar después de la aprobación.'
WHERE setting_key = 'delivery_fee_note';

-- Los registros anteriores a este flujo se consideran cotizados para no bloquear pedidos históricos.
UPDATE orders
SET delivery_quote_status = 'approved',
    delivery_fee_amount = COALESCE(delivery_fee, 0),
    delivery_fee_currency = 'USD'
WHERE order_type = 'delivery' AND delivery_quote_status = 'not_required';
