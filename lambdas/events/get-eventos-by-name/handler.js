const { getSequelizeInstance } = require('./_shared/db');
const defineEvento = require('./_shared/models/Evento');
const { Op } = require('sequelize');

exports.handler = async (event) => {
    const nombre = (event.pathParameters || {}).nombre
                 || (event.queryStringParameters || {}).nombre;

    if (!nombre) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro nombre es requerido' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Evento = defineEvento(sequelize);

        const eventos = await Evento.findAll({
            where: {
                nombre: {
                    [Op.iLike]: `%${nombre}%`
                },
                eliminado: false
            },
            order: [['nombre', 'ASC']]
        });

        if (eventos.length === 0) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'No se encontraron eventos con ese nombre' })
            };
        }

        return {
            statusCode: 200,
            body: JSON.stringify({
                total: eventos.length,
                eventos
            })
        };
    } catch (error) {
        console.error("Error reading evento:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al obtener el evento',
                message: error.message
            })
        };
    }
};
