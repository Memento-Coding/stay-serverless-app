const { getSequelizeInstance } = require('./db');
const definePropiedad = require('./Propiedad');

exports.handler = async (event) => {
    try {
        const id_propiedad = event.pathParameters?.id_propiedad;

        if (!id_propiedad) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad es obligatorio'
                })
            };
        }

        const body = typeof event.body === 'string'
            ? JSON.parse(event.body)
            : event.body;

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const propiedad = await Propiedad.findOne({
            where: {
                id_propiedad,
                eliminado: false
            }
        });

        if (!propiedad) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'Propiedad no encontrada'
                })
            };
        }

        const camposActualizar = {};

        if (body.nombre !== undefined) {
            camposActualizar.nombre = body.nombre;
        }

        if (body.descripcion !== undefined) {
            camposActualizar.descripcion = body.descripcion;
        }

        if (body.direccion !== undefined) {
            camposActualizar.direccion = body.direccion;
        }

        if (body.nit !== undefined) {
            camposActualizar.nit = body.nit;
        }

        if (body.foto !== undefined) {
            camposActualizar.foto = body.foto;
        }

        if (body.id_propietario !== undefined) {
            camposActualizar.id_propietario = body.id_propietario;
        }

        await propiedad.update(camposActualizar);

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Propiedad actualizada exitosamente',
                propiedad
            })
        };

    } catch (error) {
        console.error('Error updating propiedad:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'Ya existe una propiedad con ese NIT'
                })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al actualizar la propiedad',
                message: error.message
            })
        };
    }
};