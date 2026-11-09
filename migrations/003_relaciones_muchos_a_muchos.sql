-- Corrige las restricciones que convertian Cliente_Propiedad en una relacion
-- uno-a-uno. La clave de la tabla puente debe ser la pareja completa.
BEGIN;

-- El alta de usuario y la asignacion de rol ocurren en endpoints separados.
ALTER TABLE usuario
    ALTER COLUMN id_rol DROP NOT NULL;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'cliente_propiedad'::regclass
          AND conname = 'cliente_propiedad_id_propiedad_key'
    ) THEN
        ALTER TABLE cliente_propiedad
            DROP CONSTRAINT cliente_propiedad_id_propiedad_key;
    END IF;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'cliente_propiedad'::regclass
          AND conname = 'cliente_propiedad_pkey'
    ) THEN
        ALTER TABLE cliente_propiedad
            DROP CONSTRAINT cliente_propiedad_pkey;
    END IF;
END $$;

ALTER TABLE cliente_propiedad
    ADD CONSTRAINT cliente_propiedad_pkey
    PRIMARY KEY (id_usuario, id_propiedad);

COMMIT;
