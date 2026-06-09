const { getSequelizeInstance } = require('./db');
const defineRole = require('./Role');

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

    const { nombre } = body;

    if (!nombre || nombre.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo nombre es requerido' })
        };
    }

    if (nombre.length > 50) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El nombre no puede superar los 50 caracteres' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Role = defineRole(sequelize);

        const role = await Role.findOne({
            where: {
                id_rol: id,
                eliminado: false
            }
        });

        if (!role) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Rol no encontrado' })
            };
        }

        role.nombre = nombre.trim();
        await role.save();

        return {
            statusCode: 200,
            body: JSON.stringify(role)
        };
    } catch (error) {
        console.error('Error al actualizar el rol:', error);

        // Violación de restricción UNIQUE en nombre
        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({ error: 'Ya existe un rol con ese nombre' })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al actualizar el rol',
                message: error.message
            })
        };
    }
};
