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

    try {
        const sequelize = await getSequelizeInstance();
        const Propietario = definePropietario(sequelize);

        // Solo el propio propietario puede ver o cambiar sus documentos (cédula y NIT).
        const { denegado } = await exigirDueno(event, id, defineUsuario(sequelize));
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

        return {
            statusCode: 200,
            body: JSON.stringify(propietario)
        };
    } catch (error) {
        console.error('Error al obtener el propietario:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener el propietario',
                message: error.message
            })
        };
    }
};