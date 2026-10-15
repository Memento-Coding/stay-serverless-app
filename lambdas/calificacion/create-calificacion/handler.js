const { getSequelizeInstance } = require('./_shared/db');
const defineCalificacion = require('./_shared/models/Calificacion');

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

        const {
            comentario,
            cantidad_estrellas,
            fecha_publicacion,
            id_cliente
        } = body;

        if (!cantidad_estrellas || !id_cliente) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'cantidad_estrellas e id_cliente son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Calificacion = defineCalificacion(sequelize);

        const nuevaCalificacion = await Calificacion.create({
            comentario,
            cantidad_estrellas,
            fecha_publicacion,
            id_cliente
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Calificación creada exitosamente',
                calificacion: nuevaCalificacion
            })
        };

    } catch (error) {
        console.error('Error creating calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al crear la calificación',
                message: error.message
            })
        };
    }
};