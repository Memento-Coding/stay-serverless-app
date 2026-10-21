jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Preferencias', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePreferencias = require('../../lambdas/_shared/models/Preferencias');
const { handler } = require('../../lambdas/preferencias/create-preferencia/handler');

const errName = (name) => Object.assign(new Error('x'), { name });

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePreferencias.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si body string no es JSON válido', async () => {
    expect((await handler({ body: '{bad' })).statusCode).toBe(400);
});

test('400 si falta id_cliente', async () => {
    expect((await handler({ body: JSON.stringify({ nombre: 'Playa' }) })).statusCode).toBe(400);
});

test('400 si id_cliente es cadena vacía', async () => {
    expect((await handler({ body: JSON.stringify({ id_cliente: '   ' }) })).statusCode).toBe(400);
});

test('400 si nombre no es texto válido', async () => {
    expect((await handler({ body: JSON.stringify({ id_cliente: 'c1', nombre: 123 }) })).statusCode).toBe(400);
});

test('400 si nombre supera 100 caracteres', async () => {
    const nombre = 'a'.repeat(101);
    expect((await handler({ body: JSON.stringify({ id_cliente: 'c1', nombre }) })).statusCode).toBe(400);
});

test('201 crea la preferencia', async () => {
    definePreferencias.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_preferencia: 'p1', id_cliente: 'c1' }) });
    const res = await handler({ body: JSON.stringify({ id_cliente: 'c1', nombre: 'Playa' }) });
    expect(res.statusCode).toBe(201);
    expect(JSON.parse(res.body).id_cliente).toBe('c1');
});

test('201 acepta body como objeto sin nombre', async () => {
    definePreferencias.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_preferencia: 'p1' }) });
    expect((await handler({ body: { id_cliente: 'c1' } })).statusCode).toBe(201);
});

test('400 cuando la FK no existe', async () => {
    definePreferencias.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeForeignKeyConstraintError')) });
    expect((await handler({ body: JSON.stringify({ id_cliente: 'c1' }) })).statusCode).toBe(400);
});

test('500 en otro error', async () => {
    definePreferencias.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ id_cliente: 'c1' }) })).statusCode).toBe(500);
});
