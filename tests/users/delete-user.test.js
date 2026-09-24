jest.mock('../../lambdas/users/delete-user/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/delete-user/User', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/delete-user/db');
const defineUser = require('../../lambdas/users/delete-user/User');
const { handler } = require('../../lambdas/users/delete-user/handler');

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

test('200 elimina lógicamente', async () => {
    const save = jest.fn().mockResolvedValue();
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'u1' } });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    defineUser.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'u1' } })).statusCode).toBe(500);
});
