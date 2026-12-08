jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineEvento = require('../../lambdas/_shared/models/Evento');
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

test('excluye los eventos eliminados', async () => {
    const findAll = jest.fn().mockResolvedValue([]);
    defineEvento.mockReturnValue({ findAll });
    await handler({});
    expect(findAll).toHaveBeenCalledWith({ where: { eliminado: false } });
});

test('500 en error', async () => {
    defineEvento.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
