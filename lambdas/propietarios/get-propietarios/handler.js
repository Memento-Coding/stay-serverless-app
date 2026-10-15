const { getSequelizeInstance } = require('./_shared/db');
const definePropietario = require('./_shared/models/Propietario');

exports.handler = async (event) => {
    try {
        const sequelize = await getSequelizeInstance();
        const Propietario = definePropietario(sequelize);

        const propietarios = await Propietario.findAll({
            where: { eliminado: false }
        });

        return {
            statusCode: 200,
            body: JSON.stringify(propietarios)
        };
    } catch (error) {
        console.error('Error al obtener propietarios::', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener propietarios',
                message: error.message
            })
        };
    }
};