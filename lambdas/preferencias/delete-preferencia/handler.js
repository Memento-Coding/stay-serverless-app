const { getSequelizeInstance } = require('../../_shared/db');
const definePreferencias = require('../../_shared/models/Preferencias');

exports.handler = async (event) => {
    const id_preferencia =
        event.pathParameters?.id ||
        event.pathParameters?.id_preferencia ||
        event.queryStringParameters?.id_preferencia;

    if (!id_preferencia) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro id_preferencia es requerido' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Preferencias = definePreferencias(sequelize);
        const preferencia = await Preferencias.findByPk(id_preferencia);

        if (!preferencia) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Preferencia no encontrada' })
            };
        }

        await preferencia.destroy();

        return {
            statusCode: 200,
            body: JSON.stringify({ message: 'Preferencia eliminada correctamente' })
        };
    } catch (error) {
        console.error('Error al eliminar la preferencia:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al eliminar la preferencia',
                message: error.message
            })
        };
    }
};
