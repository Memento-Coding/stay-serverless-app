const { getSequelizeInstance } = require('./_shared/db');
const defineEventoCalificacion = require('./_shared/models/EventoCalificacion');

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

        const relacion = await EventoCalificacion.findOne({
            where: {
                id_evento
            }
        });

        if (!relacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'No existe relación para este evento'
                })
            };
        }

        await relacion.destroy();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Relación evento-calificación eliminada exitosamente'
            })
        };

    } catch (error) {
        console.error('Error deleting evento_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la relación',
                message: error.message
            })
        };
    }
};