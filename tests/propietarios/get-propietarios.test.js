jest.mock('../../lambdas/propietarios/get-propietarios/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propietarios/get-propietarios/Propietario', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propietarios/get-propietarios/db');
const definePropietario = require('../../lambdas/propietarios/get-propietarios/Propietario');
const { handler } = require('../../lambdas/propietarios/get-propietarios/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropietario.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista propietarios', async () => {
    definePropietario.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_usuario: 'u1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toHaveLength(1);
});

test('500 en error', async () => {
    definePropietario.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
