const { getSequelizeInstance } = require('./db');
const defineUser = require('./User');

exports.handler = async (event) => {
    try {
        const sequelize = await getSequelizeInstance();
        const User = defineUser(sequelize);

        const users = await User.findAll({
            where: { eliminado: false }
        });

        return {
            statusCode: 200,
            body: JSON.stringify(users)
        };
    } catch (error) {
        console.error('Error al obtener usuarios::', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener usuarios',
                message: error.message
            })
        };
    }
};
