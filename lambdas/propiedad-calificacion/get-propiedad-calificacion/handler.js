const { getSequelizeInstance } = require('./_shared/db');
const { listarResenas } = require('./_shared/resenas');

// Reseñas públicas de una propiedad, para que los turistas las lean en la
// ficha del lugar. Sin reseñas responde 200 con la lista vacía.
exports.handler = async (event) => {
    try {
        const id_propiedad = event.pathParameters?.id_propiedad;
        if (!id_propiedad) {
            return { statusCode: 400, body: JSON.stringify({ error: 'id_propiedad es obligatorio' }) };
        }

        const sequelize = await getSequelizeInstance();
        const calificaciones = await listarResenas(sequelize, 'propiedad', id_propiedad);

        return { statusCode: 200, body: JSON.stringify({ id_propiedad, calificaciones }) };
    } catch (error) {
        console.error('Error getting propiedad_calificacion:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: 'Error interno al obtener las reseñas', message: error.message })
        };
    }
};
