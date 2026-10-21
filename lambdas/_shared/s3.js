// Helper compartido para servir la foto de perfil (foto_perfil).
//
// El campo `foto_perfil` de la tabla `usuario` puede contener dos tipos de
// valor (misma columna, por decisión de producto):
//   1. Una URL absoluta (empieza por http/https): foto pública de Google
//      (lh3.googleusercontent.com/...). Se usa tal cual, no se firma.
//   2. Una *key* de S3 (p. ej. "avatares/<sub>/avatar-123.jpg"): la imagen
//      vive en el bucket PRIVADO de documentos. Para mostrarla hay que firmar
//      una URL GET temporal (el bucket bloquea todo acceso público).
//
// `signAvatarGetUrl` normaliza ambos casos: devuelve una URL lista para
// pintar en el cliente, o null si no hay foto.

const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3Client = new S3Client({ region: process.env.AWS_REGION });
const DOCS_BUCKET = process.env.DOCS_BUCKET;

// Validez de la URL GET firmada. 1h es suficiente para una sesión de app;
// al re-loguear o recargar el perfil se vuelve a firmar.
const GET_EXPIRES_IN = 3600;

/**
 * Devuelve una URL lista para mostrar a partir del valor crudo de foto_perfil.
 * @param {string|null|undefined} fotoPerfil valor almacenado en la BD.
 * @returns {Promise<string|null>} URL absoluta (directa o firmada), o null.
 */
async function signAvatarGetUrl(fotoPerfil) {
    if (!fotoPerfil || typeof fotoPerfil !== 'string') return null;

    const value = fotoPerfil.trim();
    if (value === '') return null;

    // Caso 1: URL absoluta (Google u otra). Se usa tal cual.
    if (/^https?:\/\//i.test(value)) return value;

    // Caso 2: key de S3 en el bucket privado -> firmar GET temporal.
    if (!DOCS_BUCKET) {
        console.error('DOCS_BUCKET no está configurado; no se puede firmar la foto');
        return null;
    }
    try {
        const cmd = new GetObjectCommand({ Bucket: DOCS_BUCKET, Key: value });
        return await getSignedUrl(s3Client, cmd, { expiresIn: GET_EXPIRES_IN });
    } catch (error) {
        console.error('Error firmando la URL de la foto de perfil:', error.message);
        return null;
    }
}

module.exports = { signAvatarGetUrl, GET_EXPIRES_IN };
