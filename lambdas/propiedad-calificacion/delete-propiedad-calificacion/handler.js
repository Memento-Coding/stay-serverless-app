const { getSequelizeInstance } = require('./_shared/db');
const definePropiedadCalificacion = require('./_shared/models/PropiedadCalificacion');

exports.handler = async (event) => {
    try {
        const id_propiedad = event.pathParameters?.id_propiedad;
        const id_calificacion = event.pathParameters?.id_calificacion;

        if (!id_propiedad || !id_calificacion) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad e id_calificacion son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const PropiedadCalificacion = definePropiedadCalificacion(sequelize);

        const relacion = await PropiedadCalificacion.findOne({
            where: {
                id_propiedad,
                id_calificacion
            }
        });

        if (!relacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'No existe relación propiedad-calificación'
                })
            };
        }

        await relacion.destroy();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Relación propiedad-calificación eliminada exitosamente'
            })
        };
    } catch (error) {
        console.error('Error deleting propiedad_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la relación',
                message: error.message
            })
        };
    }
};
