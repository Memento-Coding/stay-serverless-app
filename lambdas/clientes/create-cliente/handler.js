const { getSequelizeInstance } = require('./_shared/db');
const defineCliente = require('./_shared/models/Cliente');

exports.handler = async (event) => {
    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El cuerpo de la petición no es JSON válido' })
        };
    }

    const { id_usuario, suscrito } = body;

    if (!id_usuario || id_usuario.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo id_usuario es requerido' })
        };
    }

    if (suscrito !== undefined && typeof suscrito !== 'boolean') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo suscrito debe ser booleano' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Cliente = defineCliente(sequelize);

        const newCliente = await Cliente.create({
            id_usuario: id_usuario.trim(),
            ...(suscrito !== undefined ? { suscrito } : {})
        });

        return {
            statusCode: 201,
            body: JSON.stringify(newCliente)
        };
    } catch (error) {
        console.error('Error al crear el cliente::', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({ error: 'Ya existe un cliente con ese id_usuario' })
            };
        }

        if (error.name === 'SequelizeForeignKeyConstraintError') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El id_usuario proporcionado no existe' })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al crear el cliente',
                message: error.message
            })
        };
    }
};