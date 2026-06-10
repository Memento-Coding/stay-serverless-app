const { getSequelizeInstance } = require('./db');
const defineCalificacion = require('./Calificacion');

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

        await calificacion.update({
            eliminado: true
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