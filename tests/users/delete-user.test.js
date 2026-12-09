jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/authModels', () => ({
    defineUsuario: jest.fn(),
    definePropietario: jest.fn()
}));
let mockDenegado = null;
jest.mock('../../lambdas/_shared/autorizacion', () => ({
    exigirDueno: jest.fn(async () => (mockDenegado ? { denegado: mockDenegado } : { sub: 'sub-1' }))
}));
const mockSend = jest.fn();
jest.mock('@aws-sdk/client-s3', () => ({
    S3Client: jest.fn(() => ({ send: (...a) => mockSend(...a) })),
    ListObjectsV2Command: jest.fn((p) => ({ __type: 'List', ...p })),
    DeleteObjectsCommand: jest.fn((p) => ({ __type: 'Delete', ...p }))
}));

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const models = require('../../lambdas/_shared/models/authModels');
const { exigirDueno } = require('../../lambdas/_shared/autorizacion');
const { handler } = require('../../lambdas/users/delete-user/handler');

function mockUsuario(usuario, propietario = null) {
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(usuario) });
    models.definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(propietario) });
}

beforeEach(() => {
    mockDenegado = null;
    mockSend.mockReset();
    exigirDueno.mockClear();
    getSequelizeInstance.mockReset();
    getSequelizeInstance.mockResolvedValue({});
    process.env.DOCS_BUCKET = 'docs-test';
    // Por defecto cada prefijo tiene un objeto.
    mockSend.mockImplementation(async (cmd) => (cmd.__type === 'List'
        ? { Contents: [{ Key: `${cmd.Prefix}x.pdf` }], IsTruncated: false }
        : {}));
});

test('400 si falta id', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    mockUsuario(null);
    expect((await handler({ pathParameters: { id: 'u1' } })).statusCode).toBe(404);
});

test('por la API exige que el token sea del propio usuario', async () => {
    mockDenegado = { statusCode: 403, body: '{}' };
    mockUsuario({ save: jest.fn() });
    const res = await handler({ pathParameters: { id: 'u1' }, requestContext: {} });
    expect(res.statusCode).toBe(403);
    expect(mockSend).not.toHaveBeenCalled();
});

test('invocación directa (sin requestContext) no pide token', async () => {
    mockUsuario({ cognito_sub: 'sub-1', save: jest.fn() });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(200);
    expect(exigirDueno).not.toHaveBeenCalled();
});

test('200 borra de S3 la cédula, el NIT y el avatar, y limpia las rutas', async () => {
    const save = jest.fn().mockResolvedValue();
    const propSave = jest.fn().mockResolvedValue();
    const usuario = { cognito_sub: 'sub-1', foto_perfil: 'avatares/sub-1/avatar-1.jpg', save };
    const propietario = { foto_nit: 'propietarios/sub-1/nit-1.pdf', foto_cedula: 'propietarios/sub-1/cedula-1.pdf', save: propSave };
    mockUsuario(usuario, propietario);
    const res = await handler({ pathParameters: { id: 'u1' }, requestContext: {} });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).documentosBorrados).toBe(2);
    const prefijos = mockSend.mock.calls.filter(([c]) => c.__type === 'List').map(([c]) => c.Prefix);
    expect(prefijos).toEqual(['propietarios/sub-1/', 'avatares/sub-1/']);
    expect(propietario).toMatchObject({ foto_nit: null, foto_cedula: null, eliminado: true });
    expect(usuario).toMatchObject({ eliminado: true, foto_perfil: null });
    expect(save).toHaveBeenCalled();
    expect(propSave).toHaveBeenCalled();
});

test('500 en error', async () => {
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});
