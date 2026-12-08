jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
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

test('incluye las propiedades vinculadas de cada evento', async () => {
    const propiedades = [{ id_propiedad: 'prop1', nombre: 'Casa' }];
    const query = jest.fn().mockResolvedValue([{ id_evento: 'e1', propiedades }]);
    getSequelizeInstance.mockResolvedValue({ query });
    const res = await handler({ pathParameters: { id_propietario: 'p1' } });
    expect(JSON.parse(res.body).eventos[0].propiedades).toEqual(propiedades);
    const sql = query.mock.calls[0][0];
    expect(sql).toMatch(/json_agg/);
    expect(sql).toMatch(/GROUP BY e\.id_evento/);
});

test('500 en error', async () => {
    getSequelizeInstance.mockResolvedValue({ query: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id_propietario: 'p1' } })).statusCode).toBe(500);
});
