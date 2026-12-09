const { getSequelizeInstance } = require('./_shared/db');
const definePropietario = require('./_shared/models/Propietario');

exports.handler = async (event) => {
    try {
        const sequelize = await getSequelizeInstance();
        const Propietario = definePropietario(sequelize);

        // La lista no incluye las rutas de la cédula y el NIT: esos documentos
        // solo los consulta su dueño (GET /propietarios/{id}, con token).
        const propietarios = await Propietario.findAll({
            where: { eliminado: false },
            attributes: { exclude: ['foto_nit', 'foto_cedula'] }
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