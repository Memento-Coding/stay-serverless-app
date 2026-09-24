jest.mock('../../lambdas/clientes/create-cliente/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/clientes/create-cliente/Cliente', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/clientes/create-cliente/db');
const defineCliente = require('../../lambdas/clientes/create-cliente/Cliente');
const { handler } = require('../../lambdas/clientes/create-cliente/handler');

const errName = (name) => Object.assign(new Error('x'), { name });

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCliente.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ body: '{bad' })).statusCode).toBe(400);
});

test('400 si falta id_usuario', async () => {
    expect((await handler({ body: JSON.stringify({}) })).statusCode).toBe(400);
});

test('400 si suscrito no es booleano', async () => {
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', suscrito: 'yes' }) })).statusCode).toBe(400);
});

test('201 crea el cliente', async () => {
    defineCliente.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', suscrito: true }) })).statusCode).toBe(201);
});

test('409 en conflicto de unicidad', async () => {
    defineCliente.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeUniqueConstraintError')) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(409);
});

test('400 en FK inexistente', async () => {
    defineCliente.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeForeignKeyConstraintError')) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(400);
});

test('500 en otro error', async () => {
    defineCliente.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(500);
});
