jest.mock('../../lambdas/propiedad/get-propiedades/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/get-propiedades/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad/get-propiedades/db');
const definePropiedad = require('../../lambdas/propiedad/get-propiedades/Propiedad');
const { handler } = require('../../lambdas/propiedad/get-propiedades/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista propiedades', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_propiedad: 'pr1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).total).toBe(1);
});

test('500 en error', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
