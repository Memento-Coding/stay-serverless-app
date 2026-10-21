jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Preferencias', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePreferencias = require('../../lambdas/_shared/models/Preferencias');
const { handler } = require('../../lambdas/preferencias/delete-preferencia/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePreferencias.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta el id', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no encuentra la preferencia', async () => {
    definePreferencias.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'p1' } })).statusCode).toBe(404);
});

test('200 elimina la preferencia', async () => {
    definePreferencias.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ destroy: jest.fn().mockResolvedValue() })
    });
    expect((await handler({ pathParameters: { id: 'p1' } })).statusCode).toBe(200);
});

test('200 acepta id_preferencia como fallback', async () => {
    definePreferencias.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ destroy: jest.fn().mockResolvedValue() })
    });
    expect((await handler({ pathParameters: { id_preferencia: 'p1' } })).statusCode).toBe(200);
});

test('500 en error inesperado', async () => {
    definePreferencias.mockReturnValue({ findByPk: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'p1' } })).statusCode).toBe(500);
});
