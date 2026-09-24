jest.mock('../../lambdas/events/get-eventos-by-propietario-id/db', () => ({ getSequelizeInstance: jest.fn() }));

const { getSequelizeInstance } = require('../../lambdas/events/get-eventos-by-propietario-id/db');
const { handler } = require('../../lambdas/events/get-eventos-by-propietario-id/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
});

test('400 si falta id_propietario', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('200 devuelve eventos vía SQL crudo', async () => {
    const query = jest.fn().mockResolvedValue([{ id_evento: 'e1' }]);
    getSequelizeInstance.mockResolvedValue({ query });
    const res = await handler({ pathParameters: { id_propietario: 'p1' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).total).toBe(1);
    expect(query).toHaveBeenCalled();
});

test('500 en error', async () => {
    getSequelizeInstance.mockResolvedValue({ query: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id_propietario: 'p1' } })).statusCode).toBe(500);
});
