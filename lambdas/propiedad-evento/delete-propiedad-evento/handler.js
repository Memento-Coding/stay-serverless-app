const { getSequelizeInstance } = require('./_shared/db');
const definePropiedadEvento = require('./_shared/models/PropiedadEvento');

exports.handler = async (event) => {
    try {
        const id_propiedad = event.pathParameters?.id_propiedad;
        const id_evento = event.pathParameters?.id_evento;

        if (!id_propiedad || !id_evento) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad e id_evento son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const PropiedadEvento = definePropiedadEvento(sequelize);

        const relacion = await PropiedadEvento.findOne({
            where: {
                id_propiedad,
                id_evento
            }
        });

        if (!relacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'No existe relación propiedad-evento'
                })
            };
        }

        await relacion.destroy();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Relación propiedad-evento eliminada exitosamente'
            })
        };
    } catch (error) {
        console.error('Error deleting propiedad_evento:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la relación',
                message: error.message
            })
        };
    }
};
