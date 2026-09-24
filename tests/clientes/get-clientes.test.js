jest.mock('../../lambdas/clientes/get-clientes/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/clientes/get-clientes/Cliente', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/clientes/get-clientes/db');
const defineCliente = require('../../lambdas/clientes/get-clientes/Cliente');
const { handler } = require('../../lambdas/clientes/get-clientes/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCliente.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista clientes', async () => {
    defineCliente.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_usuario: 'u1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toHaveLength(1);
});

test('500 en error', async () => {
    defineCliente.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
