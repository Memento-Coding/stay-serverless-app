jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/ClientePropiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineClientePropiedad = require('../../lambdas/_shared/models/ClientePropiedad');
const { handler } = require('../../lambdas/cliente-propiedad/create-cliente-propiedad/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineClientePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_usuario o id_propiedad', async () => {
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1' }) })).statusCode).toBe(400);
});

test('409 si la relación ya existe', async () => {
    defineClientePropiedad.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1', id_propiedad: 'p1' }),
        create: jest.fn()
    });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', id_propiedad: 'p1' }) })).statusCode).toBe(409);
});

test('201 crea la relación (body string)', async () => {
    defineClientePropiedad.mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id_usuario: 'u1', id_propiedad: 'p1' })
    });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', id_propiedad: 'p1' }) })).statusCode).toBe(201);
});

test('201 acepta body como objeto', async () => {
    defineClientePropiedad.mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id_usuario: 'u1', id_propiedad: 'p1' })
    });
    expect((await handler({ body: { id_usuario: 'u1', id_propiedad: 'p1' } })).statusCode).toBe(201);
});

test('201 usa el propio event como fallback cuando no hay body', async () => {
    defineClientePropiedad.mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id_usuario: 'u1', id_propiedad: 'p1' })
    });
    expect((await handler({ id_usuario: 'u1', id_propiedad: 'p1' })).statusCode).toBe(201);
});

test('500 en error inesperado', async () => {
    defineClientePropiedad.mockReturnValue({
        findOne: jest.fn().mockRejectedValue(new Error('boom'))
    });
    expect((await handler({ body: JSON.stringify({ id_usuario: 'u1', id_propiedad: 'p1' }) })).statusCode).toBe(500);
});
