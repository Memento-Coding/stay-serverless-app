const HANDLER = '../../lambdas/auth/google/handler';
const DB = '../../lambdas/auth/google/db';
const MODELS = '../../lambdas/auth/google/models';
const VERIFY = '../../lambdas/auth/google/verify';

jest.mock('../../lambdas/auth/google/verify', () => {
    // Error tipado idéntico al que exporta verify.js (para simular token inválido).
    // Debe definirse dentro del factory por la restricción de variables de jest.mock.
    class InvalidTokenError extends Error {
        constructor(message) {
            super(message);
            this.name = 'InvalidTokenError';
        }
    }
    return { verifyIdToken: jest.fn(), InvalidTokenError };
});
jest.mock('../../lambdas/auth/google/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/auth/google/models', () => ({
    defineUsuario: jest.fn(),
    defineCliente: jest.fn(),
    definePropietario: jest.fn()
}));

const { verifyIdToken, InvalidTokenError } = require(VERIFY);
const { getSequelizeInstance } = require(DB);
const models = require(MODELS);

function load() {
    let handler;
    jest.isolateModules(() => { handler = require(HANDLER).handler; });
    return handler;
}

function fakeTx() {
    return { commit: jest.fn().mockResolvedValue(), rollback: jest.fn().mockResolvedValue() };
}

// Claims verificados por defecto.
const claimsOk = (over = {}) => ({ sub: 's1', email: 'ana@b.com', name: 'Ana', ...over });

beforeEach(() => {
    verifyIdToken.mockReset();
    getSequelizeInstance.mockReset();
    Object.values(models).forEach((m) => m.mockReset());
});

test('400 cuando el body no es JSON válido', async () => {
    const res = await load()({ body: '{bad' });
    expect(res.statusCode).toBe(400);
    expect(verifyIdToken).not.toHaveBeenCalled();
});

test('400 cuando falta idToken', async () => {
    const res = await load()({ body: JSON.stringify({ rol: 'Usuario' }) });
    expect(res.statusCode).toBe(400);
    expect(verifyIdToken).not.toHaveBeenCalled();
});

test('401 cuando el idToken es inválido/expirado', async () => {
    verifyIdToken.mockRejectedValue(new InvalidTokenError('expirado'));
    const res = await load()({ body: JSON.stringify({ idToken: 'bad.tok.en' }) });
    expect(res.statusCode).toBe(401);
});

test('ALTA como Usuario por defecto (sin rol) crea Cliente', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });

    const clienteCreate = jest.fn().mockResolvedValue({});
    const propCreate = jest.fn().mockResolvedValue({});
    const usuarioCreate = jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com' });
    // Usuario no existe => ALTA
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: usuarioCreate });
    models.defineCliente.mockReturnValue({ create: clienteCreate, findByPk: jest.fn() });
    models.definePropietario.mockReturnValue({ create: propCreate, findByPk: jest.fn() });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok' }) });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b.usuario.rol).toBe('Usuario');
    expect(b.tokens).toBeNull();
    expect(clienteCreate).toHaveBeenCalled();
    expect(clienteCreate.mock.calls[0][0]).toEqual({ id_usuario: 'u1', suscrito: false });
    expect(propCreate).not.toHaveBeenCalled();
    expect(tx.commit).toHaveBeenCalled();
    // El Usuario.create NO debe incluir id_rol.
    expect(usuarioCreate.mock.calls[0][0]).not.toHaveProperty('id_rol');
    expect(usuarioCreate.mock.calls[0][0].cognito_sub).toBe('s1');
});

test('ALTA como Propietario (alias owner) crea Propietario', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });

    const clienteCreate = jest.fn().mockResolvedValue({});
    const propCreate = jest.fn().mockResolvedValue({});
    const usuarioCreate = jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com' });
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: usuarioCreate });
    models.defineCliente.mockReturnValue({ create: clienteCreate, findByPk: jest.fn() });
    models.definePropietario.mockReturnValue({ create: propCreate, findByPk: jest.fn() });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok', role: 'owner' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).usuario.rol).toBe('Propietario');
    expect(propCreate).toHaveBeenCalled();
    expect(propCreate.mock.calls[0][0]).toEqual({ id_usuario: 'u1' });
    expect(clienteCreate).not.toHaveBeenCalled();
});

