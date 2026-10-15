const { getSequelizeInstance } = require('./_shared/db');
const definePropiedad = require('./_shared/models/Propiedad');

// La propiedad se elimina de forma logica (eliminado=true) pero su fila en
// negocio_vector se BORRA fisicamente: aunque la propiedad siga existiendo en
// la base con eliminado=true, el agente no debe poder recomendarla, asi que no
// debe quedar ningun vector asociado. Ambas operaciones van en la misma
// transaccion para que no quede inconsistencia (propiedad borrada pero vector
// vivo o viceversa).
const DELETE_NEGOCIO_VECTOR = 'DELETE FROM negocio_vector WHERE id = :id';

exports.handler = async (event) => {
    try {
        const id_propiedad = event.pathParameters?.id_propiedad;

        if (!id_propiedad) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad es obligatorio'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        const propiedad = await Propiedad.findOne({
            where: {
                id_propiedad,
                eliminado: false
            }
        });

        if (!propiedad) {
            return {
                statusCode: 404,
                body: JSON.stringify({
                    error: 'Propiedad no encontrada'
                })
            };
        }

        await sequelize.transaction(async (t) => {
            await propiedad.update({ eliminado: true }, { transaction: t });

            await sequelize.query(DELETE_NEGOCIO_VECTOR, {
                replacements: { id: String(id_propiedad) },
                transaction: t
            });
        });

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Propiedad eliminada exitosamente'
            })
        };

    } catch (error) {
        console.error('Error deleting propiedad:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al eliminar la propiedad',
                message: error.message
            })
        };
    }
};
