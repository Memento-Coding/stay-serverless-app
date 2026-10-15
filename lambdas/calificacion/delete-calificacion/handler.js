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

        if (calificacion.eliminado) {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'La calificación ya fue eliminada'
                })
            };
        }

        // FEAT-002: borrado logico (eliminado = true) + recalculo del promedio
        // del elemento asociado en la misma transaccion. Como el AVG/COUNT
        // excluye las filas eliminadas, el promedio baja automaticamente al
        // dejar de contar esta calificacion.
        await sequelize.transaction(async (t) => {
            await calificacion.update({ eliminado: true }, { transaction: t });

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
                message: 'Calificación eliminada exitosamente'
            })
        };

    } catch (error) {
        console.error('Error deleting calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la calificación',
                message: error.message
            })
        };
    }
};
