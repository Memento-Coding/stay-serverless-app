const { getSequelizeInstance } = require('./_shared/db');
const definePropiedad = require('./_shared/models/Propiedad');
const { generarEmbedding, vectorLiteral } = require('./_shared/bedrock_client');

// UPSERT de la propiedad en la tabla EXISTENTE negocio_vector (compartida con
// la ingesta de negocios). id = id_propiedad (texto) y categoria = 'propiedad'
// para distinguir las propiedades del resto de negocios en el mismo espacio
// vectorial. Solo se vectoriza nombre + descripcion; nit y foto NUNCA entran al
// embedding (no aportan a la busqueda semantica y el nit es sensible).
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
        let body;

        if (event.body) {
            body = typeof event.body === 'string'
                ? JSON.parse(event.body)
                : event.body;
        } else {
            body = event;
        }

        const {
            nombre,
            descripcion,
            direccion,
            nit,
            foto,
            id_propietario
        } = body;

        if (!nombre || !direccion || !id_propietario) {
            return {
                statusCode: 400,
                body: JSON.stringify({
                    error: 'nombre, direccion e id_propietario son obligatorios'
                })
            };
        }

        const sequelize = await getSequelizeInstance();
        const Propiedad = definePropiedad(sequelize);

        // Transaccion gestionada: la propiedad y su embedding en negocio_vector
        // se escriben de forma atomica contra la MISMA base Postgres 'stay'. Si
        // el embedding (Bedrock) falla, Sequelize hace rollback y la propiedad
        // no queda registrada a medias.
        const nuevaPropiedad = await sequelize.transaction(async (t) => {
            const propiedad = await Propiedad.create({
                nombre,
                descripcion,
                direccion,
                nit,
                foto,
                id_propietario
            }, { transaction: t });

            const emb = await generarEmbedding(nombre + '. ' + (descripcion || ''));

            await sequelize.query(UPSERT_NEGOCIO_VECTOR, {
                replacements: {
                    id: String(propiedad.id_propiedad),
                    nombre,
                    descripcion: descripcion || null,
                    emb: vectorLiteral(emb)
                },
                transaction: t
            });

            return propiedad;
        });

        return {
            statusCode: 201,
            body: JSON.stringify({
                message: 'Propiedad creada exitosamente',
                propiedad: nuevaPropiedad
            })
        };

    } catch (error) {
        console.error('Error creating propiedad:', error);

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
                error: 'Error interno al crear la propiedad',
                message: error.message
            })
        };
    }
};
