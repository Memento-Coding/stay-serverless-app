jest.mock('../../lambdas/users/get-users/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/get-users/User', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/get-users/db');
const defineUser = require('../../lambdas/users/get-users/User');
const { handler } = require('../../lambdas/users/get-users/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineUser.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista usuarios', async () => {
    defineUser.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_usuario: 'u1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toHaveLength(1);
});

test('500 en error', async () => {
    defineUser.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
