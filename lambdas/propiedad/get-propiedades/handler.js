const { getSequelizeInstance } = require('./db');
const definePropiedad = require('./Propiedad');

exports.handler = async () => {
    try {

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const propiedades = await Propiedad.findAll({
            where: {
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