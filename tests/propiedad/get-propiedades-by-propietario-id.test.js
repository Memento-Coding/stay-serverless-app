jest.mock('../../lambdas/propiedad/get-propiedades-by-propietario-id/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/get-propiedades-by-propietario-id/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad/get-propiedades-by-propietario-id/db');
const definePropiedad = require('../../lambdas/propiedad/get-propiedades-by-propietario-id/Propiedad');
const { handler } = require('../../lambdas/propiedad/get-propiedades-by-propietario-id/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_propietario', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('200 devuelve propiedades del propietario', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_propiedad: 'pr1' }]) });
    const res = await handler({ pathParameters: { id_propietario: 'p1' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).total).toBe(1);
});

test('500 en error', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id_propietario: 'p1' } })).statusCode).toBe(500);
});
