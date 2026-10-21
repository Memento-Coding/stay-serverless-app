jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Preferencias', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePreferencias = require('../../lambdas/_shared/models/Preferencias');
const { handler } = require('../../lambdas/preferencias/update-preferencia/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePreferencias.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta el id', async () => {
    expect((await handler({ pathParameters: {}, body: JSON.stringify({ nombre: 'x' }) })).statusCode).toBe(400);
});

test('400 si body string no es JSON válido', async () => {
    expect((await handler({ pathParameters: { id: 'p1' }, body: '{bad' })).statusCode).toBe(400);
});

test('400 si falta el campo nombre', async () => {
    expect((await handler({ pathParameters: { id: 'p1' }, body: JSON.stringify({}) })).statusCode).toBe(400);
});

test('400 si nombre no es texto válido', async () => {
    expect((await handler({ pathParameters: { id: 'p1' }, body: JSON.stringify({ nombre: 123 }) })).statusCode).toBe(400);
});

test('400 si nombre supera 100 caracteres', async () => {
    const nombre = 'a'.repeat(101);
    expect((await handler({ pathParameters: { id: 'p1' }, body: JSON.stringify({ nombre }) })).statusCode).toBe(400);
});

test('404 si no encuentra la preferencia', async () => {
    definePreferencias.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'p1' }, body: JSON.stringify({ nombre: 'x' }) })).statusCode).toBe(404);
});

test('200 actualiza la preferencia (nombre null permitido)', async () => {
    definePreferencias.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ id_preferencia: 'p1', update: jest.fn().mockResolvedValue() })
    });
    expect((await handler({ pathParameters: { id: 'p1' }, body: JSON.stringify({ nombre: null }) })).statusCode).toBe(200);
});

test('500 en error inesperado', async () => {
    definePreferencias.mockReturnValue({ findByPk: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'p1' }, body: JSON.stringify({ nombre: 'x' }) })).statusCode).toBe(500);
});
