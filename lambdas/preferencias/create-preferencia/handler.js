const { getSequelizeInstance } = require('../../_shared/db');
const definePreferencias = require('../../_shared/models/Preferencias');

exports.handler = async (event) => {
    let body;

    try {
        body = typeof event.body === 'string'
            ? JSON.parse(event.body)
            : event.body || event;
    } catch {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El cuerpo de la petición no es JSON válido' })
        };
    }

    const { nombre, id_cliente } = body;

    if (!id_cliente || typeof id_cliente !== 'string' || id_cliente.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo id_cliente es requerido' })
        };
    }

    if (nombre !== undefined && nombre !== null &&
        (typeof nombre !== 'string' || nombre.length > 100)) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo nombre debe ser texto de máximo 100 caracteres' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Preferencias = definePreferencias(sequelize);

        const preferencia = await Preferencias.create({
            ...(nombre !== undefined ? { nombre } : {}),
            id_cliente: id_cliente.trim()
        });

        return {
            statusCode: 201,
            body: JSON.stringify(preferencia)
        };
    } catch (error) {
        console.error('Error al crear la preferencia:', error);

        if (error.name === 'SequelizeForeignKeyConstraintError') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El id_cliente proporcionado no existe' })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al crear la preferencia',
                message: error.message
            })
        };
    }
};
