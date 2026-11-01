const { getSequelizeInstance } = require('./_shared/db');
const definePropiedad = require('./_shared/models/Propiedad');
const { Op } = require('sequelize');

exports.handler = async (event) => {
    const pathNombre = (event.pathParameters || {}).nombre;
    const queryNombre = (event.queryStringParameters || {}).nombre;
    const nombreParametro = pathNombre || queryNombre;

    if (!nombreParametro) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro nombre es requerido' })
        };
    }

    try {
        const nombre = decodeURIComponent(
            queryNombre && !pathNombre
                ? String(nombreParametro).replace(/\+/g, ' ')
                : String(nombreParametro)
        );

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const propiedades = await Propiedad.findAll({
            where: {
                nombre: {
                    [Op.iLike]: `%${nombre}%`
                },
                eliminado: false
            },
            order: [['nombre', 'ASC']]
        });

        if (propiedades.length === 0) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'No se encontraron propiedades con ese nombre' })
            };
        }

        return {
            statusCode: 200,
            body: JSON.stringify({
                total: propiedades.length,
                propiedades
            })
        };

    } catch (error) {
        console.error('Error getting propiedades:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al obtener las propiedades',
                message: error.message
            })
        };
    }
};