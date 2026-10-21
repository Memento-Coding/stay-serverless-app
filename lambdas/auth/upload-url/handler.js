const crypto = require('crypto');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3Client = new S3Client({ region: process.env.AWS_REGION });
const DOCS_BUCKET = process.env.DOCS_BUCKET;

const EXPIRES_IN = 600; // segundos (10 min)

// contentType permitido => extensión del objeto
const CONTENT_TYPES = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png'
};

// contentType permitido para avatares (solo imágenes, sin PDF).
const AVATAR_CONTENT_TYPES = {
    'image/jpeg': 'jpg',
    'image/png': 'png'
};

// Tipos de documento soportados por este endpoint.
const DOC_TIPOS = new Set(['nit', 'cedula']);

function resp(statusCode, obj) {
    return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}

exports.handler = async (event) => {
    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return resp(400, { error: 'El cuerpo de la petición no es JSON válido' });
    }

    const { tipo, contentType, cognito_sub } = body;

    // --- Validaciones ---
    const esAvatar = tipo === 'avatar';
    if (!esAvatar && !DOC_TIPOS.has(tipo)) {
        return resp(400, { error: "El campo tipo debe ser 'nit', 'cedula' o 'avatar'" });
    }

    // El avatar solo admite imágenes; los documentos admiten también PDF.
    const ext = esAvatar ? AVATAR_CONTENT_TYPES[contentType] : CONTENT_TYPES[contentType];
    if (!ext) {
        return resp(400, {
            error: esAvatar
                ? 'contentType no permitido para avatar (usa image/jpeg o image/png)'
                : 'contentType no permitido'
        });
    }

    // cognito_sub es opcional; se ignora si no es un string no vacío.
    const sub = (typeof cognito_sub === 'string' && cognito_sub.trim() !== '')
        ? cognito_sub.trim()
        : null;

    if (!DOCS_BUCKET) {
        console.error('DOCS_BUCKET no está configurado');
        return resp(500, { error: 'Configuración de bucket ausente' });
    }

    // key privada. El correo no se usa (evita PII en la ruta):
    //   - avatar:    avatares/<sub|uuid>/avatar-<ts>.<ext>
    //   - documento: propietarios/<sub|uuid>/<tipo>-<ts>.<ext>
    const owner = sub || crypto.randomUUID();
    const key = esAvatar
        ? `avatares/${owner}/avatar-${Date.now()}.${ext}`
        : `propietarios/${owner}/${tipo}-${Date.now()}.${ext}`;

    let uploadUrl;
    try {
        const cmd = new PutObjectCommand({ Bucket: DOCS_BUCKET, Key: key, ContentType: contentType });
        uploadUrl = await getSignedUrl(s3Client, cmd, { expiresIn: EXPIRES_IN });
    } catch (error) {
        console.error('Error generando la URL prefirmada:', error);
        return resp(500, { error: 'No se pudo generar la URL de subida', message: error.message });
    }

    return resp(200, { uploadUrl, key, contentType, expiresIn: EXPIRES_IN });
};
