const { getSequelizeInstance } = require('./_shared/db');
const defineClientePropiedad = require('./_shared/models/ClientePropiedad');

exports.handler = async (event) => {
    try {
        const id_usuario = event.pathParameters?.id_usuario;
        const id_propiedad = event.pathParameters?.id_propiedad;

        if (!id_usuario || !id_propiedad) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_usuario e id_propiedad son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const ClientePropiedad = defineClientePropiedad(sequelize);

        const relacion = await ClientePropiedad.findOne({
            where: {
                id_usuario,
                id_propiedad
            }
        });

        if (!relacion) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'No existe la relación cliente-propiedad'
                })
            };
        }

        await relacion.destroy();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Relación cliente-propiedad eliminada exitosamente'
            })
        };
    } catch (error) {
        console.error('Error deleting cliente_propiedad:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la relación',
                message: error.message
            })
        };
    }
};
