const { getSequelizeInstance } = require('./db');
const defineUser = require('./User');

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

    const { nombre, correo_electronico, contrasena, edad, id_rol } = body;

    // Al menos un campo debe enviarse para actualizar
    if (nombre === undefined && correo_electronico === undefined &&
        contrasena === undefined && edad === undefined && id_rol === undefined) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'Se debe proporcionar al menos un campo para actualizar' })
        };
    }

    // Validaciones de campos opcionales cuando se envían
    if (nombre !== undefined) {
        if (!nombre || nombre.trim() === '') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El campo nombre no puede estar vacío' })
            };
        }
        if (nombre.length > 100) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El nombre no puede superar los 100 caracteres' })
            };
        }
    }

    if (correo_electronico !== undefined) {
        if (!correo_electronico || correo_electronico.trim() === '') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El campo correo_electronico no puede estar vacío' })
            };
        }
        if (correo_electronico.length > 150) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El correo_electronico no puede superar los 150 caracteres' })
            };
        }
    }

    if (contrasena !== undefined && (!contrasena || contrasena.trim() === '')) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo contrasena no puede estar vacío' })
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

    if (id_rol !== undefined && (!id_rol || id_rol.trim?.() === '')) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo id_rol no puede estar vacío' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const User = defineUser(sequelize);

        const user = await User.findOne({
            where: {
                id_usuario: id,
                eliminado: false
            }
        });

        if (!user) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Usuario no encontrado' })
            };
        }

        if (nombre !== undefined)             user.nombre = nombre.trim();
        if (correo_electronico !== undefined)  user.correo_electronico = correo_electronico.trim();
        if (contrasena !== undefined)          user.contrasena = contrasena;
        if (edad !== undefined)               user.edad = edad ?? null;
        if (id_rol !== undefined)             user.id_rol = id_rol;

        await user.save();

        return {
            statusCode: 200,
            body: JSON.stringify(user)
        };
    } catch (error) {
        console.error('Error al actualizar el usuario:', error);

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
                error: 'Error interno del servidor al actualizar el usuario',
                message: error.message
            })
        };
    }
};
