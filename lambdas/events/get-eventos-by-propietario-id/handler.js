const { QueryTypes } = require('sequelize');
const { getSequelizeInstance } = require('./_shared/db');

exports.handler = async (event) => {
    const id_propietario =
        event.pathParameters?.id_propietario ||
        event.queryStringParameters?.id_propietario;

    if (!id_propietario) {
        return {
            statusCode: 400,
            body: JSON.stringify({
                error: 'El parámetro id_propietario es requerido'
            })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();

        const eventos = await sequelize.query(
            `
            SELECT DISTINCT e.*
            FROM evento e
            INNER JOIN propiedad_evento pe
                ON pe.id_evento = e.id_evento
            INNER JOIN propiedad p
                ON p.id_propiedad = pe.id_propiedad
            WHERE p.id_propietario = :id_propietario
              AND p.eliminado = false
              AND e.eliminado = false
            ORDER BY e.nombre ASC
            `,
            {
                replacements: { id_propietario },
                type: QueryTypes.SELECT
            }
        );

        return {
            statusCode: 200,
            body: JSON.stringify({
                total: eventos.length,
                eventos
            })
        };
    } catch (error) {
        console.error('Error obteniendo eventos del propietario:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al obtener los eventos',
                message: error.message
            })
        };
    }
};