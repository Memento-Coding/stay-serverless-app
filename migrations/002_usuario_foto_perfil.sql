-- 002_usuario_foto_perfil.sql
-- Agrega la URL de la foto de perfil del usuario (sirve para cliente y
-- propietario, ya que ambos heredan de la tabla usuario).
-- Aditiva y segura: columna nullable, no afecta filas existentes.

ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS foto_perfil VARCHAR(500);
