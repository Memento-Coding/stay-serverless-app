const { getSequelizeInstance } = require('./db');
const definePropiedad = require('./Propiedad');

exports.handler = async (event) => {
    try {
        const id_propiedad = event.pathParameters?.id_propiedad;

        if (!id_propiedad) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad es obligatorio'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const propiedad = await Propiedad.findOne({
            where: {
                id_propiedad,
                eliminado: false
            }
        });

        if (!propiedad) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'Propiedad no encontrada'
                })
            };
        }

        await propiedad.update({
            eliminado: true
        });

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Propiedad eliminada exitosamente'
            })
        };

    } catch (error) {
        console.error('Error deleting propiedad:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la propiedad',
                message: error.message
            })
        };
    }
};