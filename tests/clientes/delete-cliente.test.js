jest.mock('../../lambdas/clientes/delete-cliente/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/clientes/delete-cliente/Cliente', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/clientes/delete-cliente/db');
const defineCliente = require('../../lambdas/clientes/delete-cliente/Cliente');
const { handler } = require('../../lambdas/clientes/delete-cliente/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCliente.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineCliente.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'u1' } })).statusCode).toBe(404);
});

test('200 elimina lógicamente (save)', async () => {
    const save = jest.fn().mockResolvedValue();
    defineCliente.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    defineCliente.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});
