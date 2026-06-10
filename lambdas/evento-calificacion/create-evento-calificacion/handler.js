const { getSequelizeInstance } = require('./db');
const defineEventoCalificacion = require('./EventoCalificacion');

exports.handler = async (event) => {
    try {
        let body;

        if (event.body) {
            body = typeof event.body === 'string'
                ? JSON.parse(event.body)
                : event.body;
        } else {
            body = event;
        }

        const {
            id_evento,
            id_calificacion
        } = body;

        if (!id_evento || !id_calificacion) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_evento e id_calificacion son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const EventoCalificacion = defineEventoCalificacion(sequelize);

        const relacionExistente = await EventoCalificacion.findOne({
            where: {
                id_evento
            }
        });

        if (relacionExistente) {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'El evento ya tiene una calificación asociada'
                })
            };
        }

        const calificacionExistente = await EventoCalificacion.findOne({
            where: {
                id_calificacion
            }
        });

        if (calificacionExistente) {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'La calificación ya está asociada a otro evento'
                })
            };
        }

        const nuevaRelacion = await EventoCalificacion.create({
            id_evento,
            id_calificacion
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Relación evento-calificación creada exitosamente',
                relacion: nuevaRelacion
            })
        };

    } catch (error) {
        console.error('Error creating evento_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al crear la relación',
                message: error.message
            })
        };
    }
};