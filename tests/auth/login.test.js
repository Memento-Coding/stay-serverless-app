const HANDLER = '../../lambdas/auth/login/handler';
const DB = '../../lambdas/_shared/db';
const MODELS = '../../lambdas/_shared/models/authModels';

const mockSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
    CognitoIdentityProviderClient: jest.fn(() => ({ send: mockSend })),
    AdminInitiateAuthCommand: jest.fn((p) => ({ __type: 'AdminInitiateAuth', ...p }))
}));
jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/authModels', () => ({
    defineUsuario: jest.fn(),
    defineCliente: jest.fn(),
    definePropietario: jest.fn()
}));

const { getSequelizeInstance } = require(DB);
const { defineUsuario, defineCliente, definePropietario } = require(MODELS);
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
    defineUsuario.mockReset();
    defineCliente.mockReset();
    definePropietario.mockReset();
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

test('200 rol Usuario cuando existe fila en cliente', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockResolvedValue({});
    defineUsuario.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'a@b.com' })
    });
    definePropietario.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    defineCliente.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'A@b.com ', contrasena: 'x' }) });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b.tokens.idToken).toBe('id');
    expect(b.usuario.rol).toBe('Usuario');
});

test('200 rol Propietario cuando existe fila en propietario', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockResolvedValue({});
    defineUsuario.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'a@b.com' })
    });
    definePropietario.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });
    defineCliente.mockReturnValue({ findByPk: jest.fn() });
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).usuario.rol).toBe('Propietario');
});

test('200 rol null cuando no hay fila hija', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockResolvedValue({});
    defineUsuario.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'a@b.com' })
    });
    definePropietario.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    defineCliente.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    const res = await load()({ body: JSON.stringify({ correo_electronico: 'a@b.com', contrasena: 'x' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).usuario.rol).toBeNull();
});

test('200 aunque no exista el perfil en RDS', async () => {
    mockSend.mockResolvedValueOnce(authOk());
    getSequelizeInstance.mockResolvedValue({});
    defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    definePropietario.mockReturnValue({ findByPk: jest.fn() });
    defineCliente.mockReturnValue({ findByPk: jest.fn() });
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
