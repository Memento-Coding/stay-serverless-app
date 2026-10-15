const { getSequelizeInstance } = require('./_shared/db');
const definePropiedad = require('./_shared/models/Propiedad');

exports.handler = async (event) => {
    const id_propietario = (event.pathParameters || {}).id_propietario
        || (event.queryStringParameters || {}).id_propietario;

    if (!id_propietario) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro id_propietario es requerido' })
        };
    }

    try {

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const propiedades = await Propiedad.findAll({
            where: {
                id_propietario,
                eliminado: false
            },
            order: [['nombre', 'ASC']]
        });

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