test('ALTA alias role:"user" => rol canónico Usuario', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    const clienteCreate = jest.fn().mockResolvedValue({});
    models.defineUsuario.mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com' })
    });
    models.defineCliente.mockReturnValue({ create: clienteCreate, findByPk: jest.fn() });
    models.definePropietario.mockReturnValue({ create: jest.fn(), findByPk: jest.fn() });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok', role: 'user' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).usuario.rol).toBe('Usuario');
    expect(clienteCreate).toHaveBeenCalled();
});

test('400 ALTA con rol inválido', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    // Usuario no existe => ALTA; rol inválido debe cortar antes de crear nada.
    const usuarioCreate = jest.fn();
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: usuarioCreate });
    models.defineCliente.mockReturnValue({ create: jest.fn(), findByPk: jest.fn() });
    models.definePropietario.mockReturnValue({ create: jest.fn(), findByPk: jest.fn() });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok', rol: 'Admin' }) });
    expect(res.statusCode).toBe(400);
    expect(usuarioCreate).not.toHaveBeenCalled();
});

test('LOGIN usuario existente con fila en propietario => rol Propietario, ignora body.rol y no crea nada', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn() });

    const propCreate = jest.fn();
    const clienteCreate = jest.fn();
    const existente = { id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com', cognito_sub: 's1', save: jest.fn() };
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(existente), create: jest.fn() });
    models.definePropietario.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ id_usuario: 'u1' }), create: propCreate });
    models.defineCliente.mockReturnValue({ findByPk: jest.fn(), create: clienteCreate });

    // body manda rol 'owner' distinto: debe ignorarse.
    const res = await load()({ body: JSON.stringify({ idToken: 'tok', rol: 'user' }) });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b.usuario.rol).toBe('Propietario');
    expect(b.tokens).toBeNull();
    expect(propCreate).not.toHaveBeenCalled();
    expect(clienteCreate).not.toHaveBeenCalled();
    expect(existente.save).not.toHaveBeenCalled();
});

test('LOGIN usuario existente como Usuario ignora body rol:owner (no crea propietario)', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn() });

    const propCreate = jest.fn();
    const existente = { id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com', cognito_sub: 's1', save: jest.fn() };
    models.defineUsuario.mockReturnValue({ findOne: jest.fn().mockResolvedValue(existente), create: jest.fn() });
    models.definePropietario.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null), create: propCreate });
    models.defineCliente.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ id_usuario: 'u1' }), create: jest.fn() });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok', rol: 'owner' }) });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).usuario.rol).toBe('Usuario');
    expect(propCreate).not.toHaveBeenCalled();
});

test('LOGIN usuario hallado por correo sin cognito_sub => enlaza sub sin cambiar rol', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn() });

    const save = jest.fn().mockResolvedValue();
    // Primera búsqueda por cognito_sub => null; segunda por correo => usuario sin cognito_sub.
    const findOne = jest.fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id_usuario: 'u1', nombre: 'Ana', correo_electronico: 'ana@b.com', cognito_sub: null, save });
    models.defineUsuario.mockReturnValue({ findOne, create: jest.fn() });
    models.definePropietario.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    models.defineCliente.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ id_usuario: 'u1' }) });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok', rol: 'owner' }) });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b.usuario.rol).toBe('Usuario'); // rol NO cambia pese a body owner
    expect(save).toHaveBeenCalled();
});

test('500 si la BD está caída', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    getSequelizeInstance.mockRejectedValue(new Error('db down'));
    const res = await load()({ body: JSON.stringify({ idToken: 'tok' }) });
    expect(res.statusCode).toBe(500);
});

test('500 si falla la creación en ALTA (rollback)', async () => {
    verifyIdToken.mockResolvedValue(claimsOk());
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    models.defineUsuario.mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(new Error('insert fail'))
    });
    models.defineCliente.mockReturnValue({ create: jest.fn(), findByPk: jest.fn() });
    models.definePropietario.mockReturnValue({ create: jest.fn(), findByPk: jest.fn() });

    const res = await load()({ body: JSON.stringify({ idToken: 'tok' }) });
    expect(res.statusCode).toBe(500);
    expect(tx.rollback).toHaveBeenCalled();
});
