jest.mock('../../lambdas/users/create-role/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/create-role/Role', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/create-role/db');
const defineRole = require('../../lambdas/users/create-role/Role');
const { handler } = require('../../lambdas/users/create-role/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineRole.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ body: '{bad' })).statusCode).toBe(400);
});

test('400 si falta nombre', async () => {
    expect((await handler({ body: JSON.stringify({}) })).statusCode).toBe(400);
});

test('400 si nombre supera 50 chars', async () => {
    expect((await handler({ body: JSON.stringify({ nombre: 'x'.repeat(51) }) })).statusCode).toBe(400);
});

test('201 crea el rol', async () => {
    defineRole.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_rol: 'r1' }) });
    expect((await handler({ body: JSON.stringify({ nombre: 'Admin' }) })).statusCode).toBe(201);
});

test('409 en conflicto de unicidad', async () => {
    defineRole.mockReturnValue({ create: jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' })) });
    expect((await handler({ body: JSON.stringify({ nombre: 'Admin' }) })).statusCode).toBe(409);
});

test('500 en otro error', async () => {
    defineRole.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ nombre: 'Admin' }) })).statusCode).toBe(500);
});
