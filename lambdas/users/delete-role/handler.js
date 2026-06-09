const { getSequelizeInstance } = require('./db');
const defineRole = require('./Role');

exports.handler = async (event) => {
    const id = (event.pathParameters || {}).id
             || (event.queryStringParameters || {}).id;

    if (!id) {
        return {
            statusCode: 400,
            body: JSON.stringify({ error: 'El parámetro id es requerido' })
        };
    }

    try {
        const sequelize = await getSequelizeInstance();
        const Role = defineRole(sequelize);

        const role = await Role.findOne({
            where: {
                id_rol: id,
                eliminado: false
            }
        });

        if (!role) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Rol no encontrado' })
            };
        }

        // Borrado lógico: marcar como eliminado en lugar de eliminar físicamente
        role.eliminado = true;
        await role.save();

        return {
            statusCode: 200,
            body: JSON.stringify({ message: 'Rol eliminado correctamente' })
        };
    } catch (error) {
        console.error('Error al eliminar el rol:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al eliminar el rol',
                message: error.message
            })
        };
    }
};
