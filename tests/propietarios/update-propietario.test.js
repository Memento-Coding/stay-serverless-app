jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Propietario', () => jest.fn());
jest.mock('../../lambdas/_shared/models/authModels', () => ({ defineUsuario: jest.fn(() => ({})) }));
// Dueño verificado por defecto ('sub-1'); mockDenegado simula un 401/403.
let mockDenegado = null;
jest.mock('../../lambdas/_shared/autorizacion', () => ({
    exigirDueno: jest.fn(async () => (mockDenegado ? { denegado: mockDenegado } : { sub: 'sub-1' }))
}));

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePropietario = require('../../lambdas/_shared/models/Propietario');
const { handler } = require('../../lambdas/propietarios/update-propietario/handler');

beforeEach(() => {
    mockDenegado = null;
    getSequelizeInstance.mockReset();
    definePropietario.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({ body: '{}' })).statusCode).toBe(400);
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: '{bad' })).statusCode).toBe(400);
});

test('400 si no hay campos', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: '{}' })).statusCode).toBe(400);
});

test('400 si foto_cedula supera 500 chars', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_cedula: 'x'.repeat(501) }) })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_nit: 'n' }) })).statusCode).toBe(404);
});

test('200 actualiza (save)', async () => {
    const save = jest.fn().mockResolvedValue();
    definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_nit: 'propietarios/sub-1/nit-1.pdf', foto_cedula: null }) });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_nit: 'n' }) })).statusCode).toBe(500);
});

test('devuelve el 401/403 de la autorización', async () => {
    mockDenegado = { statusCode: 401, body: '{}' };
    definePropietario.mockReturnValue({ findOne: jest.fn() });
    const res = await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_nit: 'propietarios/sub-1/nit-1.pdf' }) });
    expect(res.statusCode).toBe(401);
});

test('403 si la ruta del documento está en la carpeta de otro usuario', async () => {
    const save = jest.fn();
    definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_cedula: 'propietarios/otro/cedula-1.pdf' }) });
    expect(res.statusCode).toBe(403);
    expect(save).not.toHaveBeenCalled();
});
