jest.mock('../../lambdas/calificacion/delete-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/calificacion/delete-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/calificacion/delete-calificacion/db');
const defineCalificacion = require('../../lambdas/calificacion/delete-calificacion/Calificacion');
const { handler } = require('../../lambdas/calificacion/delete-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCalificacion.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_calificacion', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_calificacion: 'c1' } })).statusCode).toBe(404);
});

test('409 si ya estaba eliminada', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ eliminado: true, update: jest.fn() }) });
    expect((await handler({ pathParameters: { id_calificacion: 'c1' } })).statusCode).toBe(409);
});

test('200 elimina lógicamente', async () => {
    const update = jest.fn().mockResolvedValue();
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ eliminado: false, update }) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' } });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalledWith({ eliminado: true });
});

test('500 en error', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_calificacion: 'c1' } })).statusCode).toBe(500);
});
