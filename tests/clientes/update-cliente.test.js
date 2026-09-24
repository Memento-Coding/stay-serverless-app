jest.mock('../../lambdas/clientes/update-cliente/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/clientes/update-cliente/Cliente', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/clientes/update-cliente/db');
const defineCliente = require('../../lambdas/clientes/update-cliente/Cliente');
const { handler } = require('../../lambdas/clientes/update-cliente/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCliente.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({ body: '{}' })).statusCode).toBe(400);
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: '{bad' })).statusCode).toBe(400);
});

test('400 si no hay campos para actualizar', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: '{}' })).statusCode).toBe(400);
});

test('400 si suscrito no es booleano', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ suscrito: 'x' }) })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineCliente.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ suscrito: true }) })).statusCode).toBe(404);
});

test('200 actualiza (save)', async () => {
    const save = jest.fn().mockResolvedValue();
    defineCliente.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ suscrito: true }) });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    defineCliente.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ suscrito: true }) })).statusCode).toBe(500);
});
