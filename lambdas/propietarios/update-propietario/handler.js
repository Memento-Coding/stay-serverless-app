const { getSequelizeInstance } = require('./_shared/db');
const definePropietario = require('./_shared/models/Propietario');
const { defineUsuario } = require('./_shared/models/authModels');
const { exigirDueno } = require('./_shared/autorizacion');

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

    const { foto_nit, foto_cedula } = body;

    if (foto_nit === undefined && foto_cedula === undefined) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'Se debe proporcionar al menos un campo para actualizar' })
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
                body: JSON.stringify({ error: 'La foto_cedula no puede superar los 500 caracteres' })
            };
        }
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Propietario = definePropietario(sequelize);

        // Solo el propio propietario puede ver o cambiar sus documentos (cédula y NIT).
        const { denegado, sub } = await exigirDueno(event, id, defineUsuario(sequelize));
        if (denegado) return denegado;

        const propietario = await Propietario.findOne({
            where: {
                id_usuario: id,
                eliminado: false
            }
        });

        if (!propietario) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Propietario no encontrado' })
            };
        }

        // Las rutas deben apuntar a la carpeta del propio propietario en S3.
        const prefijo = `propietarios/${sub}/`;
        for (const valor of [foto_nit, foto_cedula]) {
            if (typeof valor === 'string' && !valor.trim().startsWith(prefijo)) {
                return {
                    statusCode: 403,
                    body: JSON.stringify({ error: 'El documento no pertenece a este propietario' })
                };
            }
        }

        if (foto_nit !== undefined) {
            propietario.foto_nit = foto_nit === null ? null : foto_nit.trim();
        }

        if (foto_cedula !== undefined) {
            propietario.foto_cedula = foto_cedula === null ? null : foto_cedula.trim();
        }

        await propietario.save();

        return {
            statusCode: 200,
            body: JSON.stringify(propietario)
        };
    } catch (error) {
        console.error('Error al actualizar el propietario:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al actualizar el propietario',
                message: error.message
            })
        };
    }
};