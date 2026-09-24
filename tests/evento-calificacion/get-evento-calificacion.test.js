jest.mock('../../lambdas/evento-calificacion/get-evento-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/evento-calificacion/get-evento-calificacion/EventoCalificacion', () => jest.fn());
// ./Calificacion no existe como archivo en esta carpeta: se virtualiza el módulo.
jest.mock('../../lambdas/evento-calificacion/get-evento-calificacion/Calificacion', () => jest.fn(), { virtual: true });

const { getSequelizeInstance } = require('../../lambdas/evento-calificacion/get-evento-calificacion/db');
const defineEC = require('../../lambdas/evento-calificacion/get-evento-calificacion/EventoCalificacion');
const defineCalificacion = require('../../lambdas/evento-calificacion/get-evento-calificacion/Calificacion');
const { handler } = require('../../lambdas/evento-calificacion/get-evento-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEC.mockReset();
    defineCalificacion.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_evento', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no hay relación', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    defineCalificacion.mockReturnValue({ findOne: jest.fn() });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(404);
});

test('404 si la calificación no existe o está eliminada', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_calificacion: 'c1' }) });
    defineCalificacion.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(404);
});

test('200 devuelve la calificación asociada', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_calificacion: 'c1' }) });
    defineCalificacion.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_calificacion: 'c1' }) });
    const res = await handler({ pathParameters: { id_evento: 'e1' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).id_evento).toBe('e1');
});

test('500 en error', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    defineCalificacion.mockReturnValue({ findOne: jest.fn() });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(500);
});
