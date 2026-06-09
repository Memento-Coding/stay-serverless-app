const { getSequelizeInstance } = require('./db');
const defineEvento = require('./Evento');

exports.handler = async (event) => {
    try {
        const id_evento = event.pathParameters ? event.pathParameters.id : null;

        if (!id_evento) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: "Falta el id_evento en los parámetros de la ruta" })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Evento = defineEvento(sequelize);

        const evento = await Evento.findByPk(id_evento);

        if (!evento) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: "Evento no encontrado" })
            };
        }

        await evento.destroy();

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Evento eliminado exitosamente',
                id_evento: id_evento
            })
        };
    } catch (error) {
        console.error("Error deleting evento:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: "Error interno al eliminar el evento",
                message: error.message
            })
        };
    }
};
