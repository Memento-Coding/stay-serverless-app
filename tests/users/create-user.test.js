jest.mock('../../lambdas/users/create-user/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/users/create-user/User', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/users/create-user/db');
const defineUser = require('../../lambdas/users/create-user/User');
const { handler } = require('../../lambdas/users/create-user/handler');

const errName = (name) => Object.assign(new Error('x'), { name });
const okBody = { nombre: 'Ana', correo_electronico: 'ana@b.com', contrasena: 'secret', id_rol: 'r1' };

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineUser.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ body: '{bad' })).statusCode).toBe(400);
});

test.each([
    ['nombre vacío', { ...okBody, nombre: '' }],
    ['nombre largo', { ...okBody, nombre: 'x'.repeat(101) }],
    ['correo vacío', { ...okBody, correo_electronico: '' }],
    ['correo largo', { ...okBody, correo_electronico: 'x'.repeat(151) }],
    ['contrasena vacía', { ...okBody, contrasena: '' }],
    ['id_rol ausente', { ...okBody, id_rol: undefined }],
    ['edad inválida', { ...okBody, edad: -1 }]
])('400 por validación: %s', async (_n, b) => {
    expect((await handler({ body: JSON.stringify(b) })).statusCode).toBe(400);
});

test('201 crea el usuario', async () => {
    defineUser.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    expect((await handler({ body: JSON.stringify({ ...okBody, edad: 30 }) })).statusCode).toBe(201);
});

test('409 en correo duplicado', async () => {
    defineUser.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeUniqueConstraintError')) });
    expect((await handler({ body: JSON.stringify(okBody) })).statusCode).toBe(409);
});

test('400 en FK id_rol inexistente', async () => {
    defineUser.mockReturnValue({ create: jest.fn().mockRejectedValue(errName('SequelizeForeignKeyConstraintError')) });
    expect((await handler({ body: JSON.stringify(okBody) })).statusCode).toBe(400);
});

test('500 en otro error', async () => {
    defineUser.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify(okBody) })).statusCode).toBe(500);
});
