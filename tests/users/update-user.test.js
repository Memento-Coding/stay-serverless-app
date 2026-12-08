jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/User', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineUser = require('../../lambdas/_shared/models/User');
const { handler } = require('../../lambdas/users/update-user/handler');

const errName = (name) => Object.assign(new Error('x'), { name });

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineUser.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({ body: '{}' })).statusCode).toBe(400);
});

test('400 si body no es JSON válido', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: '{bad' })).statusCode).toBe(400);
});

test('400 si no hay campos para actualizar', async () => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: '{}' })).statusCode).toBe(400);
});

test.each([
    ['nombre vacío', { nombre: '' }],
    ['nombre largo', { nombre: 'x'.repeat(101) }],
    ['correo vacío', { correo_electronico: '' }],
    ['correo largo', { correo_electronico: 'x'.repeat(151) }],
    ['contrasena vacía', { contrasena: '' }],
    ['edad inválida', { edad: -1 }],
    ['id_rol vacío', { id_rol: '' }]
])('400 por validación: %s', async (_n, b) => {
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify(b) })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ nombre: 'Ana' }) })).statusCode).toBe(404);
});

test('200 actualiza todos los campos', async () => {
    const save = jest.fn().mockResolvedValue();
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save, toJSON() { return { id_usuario: 'u1' }; } }) });
    const res = await handler({
        pathParameters: { id: 'u1' },
        body: JSON.stringify({ nombre: 'Ana', correo_electronico: 'a@b.com', contrasena: 'secret', edad: 20, id_rol: 'r1' })
    });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('409 en correo duplicado', async () => {
    const save = jest.fn().mockRejectedValue(errName('SequelizeUniqueConstraintError'));
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save, toJSON() { return { id_usuario: 'u1' }; } }) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ nombre: 'Ana' }) })).statusCode).toBe(409);
});

test('400 en FK id_rol inexistente', async () => {
    const save = jest.fn().mockRejectedValue(errName('SequelizeForeignKeyConstraintError'));
    defineUser.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save, toJSON() { return { id_usuario: 'u1' }; } }) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ id_rol: 'r9' }) })).statusCode).toBe(400);
});

test('500 en otro error', async () => {
    defineUser.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id: 'u1' }, body: JSON.stringify({ nombre: 'Ana' }) })).statusCode).toBe(500);
});
