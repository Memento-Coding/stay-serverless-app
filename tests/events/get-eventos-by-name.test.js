jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineEvento = require('../../lambdas/_shared/models/Evento');
const { handler } = require('../../lambdas/events/get-eventos-by-name/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEvento.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta nombre', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no hay resultados', async () => {
    defineEvento.mockReturnValue({ findAll: jest.fn().mockResolvedValue([]) });
    expect((await handler({ pathParameters: { nombre: 'x' } })).statusCode).toBe(404);
});

test('200 devuelve eventos', async () => {
    defineEvento.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_evento: 'e1' }]) });
    const res = await handler({ queryStringParameters: { nombre: 'Fiesta' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).total).toBe(1);
});

test('excluye los eventos eliminados', async () => {
    const findAll = jest.fn().mockResolvedValue([]);
    defineEvento.mockReturnValue({ findAll });
    await handler({ queryStringParameters: { nombre: 'Fiesta' } });
    expect(findAll.mock.calls[0][0].where.eliminado).toBe(false);
});

test('500 en error', async () => {
    defineEvento.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { nombre: 'x' } })).statusCode).toBe(500);
});
