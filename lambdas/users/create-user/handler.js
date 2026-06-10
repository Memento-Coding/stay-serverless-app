const { getSequelizeInstance } = require('./db');
const defineUser = require('./User');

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

    const { nombre, correo_electronico, contrasena, edad, id_rol } = body;

    // Validaciones de campos requeridos
    if (!nombre || nombre.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo nombre es requerido' })
        };
    }

    if (nombre.length > 100) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El nombre no puede superar los 100 caracteres' })
        };
    }

    if (!correo_electronico || correo_electronico.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo correo_electronico es requerido' })
        };
    }

    if (correo_electronico.length > 150) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El correo_electronico no puede superar los 150 caracteres' })
        };
    }

    if (!contrasena || contrasena.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo contrasena es requerido' })
        };
    }

    if (!id_rol) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo id_rol es requerido' })
        };
    }

    if (edad !== undefined && edad !== null) {
        if (!Number.isInteger(edad) || edad < 0) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'La edad debe ser un número entero mayor o igual a 0' })
            };
        }
    }

    try {
        const sequelize = await getSequelizeInstance();
        const User = defineUser(sequelize);

        // El id_usuario se genera automáticamente con uuidv7() en PostgreSQL
        const newUser = await User.create({
            nombre: nombre.trim(),
            correo_electronico: correo_electronico.trim(),
            contrasena: contrasena,
            edad: edad ?? null,
            id_rol: id_rol
        });

        return {
            statusCode: 201,
            body: JSON.stringify(newUser)
        };
    } catch (error) {
        console.error('Error al crear el usuario::', error);

        // Violación de restricción UNIQUE en correo_electronico
        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({ error: 'Ya existe un usuario con ese correo electrónico' })
            };
        }

        // FK violation (id_rol no existe)
        if (error.name === 'SequelizeForeignKeyConstraintError') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El id_rol proporcionado no existe' })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al crear el usuario',
                message: error.message
            })
        };
    }
};
