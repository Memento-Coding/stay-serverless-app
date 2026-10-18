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

    let body;
    try {
        body = typeof event.body === 'string'
            ? JSON.parse(event.body)
            : event.body || {};
    } catch {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El cuerpo de la petición no es JSON válido' })
        };
    }

    if (!Object.prototype.hasOwnProperty.call(body, 'nombre')) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'Se debe proporcionar el campo nombre' })
        };
    }

    if (body.nombre !== null &&
        (typeof body.nombre !== 'string' || body.nombre.length > 100)) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo nombre debe ser texto de máximo 100 caracteres o null' })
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

        await preferencia.update({ nombre: body.nombre });

        return {
            statusCode: 200,
            body: JSON.stringify(preferencia)
        };
    } catch (error) {
        console.error('Error al actualizar la preferencia:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al actualizar la preferencia',
                message: error.message
            })
        };
    }
};
