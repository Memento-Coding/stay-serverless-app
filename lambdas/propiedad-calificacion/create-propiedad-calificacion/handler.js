const { getSequelizeInstance } = require('./_shared/db');
const defineCalificacion = require('./_shared/models/Calificacion');
const { recalcularPromedioPropiedad } = require('./_shared/recalcular');

// FEAT-002: registrar/actualizar la calificacion de un cliente sobre una
// propiedad. Antes este endpoint rechazaba (409) si la propiedad ya tenia una
// calificacion asociada en la tabla puente. Ahora hace UPSERT por
// (id_propiedad, id_cliente): si el cliente ya habia calificado la propiedad,
// se actualiza su rating; si no, se crea uno nuevo. Tras escribir, se recalcula
// el promedio DERIVADO de la propiedad dentro de la MISMA transaccion para que
// calificacion_promedio y total_calificaciones queden siempre sincronizados.
exports.handler = async (event) => {
    try {
        let body;

        if (event.body) {
            body = typeof event.body === 'string'
                ? JSON.parse(event.body)
                : event.body;
        } else {
            body = event;
        }

        const { id_propiedad, id_cliente, cantidad_estrellas, comentario } = body;

        if (!id_propiedad || !id_cliente || cantidad_estrellas === undefined || cantidad_estrellas === null) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'id_propiedad, id_cliente y cantidad_estrellas son obligatorios'
                })
            };
        }

        if (cantidad_estrellas < 1 || cantidad_estrellas > 5) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'cantidad_estrellas debe estar entre 1 y 5'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Calificacion = defineCalificacion(sequelize);

        // Transaccion gestionada: el upsert del rating y el recalculo del
        // promedio ocurren de forma atomica contra la base 'stay'.
        const { calificacion, creada } = await sequelize.transaction(async (t) => {
            // Un unico rating activo por (propiedad, cliente). El indice UNIQUE
            // parcial de la migracion respalda esta regla a nivel de BD.
            const existente = await Calificacion.findOne({
                where: {
                    id_propiedad,
                    id_cliente,
                    eliminado: false
                },
                transaction: t
            });

            let registro;
            let fueCreada;

            if (existente) {
                await existente.update(
                    { cantidad_estrellas, comentario },
                    { transaction: t }
                );
                registro = existente;
                fueCreada = false;
            } else {
                registro = await Calificacion.create({
                    cantidad_estrellas,
                    comentario,
                    id_cliente,
                    id_propiedad
                }, { transaction: t });
                fueCreada = true;
            }

            await recalcularPromedioPropiedad(sequelize, id_propiedad, t);

            return { calificacion: registro, creada: fueCreada };
        });

        return {
            statusCode: creada ? 201 : 200,
            body: JSON.stringify({
                message: creada
                    ? 'Calificación registrada exitosamente'
                    : 'Calificación actualizada exitosamente',
                calificacion
            })
        };

    } catch (error) {
        console.error('Error creating propiedad_calificacion:', error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al registrar la calificación',
                message: error.message
            })
        };
    }
};
