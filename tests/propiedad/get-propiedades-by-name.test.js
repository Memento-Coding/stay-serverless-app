jest.mock('../../lambdas/propiedad/get-propiedades-by-name/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/get-propiedades-by-name/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad/get-propiedades-by-name/db');
const definePropiedad = require('../../lambdas/propiedad/get-propiedades-by-name/Propiedad');
const { handler } = require('../../lambdas/propiedad/get-propiedades-by-name/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta nombre', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no hay resultados', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockResolvedValue([]) });
    expect((await handler({ pathParameters: { nombre: 'x' } })).statusCode).toBe(404);
});

test('200 devuelve propiedades', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_propiedad: 'pr1' }]) });
    expect((await handler({ queryStringParameters: { nombre: 'Casa' } })).statusCode).toBe(200);
});

test('500 en error', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { nombre: 'x' } })).statusCode).toBe(500);
});
