const { getSequelizeInstance } = require('./_shared/db');
const definePropietario = require('./_shared/models/Propietario');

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
        const Propietario = definePropietario(sequelize);

        const propietario = await Propietario.findOne({
            where: {
                id_usuario: id,
                eliminado: false
            }
        });

        if (!propietario) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: 'Propietario no encontrado' })
            };
        }

        propietario.eliminado = true;
        await propietario.save();

        return {
            statusCode: 200,
            body: JSON.stringify({ message: 'Propietario eliminado correctamente' })
        };
    } catch (error) {
        console.error('Error al eliminar el propietario:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno del servidor al eliminar el propietario',
                message: error.message
            })
        };
    }
};