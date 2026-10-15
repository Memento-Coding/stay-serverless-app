jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Cliente', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineCliente = require('../../lambdas/_shared/models/Cliente');
const { handler } = require('../../lambdas/clientes/get-cliente-by-id/handler');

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

test('200 devuelve el cliente', async () => {
    defineCliente.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(200);
});

test('500 en error', async () => {
    defineCliente.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});
