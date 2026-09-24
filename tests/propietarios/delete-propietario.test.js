jest.mock('../../lambdas/propietarios/delete-propietario/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propietarios/delete-propietario/Propietario', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propietarios/delete-propietario/db');
const definePropietario = require('../../lambdas/propietarios/delete-propietario/Propietario');
const { handler } = require('../../lambdas/propietarios/delete-propietario/handler');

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

test('200 elimina lógicamente', async () => {
    const save = jest.fn().mockResolvedValue();
    definePropietario.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    definePropietario.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});
