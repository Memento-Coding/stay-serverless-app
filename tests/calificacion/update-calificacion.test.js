jest.mock('../../lambdas/calificacion/update-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/calificacion/update-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/calificacion/update-calificacion/db');
const defineCalificacion = require('../../lambdas/calificacion/update-calificacion/Calificacion');
const { handler } = require('../../lambdas/calificacion/update-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCalificacion.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_calificacion', async () => {
    const res = await handler({ pathParameters: {} });
    expect(res.statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' }, body: '{}' });
    expect(res.statusCode).toBe(404);
});

test('400 si cantidad_estrellas fuera de rango', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ update: jest.fn() }) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' }, body: JSON.stringify({ cantidad_estrellas: 9 }) });
    expect(res.statusCode).toBe(400);
});

test('200 actualiza campos', async () => {
    const update = jest.fn().mockResolvedValue();
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ update }) });
    const res = await handler({
        pathParameters: { id_calificacion: 'c1' },
        body: JSON.stringify({ comentario: 'ok', cantidad_estrellas: 4, fecha_publicacion: '2026-01-01', eliminado: false, id_cliente: 'cli2' })
    });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalled();
});

test('500 en error inesperado', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockRejectedValue(new Error('boom')) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' }, body: '{}' });
    expect(res.statusCode).toBe(500);
});
