const { getSequelizeInstance } = require('./_shared/db');
const definePropiedadEvento = require('./_shared/models/PropiedadEvento');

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

        const { id_propiedad, id_evento } = body;

        if (!id_propiedad || !id_evento) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad e id_evento son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const PropiedadEvento = definePropiedadEvento(sequelize);

        const existente = await PropiedadEvento.findOne({
            where: {
                id_propiedad,
                id_evento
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

        const relacion = await PropiedadEvento.create({
            id_propiedad,
            id_evento
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Relación propiedad-evento creada exitosamente',
                relacion
            })
        };

    } catch (error) {
        console.error('Error creating propiedad_evento:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al crear la relación.',
                message: error.message
            })
        };
    }
};