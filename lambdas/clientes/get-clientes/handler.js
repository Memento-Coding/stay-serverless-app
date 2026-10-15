const { getSequelizeInstance } = require('./_shared/db');
const defineCliente = require('./_shared/models/Cliente');

exports.handler = async (event) => {
    try {
        const sequelize = await getSequelizeInstance();
        const Cliente = defineCliente(sequelize);

        const clientes = await Cliente.findAll({
            where: { eliminado: false }
        });

        return {
            statusCode: 200,
            body: JSON.stringify(clientes)
        };
    } catch (error) {
        console.error('Error al obtener clientes::', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener clientes',
                message: error.message
            })
        };
    }
};