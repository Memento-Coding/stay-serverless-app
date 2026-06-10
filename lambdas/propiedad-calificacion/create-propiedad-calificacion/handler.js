const { getSequelizeInstance } = require('./db');
const definePropiedadCalificacion = require('./PropiedadCalificacion');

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

        const { id_propiedad, id_calificacion } = body;

        if (!id_propiedad || !id_calificacion) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad e id_calificacion son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const PropiedadCalificacion = definePropiedadCalificacion(sequelize);

        const existente = await PropiedadCalificacion.findOne({
            where: {
                id_propiedad
            }
        });

        if (existente) {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'La propiedad ya tiene una calificación asociada'
                })
            };
        }

        const existenteCalificacion = await PropiedadCalificacion.findOne({
            where: {
                id_calificacion
            }
        });

        if (existenteCalificacion) {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'La calificación ya está asociada a otra propiedad'
                })
            };
        }

        const relacion = await PropiedadCalificacion.create({
            id_propiedad,
            id_calificacion
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Relación propiedad-calificación creada exitosamente',
                relacion
            })
        };

    } catch (error) {
        console.error('Error creating propiedad_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al crear la relación',
                message: error.message
            })
        };
    }
};