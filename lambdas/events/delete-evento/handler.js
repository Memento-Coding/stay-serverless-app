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
        const sequelize = await getSequelizeInstance();
        const Evento = defineEvento(sequelize);

        const evento = await Evento.findOne({
            where: {
                id_evento: id,
                eliminado: false
            }
        });

        if (!evento) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Evento no encontrado' })
            };
        }

        evento.eliminado = true;
        await evento.save();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Evento eliminado lógicamente exitosamente',
                id_evento: id
            })
        };
    } catch (error) {
        console.error('Error deleting evento:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar el evento',
                message: error.message
            })
        };
    }
};
