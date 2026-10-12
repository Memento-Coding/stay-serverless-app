const HANDLER = '../../lambdas/auth/register/handler';

const mockSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
    CognitoIdentityProviderClient: jest.fn(() => ({ send: mockSend })),
    AdminCreateUserCommand: jest.fn((p) => ({ __type: 'AdminCreateUser', ...p })),
    AdminSetUserPasswordCommand: jest.fn((p) => ({ __type: 'AdminSetUserPassword', ...p })),
    AdminDeleteUserCommand: jest.fn((p) => ({ __type: 'AdminDeleteUser', ...p }))
}));
jest.mock('../../lambdas/auth/register/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/auth/register/models', () => ({
    defineUsuario: jest.fn(),
    defineCliente: jest.fn(),
    definePropietario: jest.fn()
}));

const { getSequelizeInstance } = require('../../lambdas/auth/register/db');
const models = require('../../lambdas/auth/register/models');

function load() {
    let handler;
    jest.isolateModules(() => { handler = require(HANDLER).handler; });
    return handler;
}

function validBody(over = {}) {
    return JSON.stringify({
        nombre: 'Ana', correo_electronico: 'ana@b.com', contrasena: 'Abcdef12', rol: 'Usuario', ...over
    });
}

function fakeTx() {
    return { commit: jest.fn().mockResolvedValue(), rollback: jest.fn().mockResolvedValue() };
}

// Prepara mocks de modelos para un registro exitoso y devuelve los spies de create.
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
    ['edad inválida', { edad: -3 }],
    ['rol inválido', { rol: 'Admin' }]
])('400 por validación: %s', async (_n, over) => {
    expect((await load()({ body: validBody(over) })).statusCode).toBe(400);
});

test('400 por rol inválido antes de llamar a Cognito', async () => {
    const res = await load()({ body: validBody({ rol: 'Admin' }) });
    expect(res.statusCode).toBe(400);
    expect(mockSend).not.toHaveBeenCalled();
});

test('400 si suscrito no es booleano (Usuario), sin llamar a Cognito', async () => {
    const res = await load()({ body: validBody({ rol: 'Usuario', suscrito: 'yes' }) });
    expect(res.statusCode).toBe(400);
    expect(mockSend).not.toHaveBeenCalled();
});

test('400 si foto_nit supera 500 caracteres (Propietario), sin llamar a Cognito', async () => {
    const res = await load()({ body: validBody({ rol: 'owner', foto_nit: 'x'.repeat(501) }) });
    expect(res.statusCode).toBe(400);
    expect(mockSend).not.toHaveBeenCalled();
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

test('201 registro exitoso como Usuario (crea Cliente)', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    const { clienteCreate } = mockModelsOk();
    const res = await load()({ body: validBody() });
    expect(res.statusCode).toBe(201);
    expect(clienteCreate).toHaveBeenCalled();
    expect(clienteCreate.mock.calls[0][0].id_usuario).toBe('u1');
    expect(JSON.parse(res.body).rol).toBe('Usuario');
    expect(tx.commit).toHaveBeenCalled();
});

test('201 registro exitoso como Propietario (crea Propietario)', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    const { propCreate } = mockModelsOk();
    const res = await load()({ body: validBody({ rol: 'Propietario', foto_nit: 'nit.png', foto_cedula: 'ced.png' }) });
    expect(res.statusCode).toBe(201);
    expect(propCreate).toHaveBeenCalled();
    const arg = propCreate.mock.calls[0][0];
    expect(arg.id_usuario).toBe('u1');
    expect(arg.foto_nit).toBe('nit.png');
    expect(arg.foto_cedula).toBe('ced.png');
    expect(JSON.parse(res.body).rol).toBe('Propietario');
});

test('201 con alias role:"user" => crea Cliente y rol canónico Usuario', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    const { clienteCreate } = mockModelsOk();
    const res = await load()({ body: validBody({ rol: undefined, role: 'user', suscrito: true }) });
    expect(res.statusCode).toBe(201);
    expect(clienteCreate).toHaveBeenCalled();
    expect(clienteCreate.mock.calls[0][0].suscrito).toBe(true);
    expect(JSON.parse(res.body).rol).toBe('Usuario');
});

test('201 con alias role:"owner" => crea Propietario y rol canónico Propietario', async () => {
    mockSend.mockResolvedValue({ User: { Attributes: [{ Name: 'sub', Value: 's1' }] } });
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    const { propCreate } = mockModelsOk();
    const res = await load()({ body: validBody({ rol: undefined, role: 'owner' }) });
    expect(res.statusCode).toBe(201);
    expect(propCreate).toHaveBeenCalled();
    expect(JSON.parse(res.body).rol).toBe('Propietario');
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
