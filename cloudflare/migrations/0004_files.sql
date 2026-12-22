-- 0004 · archivos subidos (fotos de repartidores, comprobantes). R2 aún no está activado en la cuenta.
CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
