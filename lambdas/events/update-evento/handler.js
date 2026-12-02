const { getSequelizeInstance } = require('./_shared/db');
const defineEvento = require('./_shared/models/Evento');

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
        let body;
        if (event.body) {
            body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
        } else {
            body = event;
        }

        const { nombre, fecha_hora_inicio, fecha_hora_fin, foto } = body;

        const sequelize = await getSequelizeInstance();
        const Evento = defineEvento(sequelize);

        const evento = await Evento.findOne({
            where: {
                id_evento: id
            }
        });

        if (!evento) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Evento no encontrado' })
            };
        }

        if (nombre !== undefined) evento.nombre = nombre;
        if (fecha_hora_inicio !== undefined) evento.fecha_hora_inicio = fecha_hora_inicio;
        if (fecha_hora_fin !== undefined) evento.fecha_hora_fin = fecha_hora_fin;
        if (foto !== undefined) evento.foto = foto;

        await evento.save();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Evento actualizado exitosamente',
                evento: evento
            })
        };
    } catch (error) {
        console.error('Error updating evento:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al actualizar el evento',
                message: error.message
            })
        };
    }
};
