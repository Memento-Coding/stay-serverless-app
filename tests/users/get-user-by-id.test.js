jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/User', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineUser = require('../../lambdas/_shared/models/User');
const { handler } = require('../../lambdas/users/get-user-by-id/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineUser.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'u1' } })).statusCode).toBe(404);
});

test('200 devuelve el usuario', async () => {
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1', foto_perfil: null, toJSON: () => ({ id_usuario: 'u1', foto_perfil: null }) }) });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ id_usuario: 'u1', foto_perfil: null });
});

test('500 en error', async () => {
    defineUser.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});
