const { getSequelizeInstance } = require('./_shared/db');
const defineUser = require('./_shared/models/User');
const { signAvatarGetUrl } = require('./_shared/s3');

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

        // foto_perfil se devuelve ya resuelta a URL (firmada si es key S3).
        const plain = user.toJSON();
        plain.foto_perfil = await signAvatarGetUrl(user.foto_perfil);

        return {
            statusCode: 200,
            body: JSON.stringify(plain)
        };
    } catch (error) {
        console.error('Error al obtener el usuario:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al obtener el usuario',
                message: error.message
            })
        };
    }
};
