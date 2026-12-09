const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { subDesdeEvento } = require('./_shared/verify');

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
    // Solo un usuario autenticado puede pedir una URL de subida. La carpeta del
    // objeto sale del `sub` del token verificado, nunca del cuerpo de la petición:
    // así nadie puede escribir en la carpeta de otro propietario.
    let sub;
    try {
        sub = await subDesdeEvento(event);
    } catch (e) {
        return resp(401, { error: 'No autorizado', message: e.message });
    }

    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return resp(400, { error: 'El cuerpo de la petición no es JSON válido' });
    }

    const { tipo, contentType } = body;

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

    if (!DOCS_BUCKET) {
        console.error('DOCS_BUCKET no está configurado');
        return resp(500, { error: 'Configuración de bucket ausente' });
    }

    // key privada. El correo no se usa (evita PII en la ruta):
    //   - avatar:    avatares/<sub>/avatar-<ts>.<ext>
    //   - documento: propietarios/<sub>/<tipo>-<ts>.<ext>
    const owner = sub;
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
