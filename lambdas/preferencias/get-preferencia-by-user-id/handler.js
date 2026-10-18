const { getSequelizeInstance } = require('../../_shared/db');
const definePreferencias = require('../../_shared/models/Preferencias');

exports.handler = async (event) => {
    const id_cliente =
        event.pathParameters?.id ||
        event.pathParameters?.id_cliente ||
        event.queryStringParameters?.id_cliente;

    if (!id_cliente) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro id_cliente es requerido' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Preferencias = definePreferencias(sequelize);
        const preferencias = await Preferencias.findAll({
            where: { id_cliente },
            order: [['nombre', 'ASC']]
        });

        return {
            statusCode: 200,
            body: JSON.stringify({
                total: preferencias.length,
                preferencias
            })
        };
    } catch (error) {
        console.error('Error al obtener las preferencias del cliente:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener las preferencias',
                message: error.message
            })
        };
    }
};
