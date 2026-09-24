jest.mock('../../lambdas/propiedad/delete-propiedad/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/delete-propiedad/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad/delete-propiedad/db');
const definePropiedad = require('../../lambdas/propiedad/delete-propiedad/Propiedad');
const { handler } = require('../../lambdas/propiedad/delete-propiedad/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_propiedad', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' } })).statusCode).toBe(404);
});

test('200 elimina lógicamente (update)', async () => {
    const update = jest.fn().mockResolvedValue();
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ update }) });
    const res = await handler({ pathParameters: { id_propiedad: 'pr1' } });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalledWith({ eliminado: true });
});

test('500 en error', async () => {
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' } })).statusCode).toBe(500);
});
