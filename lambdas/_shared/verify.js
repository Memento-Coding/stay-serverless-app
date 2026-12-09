const crypto = require('crypto');

// Verificación del idToken de Cognito usando el módulo nativo `crypto` de Node 20.
// Se elige crypto nativo en lugar de una librería externa (aws-jwt-verify / jsonwebtoken)
// porque el repo no incluye ninguna librería JWT en los package.json de las lambdas; evitar
// una dependencia extra reduce el tamaño del zip y la superficie de supply-chain. Node 20
// soporta crypto.createPublicKey({ key: jwk, format: 'jwk' }) y crypto.createVerify('RSA-SHA256'),
// suficiente para validar la firma RS256 sobre `${header}.${payload}`.
//
// Env vars requeridas por el handler que consume este módulo:
//   COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, AWS_REGION.

// Error tipado que el handler mapea a 401.
class InvalidTokenError extends Error {
    constructor(message) {
        super(message);
        this.name = 'InvalidTokenError';
    }
}

// Caché del JWKS en memoria por `kid` (persiste entre invocaciones calientes de la Lambda).
const jwksCache = new Map();

function base64UrlDecode(str) {
    return Buffer.from(str, 'base64url');
}

function parseJsonSegment(segment) {
    return JSON.parse(base64UrlDecode(segment).toString('utf8'));
}

// Descarga el JWKS del User Pool. Se puede inyectar un `fetchJwks` en tests para no tocar red.
async function defaultFetchJwks(region, userPoolId) {
    const url = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`;
    const res = await fetch(url);
    if (!res.ok) {
        throw new InvalidTokenError('No se pudo obtener el JWKS del User Pool');
    }
    const data = await res.json();
    return data.keys || [];
}

async function getKeyByKid(kid, { region, userPoolId, fetchJwks }) {
    if (jwksCache.has(kid)) {
        return jwksCache.get(kid);
    }
    const fetcher = fetchJwks || defaultFetchJwks;
    const keys = await fetcher(region, userPoolId);
    jwksCache.clear();
    for (const jwk of keys) {
        jwksCache.set(jwk.kid, jwk);
    }
    return jwksCache.get(kid);
}

// Verifica el idToken de Cognito y devuelve { sub, email, name } del payload verificado.
// Lanza InvalidTokenError ante cualquier fallo de verificación (firma, claims, expiración).
async function verifyIdToken(idToken, opts = {}) {
    const { region, userPoolId, clientId, fetchJwks } = opts;

    if (!idToken || typeof idToken !== 'string') {
        throw new InvalidTokenError('idToken ausente o con formato inválido');
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
        throw new InvalidTokenError('El idToken no tiene el formato JWT esperado');
    }
    const [headerB64, payloadB64, signatureB64] = parts;

    let header;
    let payload;
    try {
        header = parseJsonSegment(headerB64);
        payload = parseJsonSegment(payloadB64);
    } catch {
        throw new InvalidTokenError('No se pudo decodificar el idToken');
    }

    if (header.alg !== 'RS256' || !header.kid) {
        throw new InvalidTokenError('Algoritmo o kid del idToken no soportado');
    }

    // Localizar la clave pública por kid (con caché en memoria).
    const jwk = await getKeyByKid(header.kid, { region, userPoolId, fetchJwks });
    if (!jwk) {
        throw new InvalidTokenError('No se encontró la clave de firma del idToken');
    }

    // Verificar la firma RS256 sobre `${header}.${payload}`.
    let signatureValid = false;
    try {
        const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(`${headerB64}.${payloadB64}`);
        verifier.end();
        signatureValid = verifier.verify(publicKey, base64UrlDecode(signatureB64));
    } catch {
        throw new InvalidTokenError('No se pudo verificar la firma del idToken');
    }
    if (!signatureValid) {
        throw new InvalidTokenError('La firma del idToken no es válida');
    }

    // Validar claims.
    const expectedIss = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`;
    if (payload.iss !== expectedIss) {
        throw new InvalidTokenError('El emisor (iss) del idToken no es válido');
    }
    if (payload.token_use !== 'id') {
        throw new InvalidTokenError('El token_use del idToken no es "id"');
    }
    if (payload.aud !== clientId) {
        throw new InvalidTokenError('El audience (aud) del idToken no coincide con el App Client');
    }
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) {
        throw new InvalidTokenError('El idToken está expirado');
    }

    return {
        sub: payload.sub,
        email: payload.email,
        name: payload.name
    };
}

