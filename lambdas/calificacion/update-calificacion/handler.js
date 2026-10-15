const { getSequelizeInstance } = require('./_shared/db');
const defineCalificacion = require('./_shared/models/Calificacion');
const { recalcularPromedioPropiedad, recalcularPromedioEvento } = require('./_shared/recalcular');

exports.handler = async (event) => {
    try {
        const id_calificacion =
            event.pathParameters?.id_calificacion;

        if (!id_calificacion) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_calificacion es obligatorio'
                })
            };
        }

        const body = typeof event.body === 'string'
            ? JSON.parse(event.body)
            : event.body;

        const sequelize = await getSequelizeInstance();
        const Calificacion = defineCalificacion(sequelize);

        const calificacion = await Calificacion.findByPk(id_calificacion);

        if (!calificacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'Calificación no encontrada'
                })
            };
        }

        const camposActualizar = {};

        if (body.comentario !== undefined) {
            camposActualizar.comentario = body.comentario;
        }

        if (body.cantidad_estrellas !== undefined) {
            if (body.cantidad_estrellas < 1 || body.cantidad_estrellas > 5) {
                return {
                    statusCode: 400,
                    body: JSON.stringify({
                        error: 'cantidad_estrellas debe estar entre 1 y 5'
                    })
                };
            }

            camposActualizar.cantidad_estrellas = body.cantidad_estrellas;
        }

        if (body.fecha_publicacion !== undefined) {
            camposActualizar.fecha_publicacion = body.fecha_publicacion;
        }

        if (body.eliminado !== undefined) {
            camposActualizar.eliminado = body.eliminado;
        }

        if (body.id_cliente !== undefined) {
            camposActualizar.id_cliente = body.id_cliente;
        }

        // FEAT-002: la actualizacion del rating y el recalculo del promedio del
        // elemento asociado (propiedad o evento) ocurren en la misma
        // transaccion. El AVG ya excluye las filas con eliminado = true, asi que
        // cambiar las estrellas o marcar/eliminar actualiza el promedio
        // automaticamente.
        await sequelize.transaction(async (t) => {
            await calificacion.update(camposActualizar, { transaction: t });

            if (calificacion.id_propiedad) {
                await recalcularPromedioPropiedad(sequelize, calificacion.id_propiedad, t);
            }

            if (calificacion.id_evento) {
                await recalcularPromedioEvento(sequelize, calificacion.id_evento, t);
            }
        });

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Calificación actualizada exitosamente',
                calificacion
            })
        };

    } catch (error) {
        console.error('Error updating calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al actualizar la calificación',
                message: error.message
            })
        };
    }
};
