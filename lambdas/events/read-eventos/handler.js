const { getSequelizeInstance } = require('./_shared/db');
const defineEvento = require('./_shared/models/Evento');

exports.handler = async (event) => {
    try {
        const sequelize = await getSequelizeInstance();
        const Evento = defineEvento(sequelize);

        // Los eventos eliminados (borrado lógico) no se exponen.
        const eventos = await Evento.findAll({ where: { eliminado: false } });

        return {
            statusCode: 200,
            body: JSON.stringify(eventos)
        };
    } catch (error) {
        console.error("Error reading eventos:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: "Error interno al obtener los eventos",
                message: error.message
            })
        };
    }
};
