const { getSequelizeInstance } = require('./_shared/db');
const definePropiedad = require('./_shared/models/Propiedad');
const { generarEmbedding, vectorLiteral } = require('./_shared/bedrock_client');

// Mismo UPSERT que en create-propiedad: la fila de negocio_vector usa
// id = id_propiedad y categoria = 'propiedad'. Solo se regenera el embedding
// cuando cambian nombre o descripcion (lo unico que se vectoriza); cambios en
// nit/foto/direccion/id_propietario no tocan el vector.
const UPSERT_NEGOCIO_VECTOR = `
    INSERT INTO negocio_vector (id, nombre, categoria, descripcion, embedding, actualizado_en)
    VALUES (:id, :nombre, 'propiedad', :descripcion, CAST(:emb AS vector), now())
    ON CONFLICT (id) DO UPDATE SET
        nombre         = EXCLUDED.nombre,
        categoria      = EXCLUDED.categoria,
        descripcion    = EXCLUDED.descripcion,
        embedding      = EXCLUDED.embedding,
        actualizado_en = now()
`;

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

        const body = typeof event.body === 'string'
            ? JSON.parse(event.body)
            : event.body;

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

        const camposActualizar = {};

        if (body.nombre !== undefined) {
            camposActualizar.nombre = body.nombre;
        }

        if (body.descripcion !== undefined) {
            camposActualizar.descripcion = body.descripcion;
        }

        if (body.direccion !== undefined) {
            camposActualizar.direccion = body.direccion;
        }

        if (body.nit !== undefined) {
            camposActualizar.nit = body.nit;
        }

        if (body.foto !== undefined) {
            camposActualizar.foto = body.foto;
        }

        if (body.id_propietario !== undefined) {
            camposActualizar.id_propietario = body.id_propietario;
        }

        // Solo hay que revectorizar si cambia algo de lo que compone el embedding
        // (nombre o descripcion). Comparamos contra el valor actual de la fila.
        const cambiaNombre = camposActualizar.nombre !== undefined
            && camposActualizar.nombre !== propiedad.nombre;
        const cambiaDescripcion = camposActualizar.descripcion !== undefined
            && camposActualizar.descripcion !== propiedad.descripcion;
        const regenerarEmbedding = cambiaNombre || cambiaDescripcion;

        await sequelize.transaction(async (t) => {
            await propiedad.update(camposActualizar, { transaction: t });

            if (regenerarEmbedding) {
                const nombreFinal = propiedad.nombre;
                const descripcionFinal = propiedad.descripcion;
                const emb = await generarEmbedding(nombreFinal + '. ' + (descripcionFinal || ''));

                await sequelize.query(UPSERT_NEGOCIO_VECTOR, {
                    replacements: {
                        id: String(id_propiedad),
                        nombre: nombreFinal,
                        descripcion: descripcionFinal || null,
                        emb: vectorLiteral(emb)
                    },
                    transaction: t
                });
            }
        });

        return {
            statusCode: 200,
            body: JSON.stringify({
                message: 'Propiedad actualizada exitosamente',
                propiedad
            })
        };

    } catch (error) {
        console.error('Error updating propiedad:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return {
                statusCode: 409,
                body: JSON.stringify({
                    error: 'Ya existe una propiedad con ese NIT'
                })
            };
        }

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Error interno al actualizar la propiedad',
                message: error.message
            })
        };
    }
};
