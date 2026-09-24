jest.mock('../../lambdas/events/read-eventos/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/events/read-eventos/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/events/read-eventos/db');
const defineEvento = require('../../lambdas/events/read-eventos/Evento');
const { handler } = require('../../lambdas/events/read-eventos/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEvento.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista eventos', async () => {
    defineEvento.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_evento: 'e1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toHaveLength(1);
});

test('500 en error', async () => {
    defineEvento.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
