const { getSequelizeInstance } = require('./db');
const defineRole = require('./Role');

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

        // El id_rol se genera automáticamente con uuidv7() en PostgreSQL
        const newRole = await Role.create({ nombre: nombre.trim() });

        return {
            statusCode: 201,
            body: JSON.stringify(newRole)
        };
    } catch (error) {
        console.error('Error al crear el rol::', error);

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
                error: 'Error interno del servidor al crear el rol',
                message: error.message
            })
        };
    }
};
