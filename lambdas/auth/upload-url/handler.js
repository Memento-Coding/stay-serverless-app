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
    if (tipo !== 'nit' && tipo !== 'cedula') {
        return resp(400, { error: "El campo tipo debe ser 'nit' o 'cedula'" });
    }
    const ext = CONTENT_TYPES[contentType];
    if (!ext) {
        return resp(400, { error: 'contentType no permitido' });
    }

    // cognito_sub es opcional; se ignora si no es un string no vacío.
    const sub = (typeof cognito_sub === 'string' && cognito_sub.trim() !== '')
        ? cognito_sub.trim()
        : null;

    if (!DOCS_BUCKET) {
        console.error('DOCS_BUCKET no está configurado');
        return resp(500, { error: 'Configuración de bucket ausente' });
    }

    // key privada: propietarios/<sub|uuid>/<tipo>-<ts>.<ext> (el correo no se usa, evita PII en la ruta)
    const key = `propietarios/${sub || crypto.randomUUID()}/${tipo}-${Date.now()}.${ext}`;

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
