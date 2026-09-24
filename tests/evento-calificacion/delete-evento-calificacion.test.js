jest.mock('../../lambdas/evento-calificacion/delete-evento-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/evento-calificacion/delete-evento-calificacion/EventoCalificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/evento-calificacion/delete-evento-calificacion/db');
const defineEC = require('../../lambdas/evento-calificacion/delete-evento-calificacion/EventoCalificacion');
const { handler } = require('../../lambdas/evento-calificacion/delete-evento-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEC.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_evento', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no existe la relación', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(404);
});

test('200 elimina (destroy)', async () => {
    const destroy = jest.fn().mockResolvedValue();
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ destroy }) });
    const res = await handler({ pathParameters: { id_evento: 'e1' } });
    expect(res.statusCode).toBe(200);
    expect(destroy).toHaveBeenCalled();
});

test('500 en error', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(500);
});
