const { getSequelizeInstance } = require('./_shared/db');
const defineCliente = require('./_shared/models/Cliente');

exports.handler = async (event) => {
    const id = (event.pathParameters || {}).id
             || (event.queryStringParameters || {}).id;

    if (!id) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro id es requerido' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Cliente = defineCliente(sequelize);

        const cliente = await Cliente.findOne({
            where: {
                id_usuario: id,
                eliminado: false
            }
        });

        if (!cliente) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Cliente no encontrado' })
            };
        }

        return {
            statusCode: 200,
            body: JSON.stringify(cliente)
        };
    } catch (error) {
        console.error('Error al obtener el cliente:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener el cliente',
                message: error.message
            })
        };
    }
};