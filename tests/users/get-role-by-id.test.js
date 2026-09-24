jest.mock('../../lambdas/users/get-role-by-id/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/get-role-by-id/Role', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/get-role-by-id/db');
const defineRole = require('../../lambdas/users/get-role-by-id/Role');
const { handler } = require('../../lambdas/users/get-role-by-id/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineRole.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineRole.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'r1' } })).statusCode).toBe(404);
});

test('200 devuelve el rol', async () => {
    defineRole.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id_rol: 'r1' }) });
    expect((await handler({ pathParameters: { id: 'r1' } })).statusCode).toBe(200);
});

test('500 en error', async () => {
    defineRole.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'r1' } })).statusCode).toBe(500);
});
