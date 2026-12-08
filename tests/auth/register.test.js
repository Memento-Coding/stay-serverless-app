const HANDLER = '../../lambdas/auth/register/handler';

const mockSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
    CognitoIdentityProviderClient: jest.fn(() => ({ send: mockSend })),
    AdminCreateUserCommand: jest.fn((p) => ({ __type: 'AdminCreateUser', ...p })),
    AdminSetUserPasswordCommand: jest.fn((p) => ({ __type: 'AdminSetUserPassword', ...p })),
    AdminDeleteUserCommand: jest.fn((p) => ({ __type: 'AdminDeleteUser', ...p }))
}));
jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/authModels', () => ({
    defineUsuario: jest.fn(),
    defineCliente: jest.fn(),
    definePropietario: jest.fn()
}));

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const models = require('../../lambdas/_shared/models/authModels');

function load() {
    let handler;
    jest.isolateModules(() => { handler = require(HANDLER).handler; });
    return handler;
}

function validBody(over = {}) {
    return JSON.stringify({
        nombre: 'Ana', correo_electronico: 'ana@b.com', contrasena: 'Abcdef12', ...over
    });
}

function fakeTx() {
    return { commit: jest.fn().mockResolvedValue(), rollback: jest.fn().mockResolvedValue() };
}

// Prepara mocks de modelos para un registro exitoso y devuelve los spies de create.
// El alta crea SOLO la fila usuario; Cliente/Propietario no deben llamarse.
function mockModelsOk() {
    const clienteCreate = jest.fn().mockResolvedValue({});
    const propCreate = jest.fn().mockResolvedValue({});
    models.defineUsuario.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com' }) });
    models.defineCliente.mockReturnValue({ create: clienteCreate });
    models.definePropietario.mockReturnValue({ create: propCreate });
    return { clienteCreate, propCreate };
}

beforeEach(() => {
    mockSend.mockReset();
    getSequelizeInstance.mockReset();
    Object.values(models).forEach((m) => m.mockReset());
});

test('400 si body no es JSON válido', async () => {
    expect((await load()({ body: '{bad' })).statusCode).toBe(400);
});

test.each([
    ['nombre vacío', { nombre: '' }],
    ['nombre muy largo', { nombre: 'x'.repeat(101) }],
    ['correo vacío', { correo_electronico: '' }],
    ['correo inválido', { correo_electronico: 'noemail' }],
    ['contrasena corta', { contrasena: 'Ab1' }],
    ['contrasena sin complejidad', { contrasena: 'abcdefgh' }],
    ['edad inválida', { edad: -3 }]
])('400 por validación: %s', async (_n, over) => {
    expect((await load()({ body: validBody(over) })).statusCode).toBe(400);
});

test('409 si el usuario ya existe en Cognito', async () => {
    mockSend.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'UsernameExistsException' }));
    expect((await load()({ body: validBody() })).statusCode).toBe(409);
});

test('400 si Cognito rechaza la contraseña', async () => {
    mockSend.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'InvalidPasswordException' }));
    expect((await load()({ body: validBody() })).statusCode).toBe(400);
});

test('500 si falla la conexión a la BD (con rollback en Cognito)', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    getSequelizeInstance.mockRejectedValue(new Error('db down'));
    const res = await load()({ body: validBody() });
    expect(res.statusCode).toBe(500);
    // Rollback en Cognito: AdminCreateUser + AdminSetUserPassword + AdminDeleteUser
    expect(mockSend).toHaveBeenCalledTimes(3);
});

test('201 el alta crea SOLO Usuario (sin fila hija, sin rol en la respuesta)', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    const { clienteCreate, propCreate } = mockModelsOk();
    const res = await load()({ body: validBody() });
    expect(res.statusCode).toBe(201);
    const b = JSON.parse(res.body);
    expect(b).toEqual({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com', cognito_sub: 's1', foto_perfil: null });
    expect(b).not.toHaveProperty('rol');
    expect(clienteCreate).not.toHaveBeenCalled();
    expect(propCreate).not.toHaveBeenCalled();
    expect(tx.commit).toHaveBeenCalled();
});

test('409 si hay conflicto de unicidad al crear el perfil', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    models.defineUsuario.mockReturnValue({ create: jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' })) });
    models.defineCliente.mockReturnValue({ create: jest.fn() });
    models.definePropietario.mockReturnValue({ create: jest.fn() });
    const res = await load()({ body: validBody() });
    expect(res.statusCode).toBe(409);
    expect(tx.rollback).toHaveBeenCalled();
});
