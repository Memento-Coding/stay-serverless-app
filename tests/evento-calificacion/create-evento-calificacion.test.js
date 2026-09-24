jest.mock('../../lambdas/evento-calificacion/create-evento-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/evento-calificacion/create-evento-calificacion/EventoCalificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/evento-calificacion/create-evento-calificacion/db');
const defineEC = require('../../lambdas/evento-calificacion/create-evento-calificacion/EventoCalificacion');
const { handler } = require('../../lambdas/evento-calificacion/create-evento-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEC.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si faltan campos', async () => {
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1' }) })).statusCode).toBe(400);
});

test('409 si el evento ya tiene calificación', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValueOnce({ id: 1 }) });
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1', id_calificacion: 'c1' }) })).statusCode).toBe(409);
});

test('409 si la calificación ya está asociada', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 }) });
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1', id_calificacion: 'c1' }) })).statusCode).toBe(409);
});

test('201 crea la relación', async () => {
    defineEC.mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id_evento: 'e1', id_calificacion: 'c1' })
    });
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1', id_calificacion: 'c1' }) })).statusCode).toBe(201);
});

test('acepta el propio event como body', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) });
    expect((await handler({ id_evento: 'e1', id_calificacion: 'c1' })).statusCode).toBe(201);
});

test('500 en error', async () => {
    defineEC.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1', id_calificacion: 'c1' }) })).statusCode).toBe(500);
});
