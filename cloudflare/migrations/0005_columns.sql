-- 0005 · columnas que usa el código PHP y faltaban en el dump
ALTER TABLE drivers ADD COLUMN photo_path TEXT;
ALTER TABLE drivers ADD COLUMN document_photo_path TEXT;
ALTER TABLE payments ADD COLUMN proof_path TEXT;
