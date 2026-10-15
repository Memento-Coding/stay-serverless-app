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

    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El cuerpo de la petición no es JSON válido' })
        };
    }

    const { suscrito } = body;

    if (suscrito === undefined) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'Se debe proporcionar al menos un campo para actualizar' })
        };
    }

    if (typeof suscrito !== 'boolean') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo suscrito debe ser booleano' })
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

        cliente.suscrito = suscrito;

        await cliente.save();

        return {
            statusCode: 200,
            body: JSON.stringify(cliente)
        };
    } catch (error) {
        console.error('Error al actualizar el cliente:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al actualizar el cliente',
                message: error.message
            })
        };
    }
};