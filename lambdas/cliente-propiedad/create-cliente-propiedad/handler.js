const { getSequelizeInstance } = require('./_shared/db');
const defineClientePropiedad = require('./_shared/models/ClientePropiedad');

exports.handler = async (event) => {
    try {
        let body;

        if (event.body) {
            body = typeof event.body === 'string'
                ? JSON.parse(event.body)
                : event.body;
        } else {
            body = event;
        }

        const { id_usuario, id_propiedad } = body;

        if (!id_usuario || !id_propiedad) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_usuario e id_propiedad son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const ClientePropiedad = defineClientePropiedad(sequelize);

        const existente = await ClientePropiedad.findOne({
            where: {
                id_usuario,
                id_propiedad
            }
        });

        if (existente) {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'La relación ya existe'
                })
            };
        }

        const relacion = await ClientePropiedad.create({
            id_usuario,
            id_propiedad
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Relación cliente-propiedad creada exitosamente',
                relacion
            })
        };
    } catch (error) {
        console.error('Error creating cliente_propiedad:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al crear la relación',
                message: error.message
            })
        };
    }
};