// Verifica el accessToken de Cognito (el que la app envía como "Authorization: Bearer").
// Mismas comprobaciones de firma que el idToken, pero con los claims propios del
// accessToken: token_use = "access" y client_id (en lugar de aud).
async function verifyAccessToken(accessToken, opts = {}) {
    const { region, userPoolId, clientId, fetchJwks } = opts;

    if (!accessToken || typeof accessToken !== 'string') {
        throw new InvalidTokenError('accessToken ausente o con formato inválido');
    }
    const parts = accessToken.split('.');
    if (parts.length !== 3) {
        throw new InvalidTokenError('El accessToken no tiene el formato JWT esperado');
    }
    const [headerB64, payloadB64, signatureB64] = parts;

    let header;
    let payload;
    try {
        header = parseJsonSegment(headerB64);
        payload = parseJsonSegment(payloadB64);
    } catch {
        throw new InvalidTokenError('No se pudo decodificar el accessToken');
    }
    if (header.alg !== 'RS256' || !header.kid) {
        throw new InvalidTokenError('Algoritmo o kid del accessToken no soportado');
    }

    const jwk = await getKeyByKid(header.kid, { region, userPoolId, fetchJwks });
    if (!jwk) {
        throw new InvalidTokenError('No se encontró la clave de firma del accessToken');
    }

    let signatureValid = false;
    try {
        const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
        const verifier = crypto.createVerify('RSA-SHA256');
        verifier.update(`${headerB64}.${payloadB64}`);
        verifier.end();
        signatureValid = verifier.verify(publicKey, base64UrlDecode(signatureB64));
    } catch {
        throw new InvalidTokenError('No se pudo verificar la firma del accessToken');
    }
    if (!signatureValid) {
        throw new InvalidTokenError('La firma del accessToken no es válida');
    }

    const expectedIss = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`;
    if (payload.iss !== expectedIss) {
        throw new InvalidTokenError('El emisor (iss) del accessToken no es válido');
    }
    if (payload.token_use !== 'access') {
        throw new InvalidTokenError('El token_use del accessToken no es "access"');
    }
    if (payload.client_id !== clientId) {
        throw new InvalidTokenError('El client_id del accessToken no coincide con el App Client');
    }
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) {
        throw new InvalidTokenError('El accessToken está expirado');
    }

    return { sub: payload.sub };
}

// Lee "Authorization: Bearer <accessToken>" del evento de API Gateway, lo verifica
// y devuelve el `sub` de Cognito del usuario autenticado.
// Lanza InvalidTokenError si falta el encabezado o el token no es válido.
async function subDesdeEvento(event, opts = {}) {
    const headers = (event && event.headers) || {};
    const valor = headers.Authorization || headers.authorization || '';
    const token = typeof valor === 'string' ? valor.replace(/^Bearer\s+/i, '').trim() : '';
    if (!token) {
        throw new InvalidTokenError('Falta el encabezado Authorization');
    }
    const { sub } = await verifyAccessToken(token, {
        region: opts.region || process.env.AWS_REGION,
        userPoolId: opts.userPoolId || process.env.COGNITO_USER_POOL_ID,
        clientId: opts.clientId || process.env.COGNITO_CLIENT_ID,
        fetchJwks: opts.fetchJwks,
    });
    return sub;
}

module.exports = { verifyIdToken, verifyAccessToken, subDesdeEvento, InvalidTokenError };
