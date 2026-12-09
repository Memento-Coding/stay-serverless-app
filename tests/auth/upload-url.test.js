const HANDLER = '../../lambdas/auth/upload-url/handler';

const FIXED_URL = 'https://signed.example/put';
const mockGetSignedUrl = jest.fn().mockResolvedValue(FIXED_URL);

// @aws-sdk/client-s3 y s3-request-presigner NO están en moduleNameMapper del repo:
// se resuelven por estos jest.mock factory, por lo que no requieren el módulo real instalado.
// `virtual: true` porque estos paquetes no están instalados en <rootDir>/node_modules
// ni en moduleNameMapper: jest los resuelve enteramente por el factory del mock.
jest.mock('@aws-sdk/client-s3', () => ({
    S3Client: jest.fn(() => ({})),
    // PutObjectCommand como factory que captura sus params para poder asertarlos.
    PutObjectCommand: jest.fn((p) => ({ __type: 'PutObject', ...p }))
}), { virtual: true });
jest.mock('@aws-sdk/s3-request-presigner', () => ({
    getSignedUrl: (...args) => mockGetSignedUrl(...args)
}), { virtual: true });

// Token verificado: por defecto pertenece a 'sub-123'. mockTokenError simula un token inválido.
let mockTokenError = null;
jest.mock('../../lambdas/_shared/verify', () => ({
    subDesdeEvento: jest.fn(async () => {
        if (mockTokenError) throw mockTokenError;
        return 'sub-123';
    })
}));

const { PutObjectCommand } = require('@aws-sdk/client-s3');

function load() {
    let handler;
    jest.isolateModules(() => { handler = require(HANDLER).handler; });
    return handler;
}

function body(over = {}) {
    return JSON.stringify({ tipo: 'nit', contentType: 'application/pdf', ...over });
}

beforeEach(() => {
    mockTokenError = null;
    mockGetSignedUrl.mockClear();
    mockGetSignedUrl.mockResolvedValue(FIXED_URL);
    PutObjectCommand.mockClear();
    process.env.DOCS_BUCKET = 'stay-docs-test';
    process.env.AWS_REGION = 'us-east-1';
});

test('400 si el body no es JSON válido', async () => {
    expect((await load()({ body: '{bad' })).statusCode).toBe(400);
});

test('400 si tipo es inválido', async () => {
    const res = await load()({ body: body({ tipo: 'otro' }) });
    expect(res.statusCode).toBe(400);
});

test('400 si contentType no está en la allowlist', async () => {
    const res = await load()({ body: body({ contentType: 'application/zip' }) });
    expect(res.statusCode).toBe(400);
});

test('500 si falta DOCS_BUCKET', async () => {
    delete process.env.DOCS_BUCKET;
    const res = await load()({ body: body() });
    expect(res.statusCode).toBe(500);
});

test('500 si getSignedUrl falla', async () => {
    mockGetSignedUrl.mockRejectedValueOnce(new Error('presigner down'));
    const res = await load()({ body: body() });
    expect(res.statusCode).toBe(500);
});

test.each([
    ['nit', 'application/pdf', 'pdf'],
    ['cedula', 'image/jpeg', 'jpg'],
    ['cedula', 'image/png', 'png']
])('200 para tipo:%s / %s con uploadUrl+key+contentType+expiresIn', async (tipo, contentType, ext) => {
    const res = await load()({ body: body({ tipo, contentType }) });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b.uploadUrl).toBe(FIXED_URL);
    expect(b.contentType).toBe(contentType);
    expect(b.expiresIn).toBe(600);
    // key: propietarios/<sub>/<tipo>-<ts>.<ext>
    expect(b.key).toMatch(new RegExp(`^propietarios/sub-123/${tipo}-\\d+\\.${ext}$`));

    // El PutObjectCommand se firma con ContentType === contentType (coincidencia de firma).
    const cmdParams = PutObjectCommand.mock.calls[0][0];
    expect(cmdParams.ContentType).toBe(contentType);
    expect(cmdParams.Bucket).toBe('stay-docs-test');
    expect(cmdParams.Key).toBe(b.key);
    // expiresIn pasado a getSignedUrl coincide con la respuesta.
    expect(mockGetSignedUrl.mock.calls[0][2]).toEqual({ expiresIn: 600 });
});

test('401 sin token válido', async () => {
    mockTokenError = new Error('Falta el encabezado Authorization');
    const res = await load()({ body: body() });
    expect(res.statusCode).toBe(401);
    expect(mockGetSignedUrl).not.toHaveBeenCalled();
});

test('la carpeta sale del token, no del cuerpo de la petición', async () => {
    const res = await load()({ body: body({ cognito_sub: 'otro-usuario' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).key).toMatch(/^propietarios\/sub-123\/nit-\d+\.pdf$/);
});
