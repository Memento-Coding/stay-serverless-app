const { S3Client, ListObjectsV2Command, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
const { getSequelizeInstance } = require('./_shared/db');
const { defineUsuario, definePropietario } = require('./_shared/models/authModels');
const { exigirDueno } = require('./_shared/autorizacion');

const s3Client = new S3Client({ region: process.env.AWS_REGION });

// Borra todos los objetos bajo un prefijo del bucket privado de documentos.
async function borrarPrefijo(bucket, prefijo) {
    let token;
    let total = 0;
    do {
        const lista = await s3Client.send(new ListObjectsV2Command({
            Bucket: bucket, Prefix: prefijo, ContinuationToken: token
        }));
        const objetos = (lista.Contents || []).map((o) => ({ Key: o.Key }));
        if (objetos.length) {
            await s3Client.send(new DeleteObjectsCommand({
                Bucket: bucket, Delete: { Objects: objetos, Quiet: true }
            }));
            total += objetos.length;
        }
        token = lista.IsTruncated ? lista.NextContinuationToken : undefined;
    } while (token);
    return total;
}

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
        const Usuario = defineUsuario(sequelize);

        // Por la API (evento con requestContext) solo el propio usuario puede
        // borrar su cuenta. La invocación directa de la Lambda, que usa el equipo
        // para atender las solicitudes de eliminación, ya está protegida por IAM.
        if (event.requestContext) {
            const { denegado } = await exigirDueno(event, id, Usuario);
            if (denegado) return denegado;
        }

        const user = await Usuario.findOne({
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

        // La cédula, el NIT y la foto de perfil se borran de S3; en la base se
        // quitan las rutas que apuntaban a ellos.
        let documentosBorrados = 0;
        const bucket = process.env.DOCS_BUCKET;
        if (bucket && user.cognito_sub) {
            documentosBorrados += await borrarPrefijo(bucket, `propietarios/${user.cognito_sub}/`);
            documentosBorrados += await borrarPrefijo(bucket, `avatares/${user.cognito_sub}/`);
        }
        const Propietario = definePropietario(sequelize);
        const propietario = await Propietario.findOne({ where: { id_usuario: id } });
        if (propietario) {
            propietario.foto_nit = null;
            propietario.foto_cedula = null;
            propietario.eliminado = true;
            await propietario.save();
        }

        // Borrado lógico: marcar como eliminado en lugar de eliminar físicamente
        user.eliminado = true;
        if (typeof user.foto_perfil === 'string' && user.foto_perfil.startsWith('avatares/')) {
            user.foto_perfil = null;
        }
        await user.save();

        return {
            statusCode: 200,
            body: JSON.stringify({ message: 'Usuario eliminado correctamente', documentosBorrados })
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
