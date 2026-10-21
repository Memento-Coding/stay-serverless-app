jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Preferencias', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePreferencias = require('../../lambdas/_shared/models/Preferencias');
const { handler } = require('../../lambdas/preferencias/get-preferencia-by-user-id/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePreferencias.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta el id_cliente', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('200 devuelve lista con total (path id)', async () => {
    definePreferencias.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_preferencia: 'p1' }, { id_preferencia: 'p2' }]) });
    const res = await handler({ pathParameters: { id: 'c1' } });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.total).toBe(2);
    expect(body.preferencias).toHaveLength(2);
});

test('200 acepta id_cliente por query string', async () => {
    definePreferencias.mockReturnValue({ findAll: jest.fn().mockResolvedValue([]) });
    const res = await handler({ pathParameters: {}, queryStringParameters: { id_cliente: 'c1' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).total).toBe(0);
});

test('500 en error inesperado', async () => {
    definePreferencias.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'c1' } })).statusCode).toBe(500);
});
