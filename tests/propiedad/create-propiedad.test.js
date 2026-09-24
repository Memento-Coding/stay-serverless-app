jest.mock('../../lambdas/propiedad/create-propiedad/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/create-propiedad/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad/create-propiedad/db');
const definePropiedad = require('../../lambdas/propiedad/create-propiedad/Propiedad');
const { handler } = require('../../lambdas/propiedad/create-propiedad/handler');

const okBody = { nombre: 'Casa', direccion: 'Calle 1', id_propietario: 'p1' };

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si faltan campos obligatorios', async () => {
    expect((await handler({ body: JSON.stringify({ nombre: 'Casa' }) })).statusCode).toBe(400);
});

test('201 crea la propiedad', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_propiedad: 'pr1' }) });
    expect((await handler({ body: JSON.stringify(okBody) })).statusCode).toBe(201);
});

test('409 en NIT duplicado', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' })) });
    expect((await handler({ body: JSON.stringify(okBody) })).statusCode).toBe(409);
});

test('500 en otro error', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler(okBody)).statusCode).toBe(500);
});
