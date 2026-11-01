const { getSequelizeInstance } = require('./_shared/db');
const defineCalificacion = require('./_shared/models/Calificacion');

exports.handler = async (event) => {
    try {
        const id_evento = event.pathParameters?.id_evento;

        if (!id_evento) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_evento es obligatorio'
                })
            };
        }

        const sequelize = await getSequelizeInstance();

        const Calificacion = defineCalificacion(sequelize);

        const calificaciones = await Calificacion.findAll({
            where: {
                id_evento,
                eliminado: false
            }
        });

        if (calificaciones.length === 0) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'No existe calificación asociada a este evento'
                })
            };
        }

        return {
            statusCode: 200,
            body: JSON.stringify({
                id_evento,
                calificaciones
            })
        };

    } catch (error) {
        console.error('Error getting evento_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al obtener la relación',
                message: error.message
            })
        };
    }
};