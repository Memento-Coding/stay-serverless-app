const { getSequelizeInstance } = require('./_shared/db');
const defineUser = require('./_shared/models/User');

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
        const User = defineUser(sequelize);

        const user = await User.findOne({
            where: {
                id_usuario: id,
                eliminado: false
            }
        });

        if (!user) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Usuario no encontrado' })
            };
        }

        // Borrado lógico: marcar como eliminado en lugar de eliminar físicamente
        user.eliminado = true;
        await user.save();

        return {
            statusCode: 200,
            body: JSON.stringify({ message: 'Usuario eliminado correctamente' })
        };
    } catch (error) {
        console.error('Error al eliminar el usuario:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al eliminar el usuario',
                message: error.message
            })
        };
    }
};
