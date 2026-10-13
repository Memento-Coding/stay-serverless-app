-- =============================================================================
-- Migracion 001 - Calificaciones por elemento + promedio recalculado (FEAT-002)
-- =============================================================================
-- ESTE SCRIPT NO SE EJECUTA EN EL WORKFLOW. Es un entregable idempotente para
-- que el orquestador / usuario lo aplique manualmente contra la base 'stay'
-- (RDS PostgreSQL con pgvector). Revision estatica unicamente: NO psql, NO base
-- real. Es seguro re-ejecutarlo (todas las sentencias usan IF NOT EXISTS o un
-- bloque DO con comprobacion previa).
--
-- Objetivo:
--   1. Permitir que una fila de `calificacion` apunte directamente a una
--      propiedad o a un evento (columnas nullable id_propiedad / id_evento),
--      en lugar de depender de las tablas puente propiedad_calificacion /
--      evento_calificacion.
--   2. Garantizar un unico rating por (elemento, cliente) mediante indices
--      UNIQUE parciales => habilita el patron UPSERT de los handlers.
--   3. Materializar en `propiedad` y `evento` el promedio DERIVADO
--      (calificacion_promedio) y el conteo (total_calificaciones), que los
--      handlers recalculan con AVG/COUNT tras cada escritura.
--
-- NOTA: NO se dropean las tablas puente propiedad_calificacion /
-- evento_calificacion. El flujo nuevo usa calificacion.id_propiedad /
-- calificacion.id_evento; las puentes quedan por compatibilidad y datos
-- historicos.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. calificacion: enlazar directamente a propiedad / evento
-- -----------------------------------------------------------------------------
ALTER TABLE calificacion
    ADD COLUMN IF NOT EXISTS id_propiedad uuid NULL;

ALTER TABLE calificacion
    ADD COLUMN IF NOT EXISTS id_evento uuid NULL;

-- FK a propiedad(id_propiedad). Se crea solo si aun no existe (los nombres de
-- constraint son unicos por tabla, asi que comprobamos pg_constraint).
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'calificacion_id_propiedad_fkey'
    ) THEN
        ALTER TABLE calificacion
            ADD CONSTRAINT calificacion_id_propiedad_fkey
            FOREIGN KEY (id_propiedad) REFERENCES propiedad (id_propiedad);
    END IF;
END $$;

-- FK a evento(id_evento).
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'calificacion_id_evento_fkey'
    ) THEN
        ALTER TABLE calificacion
            ADD CONSTRAINT calificacion_id_evento_fkey
            FOREIGN KEY (id_evento) REFERENCES evento (id_evento);
    END IF;
END $$;

-- Un unico rating activo por cliente y por elemento. Indices UNIQUE PARCIALES:
-- solo aplican a las filas cuyo id_propiedad / id_evento no es NULL, de modo
-- que las calificaciones "sueltas" (sin elemento) no colisionan entre si.
-- Sobre estos indices se apoya el ON CONFLICT / UPSERT de los handlers.
CREATE UNIQUE INDEX IF NOT EXISTS calificacion_propiedad_cliente_uniq
    ON calificacion (id_propiedad, id_cliente)
    WHERE id_propiedad IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS calificacion_evento_cliente_uniq
    ON calificacion (id_evento, id_cliente)
    WHERE id_evento IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. propiedad: promedio y total materializados (DERIVADOS)
-- -----------------------------------------------------------------------------
-- calificacion_promedio NUMERIC(3,2): rango 0.00 .. 5.00 (una sola cifra
-- entera + dos decimales). total_calificaciones INTEGER: numero de ratings
-- validos (eliminado = false). Ambos los recalculan los handlers con
-- AVG(cantidad_estrellas)::numeric(3,2) y COUNT(*).
ALTER TABLE propiedad
    ADD COLUMN IF NOT EXISTS calificacion_promedio NUMERIC(3,2) DEFAULT 0;

ALTER TABLE propiedad
    ADD COLUMN IF NOT EXISTS total_calificaciones INTEGER DEFAULT 0;

-- -----------------------------------------------------------------------------
-- 3. evento: promedio y total materializados (DERIVADOS)
-- -----------------------------------------------------------------------------
ALTER TABLE evento
    ADD COLUMN IF NOT EXISTS calificacion_promedio NUMERIC(3,2) DEFAULT 0;

ALTER TABLE evento
    ADD COLUMN IF NOT EXISTS total_calificaciones INTEGER DEFAULT 0;

COMMIT;

-- =============================================================================
-- Fin de la migracion 001. Re-ejecutable sin efectos secundarios.
-- =============================================================================
