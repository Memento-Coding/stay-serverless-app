const { getSequelizeInstance } = require('./_shared/db');
const defineEvento = require('./_shared/models/Evento');

exports.handler = async (event) => {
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

        const newEvento = await Evento.create({
            nombre,
            fecha_hora_inicio,
            fecha_hora_fin,
            foto: foto ?? null
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Evento creado exitosamente',
                evento: newEvento
            })
        };
    } catch (error) {
        console.error("Error creating evento:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: "Error interno al crear el evento",
                message: error.message
            })
        };
    }
};
