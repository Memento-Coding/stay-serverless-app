jest.mock('../../lambdas/propietarios/get-propietario-by-id/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propietarios/get-propietario-by-id/Propietario', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propietarios/get-propietario-by-id/db');
const definePropietario = require('../../lambdas/propietarios/get-propietario-by-id/Propietario');
const { handler } = require('../../lambdas/propietarios/get-propietario-by-id/handler');

beforeEach(() => {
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
