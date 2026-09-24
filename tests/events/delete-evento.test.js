jest.mock('../../lambdas/events/delete-evento/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/events/delete-evento/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/events/delete-evento/db');
const defineEvento = require('../../lambdas/events/delete-evento/Evento');
const { handler } = require('../../lambdas/events/delete-evento/handler');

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

test('200 elimina lógicamente', async () => {
    const save = jest.fn().mockResolvedValue();
    defineEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'e1' } });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'e1' } })).statusCode).toBe(500);
});
