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
const { handler } = require('../../lambdas/propietarios/get-propietario-by-id/handler');

beforeEach(() => {
    mockDenegado = null;
    getSequelizeInstance.mockReset();
    definePropietario.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'u1' } })).statusCode).toBe(404);
});

test('200 devuelve el propietario', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    expect((await handler({ pathParameters: { id: 'u1' } })).statusCode).toBe(200);
});

test('500 en error', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});

test('devuelve el 401/403 de la autorización sin consultar el propietario', async () => {
    mockDenegado = { statusCode: 403, body: '{}' };
    const findOne = jest.fn();
    definePropietario.mockReturnValue({ findOne });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(403);
    expect(findOne).not.toHaveBeenCalled();
});
