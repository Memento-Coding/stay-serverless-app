jest.mock('../../lambdas/events/read-evento/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/events/read-evento/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/events/read-evento/db');
const defineEvento = require('../../lambdas/events/read-evento/Evento');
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

test('500 en error', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'e1' } })).statusCode).toBe(500);
});
