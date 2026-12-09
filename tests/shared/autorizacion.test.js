// Verificación del accessToken de Cognito y control de dueño, con una clave
// RSA generada en la prueba (sin red: el JWKS se inyecta).
const crypto = require('crypto');
const { verifyAccessToken, subDesdeEvento } = require('../../lambdas/_shared/verify');
const { exigirDueno } = require('../../lambdas/_shared/autorizacion');

const REGION = 'us-east-2';
const POOL = 'us-east-2_TEST';
const CLIENT = 'cliente-app';
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' };
const opts = { region: REGION, userPoolId: POOL, clientId: CLIENT, fetchJwks: async () => [jwk] };

function firmar(payload, { kid = 'k1', clave = privateKey } = {}) {
    const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid })).toString('base64url');
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const firma = crypto.createSign('RSA-SHA256').update(`${h}.${p}`).sign(clave).toString('base64url');
    return `${h}.${p}.${firma}`;
}

function payload(over = {}) {
    return {
        sub: 'sub-1', token_use: 'access', client_id: CLIENT,
        iss: `https://cognito-idp.${REGION}.amazonaws.com/${POOL}`,
        exp: Math.floor(Date.now() / 1000) + 600, ...over
    };
}

describe('verifyAccessToken', () => {
    test('acepta un accessToken válido y devuelve el sub', async () => {
        await expect(verifyAccessToken(firmar(payload()), opts)).resolves.toEqual({ sub: 'sub-1' });
    });
    test.each([
        ['vencido', { exp: Math.floor(Date.now() / 1000) - 10 }],
        ['de otro App Client', { client_id: 'otro' }],
        ['de otro User Pool', { iss: 'https://cognito-idp.us-east-2.amazonaws.com/otro' }],
        ['idToken en lugar de accessToken', { token_use: 'id' }],
    ])('rechaza un token %s', async (_n, over) => {
        await expect(verifyAccessToken(firmar(payload(over)), opts)).rejects.toThrow();
    });
    test('rechaza un token firmado con otra clave', async () => {
        const otra = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
        await expect(verifyAccessToken(firmar(payload(), { clave: otra }), opts)).rejects.toThrow(/firma/);
    });
});

describe('subDesdeEvento', () => {
    test('lee el encabezado Authorization con prefijo Bearer', async () => {
        const event = { headers: { Authorization: `Bearer ${firmar(payload())}` } };
        await expect(subDesdeEvento(event, opts)).resolves.toBe('sub-1');
    });
    test('falla si no hay encabezado', async () => {
        await expect(subDesdeEvento({ headers: {} }, opts)).rejects.toThrow(/Authorization/);
    });
});

describe('exigirDueno', () => {
    const event = () => ({ headers: { authorization: `Bearer ${firmar(payload())}` } });
    const Usuario = (fila) => ({ findOne: jest.fn().mockResolvedValue(fila) });

    test('devuelve el sub si el token es del dueño', async () => {
        const r = await exigirDueno(event(), 'u1', Usuario({ cognito_sub: 'sub-1' }), opts);
        expect(r).toEqual({ sub: 'sub-1' });
    });
    test('403 si el recurso es de otro usuario', async () => {
        const r = await exigirDueno(event(), 'u2', Usuario({ cognito_sub: 'sub-2' }), opts);
        expect(r.denegado.statusCode).toBe(403);
    });
    test('401 sin token', async () => {
        const r = await exigirDueno({ headers: {} }, 'u1', Usuario({ cognito_sub: 'sub-1' }), opts);
        expect(r.denegado.statusCode).toBe(401);
    });
});
