-- 004_evento_foto.sql
-- Agrega la URL de la foto del evento (imagen pública en el CloudFront de
-- media, igual que propiedad.foto).
-- Aditiva y segura: columna nullable, no afecta filas existentes.

ALTER TABLE evento
  ADD COLUMN IF NOT EXISTS foto VARCHAR(500);
