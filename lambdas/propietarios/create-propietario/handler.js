const { getSequelizeInstance } = require('./_shared/db');
const definePropietario = require('./_shared/models/Propietario');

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

    const { id_usuario, foto_nit, foto_cedula } = body;

    if (!id_usuario || id_usuario.trim() === '') {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El campo id_usuario es requerido' })
        };
    }

    if (foto_nit !== undefined && foto_nit !== null) {
        if (typeof foto_nit !== 'string' || foto_nit.trim() === '') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El campo foto_nit debe ser una cadena no vacía o null' })
            };
        }

        if (foto_nit.length > 500) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'La foto_nit no puede superar los 500 caracteres' })
            };
        }
    }

    if (foto_cedula !== undefined && foto_cedula !== null) {
        if (typeof foto_cedula !== 'string' || foto_cedula.trim() === '') {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'El campo foto_cedula debe ser una cadena no vacía o null' })
            };
        }

        if (foto_cedula.length > 500) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'La foto de cedula no puede superar los 500 caracteres' })
            };
        }
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Propietario = definePropietario(sequelize);

        const newPropietario = await Propietario.create({
            id_usuario: id_usuario.trim(),
            ...(foto_nit !== undefined ? { foto_nit: foto_nit === null ? null : foto_nit.trim() } : {}),
            ...(foto_cedula !== undefined ? { foto_cedula: foto_cedula === null ? null : foto_cedula.trim() } : {})
        });

        return {
            statusCode: 201,
            body: JSON.stringify(newPropietario)
        };
    } catch (error) {
        console.error('Error al crear el propietario::', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({ error: 'Ya existe un propietario con ese id_usuario' })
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
                error: 'Error interno del servidor al crear el propietario',
                message: error.message
            })
        };
    }
};