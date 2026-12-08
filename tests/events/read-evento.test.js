jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineEvento = require('../../lambdas/_shared/models/Evento');
const { handler } = require('../../lambdas/events/read-evento/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEvento.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'e1' } })).statusCode).toBe(404);
});

test('200 devuelve el evento', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_evento: 'e1' }) });
    expect((await handler({ pathParameters: { id: 'e1' } })).statusCode).toBe(200);
});

test('busca solo eventos no eliminados', async () => {
    const findOne = jest.fn().mockResolvedValue(null);
    defineEvento.mockReturnValue({ findOne });
    await handler({ pathParameters: { id: 'e1' } });
    expect(findOne).toHaveBeenCalledWith({ where: { id_evento: 'e1', eliminado: false } });
});

test('500 en error', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'e1' } })).statusCode).toBe(500);
});
