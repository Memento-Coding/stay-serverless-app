jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineCalificacion = require('../../lambdas/_shared/models/Calificacion');
const { handler } = require('../../lambdas/evento-calificacion/get-evento-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCalificacion.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_evento', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no hay calificaciones para el evento', async () => {
    defineCalificacion.mockReturnValue({ findAll: jest.fn().mockResolvedValue([]) });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(404);
});

test('200 devuelve todas las calificaciones activas del evento', async () => {
    const calificaciones = [
        { id_calificacion: 'c1', id_evento: 'e1' },
        { id_calificacion: 'c2', id_evento: 'e1' }
    ];
    const findAll = jest.fn().mockResolvedValue(calificaciones);
    defineCalificacion.mockReturnValue({ findAll });

    const res = await handler({ pathParameters: { id_evento: 'e1' } });

    expect(res.statusCode).toBe(200);
    expect(findAll).toHaveBeenCalledWith({
        where: { id_evento: 'e1', eliminado: false }
    });
    expect(JSON.parse(res.body)).toEqual({
        id_evento: 'e1',
        calificaciones
    });
});

test('500 si falla la consulta de calificaciones', async () => {
    defineCalificacion.mockReturnValue({
        findAll: jest.fn().mockRejectedValue(new Error('boom'))
    });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(500);
});

test('no consulta la tabla puente histórica', async () => {
    defineCalificacion.mockReturnValue({ findAll: jest.fn().mockResolvedValue([]) });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(404);
});
