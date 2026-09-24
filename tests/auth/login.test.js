const HANDLER = '../../lambdas/auth/login/handler';
const DB = '../../lambdas/auth/login/db';
const MODELS = '../../lambdas/auth/login/models';

const mockSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
    CognitoIdentityProviderClient: jest.fn(() => ({ send: mockSend })),
    AdminInitiateAuthCommand: jest.fn((p) => ({ __type: 'AdminInitiateAuth', ...p }))
}));
jest.mock('../../lambdas/auth/login/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/auth/login/models', () => ({
    defineRol: jest.fn(),
    defineUsuario: jest.fn()
}));

const { getSequelizeInstance } = require(DB);
const { defineRol, defineUsuario } = require(MODELS);
const { handler } = require(HANDLER);

function load() {
    return handler;
}

const authOk = () => ({
    AuthenticationResult: {
        IdToken: 'id', AccessToken: 'acc', RefreshToken: 'ref', ExpiresIn: 3600, TokenType: 'Bearer'
    }
});

beforeEach(() => {
    mockSend.mockReset();
    getSequelizeInstance.mockReset();
    defineRol.mockReset();
    defineUsuario.mockReset();
});

test('400 cuando el body no es JSON válido', async () => {
    const res = await load()({ body: '{bad' });
    expect(res.statusCode).toBe(400);
});

test('400 cuando faltan credenciales', async () => {
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com' }) });
    expect(res.statusCode).toBe(400);
});

test('401 con NotAuthorizedException', async () => {
    mockSend.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAuthorizedException' }));
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(401);
});

test('403 con UserNotConfirmedException', async () => {
    mockSend.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'UserNotConfirmedException' }));
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(403);
});

test('500 con error inesperado de Cognito', async () => {
    mockSend.mockRejectedValueOnce(Object.assign(new Error('boom'), { name: 'OtherError' }));
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(500);
});

test('200 con perfil de usuario cuando RDS responde', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockResolvedValue({});
    defineUsuario.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'a@b.com', id_rol: 'r1' })
    });
    defineRol.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ nombre: 'Usuario' }) });
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'A@b.com ', contrasena: 'x' }) });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b.tokens.idToken).toBe('id');
    expect(b.usuario.rol).toBe('Usuario');
});

test('200 aunque no exista el perfil en RDS', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockResolvedValue({});
    defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    defineRol.mockReturnValue({ findByPk: jest.fn() });
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).usuario).toBeNull();
});

test('200 aunque RDS falle (perfil complementario)', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockRejectedValue(new Error('db down'));
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(200);
});
