const { getSequelizeInstance } = require('./db');
const defineRole = require('./Role');

exports.handler = async (event) => {
    try {
        const sequelize = await getSequelizeInstance();
        const Role = defineRole(sequelize);

        const roles = await Role.findAll();

        return {
            statusCode: 200,
            body: JSON.stringify(roles)
        };
    } catch (error) {
        console.error("Error reading roles::", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ 
                error: "Error interno del servidor al obtener roles", 
                message: error.message 
            })
        };
    }
};
