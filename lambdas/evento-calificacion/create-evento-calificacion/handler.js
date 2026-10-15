const { getSequelizeInstance } = require('./_shared/db');
const defineCalificacion = require('./_shared/models/Calificacion');
const { recalcularPromedioEvento } = require('./_shared/recalcular');

// FEAT-002: registrar/actualizar la calificacion de un cliente sobre un evento.
// Mismo patron que create-propiedad-calificacion: UPSERT por
// (id_evento, id_cliente) + recalculo del promedio DERIVADO del evento en la
// misma transaccion. Reemplaza al antiguo flujo que rechazaba (409) cuando el
// evento ya tenia una calificacion asociada en la tabla puente.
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

        const { id_evento, id_cliente, cantidad_estrellas, comentario } = body;

        if (!id_evento || !id_cliente || cantidad_estrellas === undefined || cantidad_estrellas === null) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_evento, id_cliente y cantidad_estrellas son obligatorios'
                })
            };
        }

        if (cantidad_estrellas < 1 || cantidad_estrellas > 5) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'cantidad_estrellas debe estar entre 1 y 5'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Calificacion = defineCalificacion(sequelize);

        const { calificacion, creada } = await sequelize.transaction(async (t) => {
            const existente = await Calificacion.findOne({
                where: {
                    id_evento,
                    id_cliente,
                    eliminado: false
                },
                transaction: t
            });

            let registro;
            let fueCreada;

            if (existente) {
                await existente.update(
                    { cantidad_estrellas, comentario },
                    { transaction: t }
                );
                registro = existente;
                fueCreada = false;
            } else {
                registro = await Calificacion.create({
                    cantidad_estrellas,
                    comentario,
                    id_cliente,
                    id_evento
                }, { transaction: t });
                fueCreada = true;
            }

            await recalcularPromedioEvento(sequelize, id_evento, t);

            return { calificacion: registro, creada: fueCreada };
        });

        return {
            statusCode: creada ? 201 : 200,
            body: JSON.stringify({
                message: creada
                    ? 'Calificación registrada exitosamente'
                    : 'Calificación actualizada exitosamente',
                calificacion
            })
        };

    } catch (error) {
        console.error('Error creating evento_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al registrar la calificación',
                message: error.message
            })
        };
    }
};
