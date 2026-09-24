jest.mock('../../lambdas/users/delete-role/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/delete-role/Role', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/delete-role/db');
const defineRole = require('../../lambdas/users/delete-role/Role');
const { handler } = require('../../lambdas/users/delete-role/handler');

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

test('200 elimina lógicamente', async () => {
    const save = jest.fn().mockResolvedValue();
    defineRole.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'r1' } });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error', async () => {
    defineRole.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ queryStringParameters: { id: 'r1' } })).statusCode).toBe(500);
});
