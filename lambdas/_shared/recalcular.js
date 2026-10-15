// Recalculo DERIVADO del promedio de calificaciones (FEAT-002).
//
// En lugar de llevar un acumulado incremental, el promedio y el total se
// derivan SIEMPRE de las filas reales de `calificacion` con AVG/COUNT dentro de
// la misma transaccion que la escritura del rating. Esto es idempotente y
// correcto bajo concurrencia: dos ratings simultaneos acaban leyendo el estado
// consistente de la tabla al recalcular, en vez de pisarse un contador.
//
// Solo cuentan las calificaciones activas (eliminado = false): una calificacion
// borrada logicamente deja de pesar en el promedio automaticamente.
//
// MODULO DUPLICADO POR CARPETA (patron categorias_store): existe una copia en
// cada lambda que recalcula (create-propiedad-calificacion,
// create-evento-calificacion, update-calificacion, delete-calificacion).
// Mantener las copias sincronizadas.

const SQL_PROPIEDAD = `
    UPDATE propiedad SET
        calificacion_promedio = COALESCE(
            (SELECT AVG(cantidad_estrellas)::numeric(3,2)
             FROM calificacion
             WHERE id_propiedad = :id AND eliminado = false),
            0
        ),
        total_calificaciones = (
            SELECT COUNT(*)
            FROM calificacion
            WHERE id_propiedad = :id AND eliminado = false
        )
    WHERE id_propiedad = :id
`;

const SQL_EVENTO = `
    UPDATE evento SET
        calificacion_promedio = COALESCE(
            (SELECT AVG(cantidad_estrellas)::numeric(3,2)
             FROM calificacion
             WHERE id_evento = :id AND eliminado = false),
            0
        ),
        total_calificaciones = (
            SELECT COUNT(*)
            FROM calificacion
            WHERE id_evento = :id AND eliminado = false
        )
    WHERE id_evento = :id
`;

async function recalcularPromedioPropiedad(sequelize, id_propiedad, t) {
    await sequelize.query(SQL_PROPIEDAD, {
        replacements: { id: id_propiedad },
        transaction: t
    });
}

async function recalcularPromedioEvento(sequelize, id_evento, t) {
    await sequelize.query(SQL_EVENTO, {
        replacements: { id: id_evento },
        transaction: t
    });
}

module.exports = {
    recalcularPromedioPropiedad,
    recalcularPromedioEvento
};
