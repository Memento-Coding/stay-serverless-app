jest.mock('../../lambdas/users/read-roles/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/read-roles/Role', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/read-roles/db');
const defineRole = require('../../lambdas/users/read-roles/Role');
const { handler } = require('../../lambdas/users/read-roles/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineRole.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista roles', async () => {
    defineRole.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_rol: 'r1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toHaveLength(1);
});

test('500 en error', async () => {
    defineRole.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});
