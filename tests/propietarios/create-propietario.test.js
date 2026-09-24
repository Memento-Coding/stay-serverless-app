jest.mock('../../lambdas/propietarios/create-propietario/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propietarios/create-propietario/Propietario', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propietarios/create-propietario/db');
const definePropietario = require('../../lambdas/propietarios/create-propietario/Propietario');
const { handler } = require('../../lambdas/propietarios/create-propietario/handler');

const errName = (name) => Object.assign(new Error('x'), { name });

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropietario.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ body: '{bad' })).statusCode).toBe(400);
});

test('400 si falta id_usuario', async () => {
    expect((await handler({ body: JSON.stringify({}) })).statusCode).toBe(400);
});

test('400 si foto_nit no es cadena válida', async () => {
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', foto_nit: '' }) })).statusCode).toBe(400);
});

test('400 si foto_cedula supera 500 chars', async () => {
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', foto_cedula: 'x'.repeat(501) }) })).statusCode).toBe(400);
});

test('201 crea el propietario', async () => {
    definePropietario.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', foto_nit: 'n', foto_cedula: null }) })).statusCode).toBe(201);
});

test('409 en conflicto de unicidad', async () => {
    definePropietario.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeUniqueConstraintError')) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(409);
});

test('400 en FK inexistente', async () => {
    definePropietario.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeForeignKeyConstraintError')) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(400);
});

test('500 en otro error', async () => {
    definePropietario.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(500);
});
