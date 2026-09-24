jest.mock('../../lambdas/users/update-role/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/update-role/Role', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/update-role/db');
const defineRole = require('../../lambdas/users/update-role/Role');
const { handler } = require('../../lambdas/users/update-role/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineRole.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({ body: '{}' })).statusCode).toBe(400);
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ pathParameters: { id: 'r1' }, body: '{bad' })).statusCode).toBe(400);
});

test('400 si falta nombre', async () => {
    expect((await handler({ pathParameters: { id: 'r1' }, body: '{}' })).statusCode).toBe(400);
});

test('400 si nombre supera 50 chars', async () => {
    expect((await handler({ pathParameters: { id: 'r1' }, body: JSON.stringify({ nombre: 'x'.repeat(51) }) })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineRole.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'r1' }, body: JSON.stringify({ nombre: 'Admin' }) })).statusCode).toBe(404);
});

test('200 actualiza', async () => {
    const save = jest.fn().mockResolvedValue();
    defineRole.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({ pathParameters: { id: 'r1' }, body: JSON.stringify({ nombre: 'Admin' }) });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('409 en conflicto de unicidad', async () => {
    const save = jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' }));
    defineRole.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    expect((await handler({ pathParameters: { id: 'r1' }, body: JSON.stringify({ nombre: 'Admin' }) })).statusCode).toBe(409);
});

test('500 en otro error', async () => {
    defineRole.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'r1' }, body: JSON.stringify({ nombre: 'Admin' }) })).statusCode).toBe(500);
});
