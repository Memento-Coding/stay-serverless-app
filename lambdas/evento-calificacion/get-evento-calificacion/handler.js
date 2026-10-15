const { getSequelizeInstance } = require('./_shared/db');
const defineEventoCalificacion = require('./_shared/models/EventoCalificacion');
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

        const EventoCalificacion = defineEventoCalificacion(sequelize);
        const Calificacion = defineCalificacion(sequelize);

        const relacion = await EventoCalificacion.findOne({
            where: { id_evento }
        });

        if (!relacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'No existe calificación asociada a este evento'
                })
            };
        }

        const calificacion = await Calificacion.findOne({
            where: {
                id_calificacion: relacion.id_calificacion,
                eliminado: false
            }
        });

        if (!calificacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'Calificación no encontrada o eliminada'
                })
            };
        }

        return {
            statusCode: 200,
            body: JSON.stringify({
                id_evento,
                calificacion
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