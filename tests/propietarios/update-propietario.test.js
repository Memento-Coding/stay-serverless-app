jest.mock('../../lambdas/propietarios/update-propietario/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propietarios/update-propietario/Propietario', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propietarios/update-propietario/db');
const definePropietario = require('../../lambdas/propietarios/update-propietario/Propietario');
const { handler } = require('../../lambdas/propietarios/update-propietario/handler');

beforeEach(() => {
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
    const res = await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_nit: 'n', foto_cedula: null }) });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ foto_nit: 'n' }) })).statusCode).toBe(500);
});
