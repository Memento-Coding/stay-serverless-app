const HANDLER = '../../lambdas/auth/rol/handler';

jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
// Token verificado: por defecto pertenece al usuario 's1'. mockTokenError simula un token inválido.
let mockTokenError = null;
jest.mock('../../lambdas/_shared/verify', () => ({
    subDesdeEvento: jest.fn(async () => {
        if (mockTokenError) throw mockTokenError;
        return 's1';
    })
}));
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

function fakeTx() {
    return { commit: jest.fn().mockResolvedValue(), rollback: jest.fn().mockResolvedValue() };
}

// Configura mocks de modelos. Opciones:
//  usuario: fila usuario encontrada (o null para 404)
//  prop/cli: filas hijas existentes (idempotencia)
//  clienteCreate/propCreate: implementaciones de create
function mockModels({ usuario = { id_usuario: 'u1', cognito_sub: 's1' }, prop = null, cli = null, clienteCreate, propCreate } = {}) {
    const usuarioFindOne = jest.fn().mockResolvedValue(usuario);
    const clienteFindByPk = jest.fn().mockResolvedValue(cli);
    const propFindByPk = jest.fn().mockResolvedValue(prop);
    const cCreate = clienteCreate || jest.fn().mockResolvedValue({});
    const pCreate = propCreate || jest.fn().mockResolvedValue({});

    models.defineUsuario.mockReturnValue({ findOne: usuarioFindOne });
    models.defineCliente.mockReturnValue({ findByPk: clienteFindByPk, create: cCreate });
    models.definePropietario.mockReturnValue({ findByPk: propFindByPk, create: pCreate });

    return { usuarioFindOne, clienteFindByPk, propFindByPk, cCreate, pCreate };
}

function mockDbOk() {
    const tx = fakeTx();
    getSequelizeInstance.mockResolvedValue({ transaction: jest.fn().mockResolvedValue(tx) });
    return tx;
}

beforeEach(() => { mockTokenError = null; });

function call(bodyObj) {
    return load()({ body: JSON.stringify(bodyObj) });
}

beforeEach(() => {
    getSequelizeInstance.mockReset();
    Object.values(models).forEach((m) => m.mockReset());
});

test('400 si body no es JSON válido', async () => {
    expect((await load()({ body: '{bad' })).statusCode).toBe(400);
});

test.each([
    ['sin rol', { cognito_sub: 's1' }],
    ['rol inválido', { cognito_sub: 's1', rol: 'admin' }],
    ['rol vacío', { cognito_sub: 's1', rol: '' }],
    ['rol no-string', { cognito_sub: 's1', rol: 123 }]
])('400 por rol: %s', async (_n, bodyObj) => {
    expect((await call(bodyObj)).statusCode).toBe(400);
});

test('400 si faltan cognito_sub y correo_electronico', async () => {
    expect((await call({ rol: 'Usuario' })).statusCode).toBe(400);
});

test('400 si cognito_sub y correo vienen vacíos/solo-espacios', async () => {
    expect((await call({ rol: 'Usuario', cognito_sub: '  ', correo_electronico: '' })).statusCode).toBe(400);
});

test('404 si el usuario no existe', async () => {
    mockDbOk();
    mockModels({ usuario: null });
    const res = await call({ rol: 'Usuario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(404);
});

test('201 Usuario crea Cliente con suscrito:false y respuesta SIN fotos', async () => {
    const tx = mockDbOk();
    const { cCreate } = mockModels();
    const res = await call({ rol: 'user', cognito_sub: 's1' });
    expect(res.statusCode).toBe(201);
    const b = JSON.parse(res.body);
    expect(b).toEqual({ id_usuario: 'u1', rol: 'Usuario' });
    expect(b).not.toHaveProperty('foto_nit');
    expect(b).not.toHaveProperty('foto_cedula');
    expect(cCreate).toHaveBeenCalledWith({ id_usuario: 'u1', suscrito: false }, { transaction: tx });
    expect(tx.commit).toHaveBeenCalled();
});

test('201 Propietario con ambas fotos: respuesta incluye ambas claves', async () => {
    const tx = mockDbOk();
    const { pCreate } = mockModels();
    const res = await call({
        rol: 'Propietario', cognito_sub: 's1',
        foto_nit: 'propietarios/s1/nit-1.pdf', foto_cedula: 'propietarios/s1/cedula-1.pdf'
    });
    expect(res.statusCode).toBe(201);
    const b = JSON.parse(res.body);
    expect(b).toEqual({
        id_usuario: 'u1', rol: 'Propietario',
        foto_nit: 'propietarios/s1/nit-1.pdf', foto_cedula: 'propietarios/s1/cedula-1.pdf'
    });
    expect(pCreate).toHaveBeenCalledWith(
        { id_usuario: 'u1', foto_nit: 'propietarios/s1/nit-1.pdf', foto_cedula: 'propietarios/s1/cedula-1.pdf' },
        { transaction: tx }
    );
});

test('201 Propietario SIN fotos: foto_nit:null y foto_cedula:null explícitos', async () => {
    const tx = mockDbOk();
    const { pCreate } = mockModels();
    const res = await call({ rol: 'owner', cognito_sub: 's1' });
    expect(res.statusCode).toBe(201);
    const b = JSON.parse(res.body);
    expect(b).toEqual({ id_usuario: 'u1', rol: 'Propietario', foto_nit: null, foto_cedula: null });
    expect(Object.prototype.hasOwnProperty.call(b, 'foto_nit')).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(b, 'foto_cedula')).toBe(true);
    expect(pCreate).toHaveBeenCalledWith({ id_usuario: 'u1' }, { transaction: tx });
});

test('Usuario con foto_nit inválido (no-string) => 201 normal, fotos ignoradas', async () => {
    const tx = mockDbOk();
    const { cCreate } = mockModels();
    const res = await call({ rol: 'Usuario', cognito_sub: 's1', foto_nit: 123 });
    expect(res.statusCode).toBe(201);
    expect(cCreate).toHaveBeenCalled();
    expect(tx.commit).toHaveBeenCalled();
});

test('Usuario con foto_nit >500 => 201 normal, fotos ignoradas', async () => {
    mockDbOk();
    mockModels();
    const res = await call({ rol: 'Usuario', cognito_sub: 's1', foto_nit: 'x'.repeat(600) });
    expect(res.statusCode).toBe(201);
});

test('Propietario con foto_nit >500 => 400 antes de la transacción', async () => {
    const txFn = jest.fn();
    getSequelizeInstance.mockResolvedValue({ transaction: txFn });
    mockModels();
    const res = await call({ rol: 'Propietario', cognito_sub: 's1', foto_nit: 'x'.repeat(600) });
    expect(res.statusCode).toBe(400);
    expect(txFn).not.toHaveBeenCalled();
});

test('Propietario con foto_nit no-string => 400 antes de la transacción', async () => {
    const txFn = jest.fn();
    getSequelizeInstance.mockResolvedValue({ transaction: txFn });
    mockModels();
    const res = await call({ rol: 'Propietario', cognito_sub: 's1', foto_nit: 123 });
    expect(res.statusCode).toBe(400);
    expect(txFn).not.toHaveBeenCalled();
});

test('idempotencia Propietario: 200 ya_asignado con fotos de la fila existente (no del body)', async () => {
    mockDbOk();
    const { pCreate, cCreate } = mockModels({
        prop: { foto_nit: 'existente/nit.pdf', foto_cedula: 'existente/cedula.pdf' }
    });
    const res = await call({
        rol: 'Propietario', cognito_sub: 's1',
        foto_nit: 'nuevo/nit.pdf', foto_cedula: 'nuevo/cedula.pdf'
    });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b).toEqual({
        id_usuario: 'u1', rol: 'Propietario', ya_asignado: true,
        foto_nit: 'existente/nit.pdf', foto_cedula: 'existente/cedula.pdf'
    });
    expect(pCreate).not.toHaveBeenCalled();
    expect(cCreate).not.toHaveBeenCalled();
});

test('idempotencia Usuario: 200 ya_asignado:true sin claves de foto, create no llamado', async () => {
    mockDbOk();
    const { cCreate } = mockModels({ cli: { suscrito: false } });
    const res = await call({ rol: 'Usuario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b).toEqual({ id_usuario: 'u1', rol: 'Usuario', ya_asignado: true });
    expect(b).not.toHaveProperty('foto_nit');
    expect(cCreate).not.toHaveBeenCalled();
});

test('idempotencia: pedir Usuario cuando ya es Propietario no cambia el rol', async () => {
    mockDbOk();
    mockModels({ prop: { foto_nit: null, foto_cedula: null } });
    const res = await call({ rol: 'Usuario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).rol).toBe('Propietario');
});

test('resolución por correo_electronico en minúsculas', async () => {
    mockDbOk();
    const { usuarioFindOne } = mockModels();
    await call({ rol: 'Usuario', correo_electronico: 'ANA@B.COM' });
    expect(usuarioFindOne).toHaveBeenCalledWith({ where: { correo_electronico: 'ana@b.com', eliminado: false } });
});

test('500 si falla la conexión a la BD', async () => {
    getSequelizeInstance.mockRejectedValue(new Error('db down'));
    const res = await call({ rol: 'Usuario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(500);
});

test('500 + rollback si falla el create', async () => {
    const tx = mockDbOk();
    mockModels({ clienteCreate: jest.fn().mockRejectedValue(new Error('boom')) });
    const res = await call({ rol: 'Usuario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(500);
    expect(tx.rollback).toHaveBeenCalled();
});

test('CONCURRENCIA: Cliente.create lanza SequelizeUniqueConstraintError => 200 ya_asignado (no 500)', async () => {
    const tx = mockDbOk();
    const clienteCreate = jest.fn().mockRejectedValue(
        Object.assign(new Error('dup'), { name: 'SequelizeUniqueConstraintError' })
    );
    const { clienteFindByPk } = mockModels({ clienteCreate });
    const res = await call({ rol: 'Usuario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b).toEqual({ id_usuario: 'u1', rol: 'Usuario', ya_asignado: true });
    expect(tx.rollback).toHaveBeenCalled();
    // Re-consulta de la fila hija: una vez en idempotencia (null) y otra tras la carrera.
    expect(clienteFindByPk).toHaveBeenCalledTimes(2);
});

test('CONCURRENCIA: Propietario.create lanza SequelizeUniqueConstraintError => 200 ya_asignado con fotos de la fila re-consultada', async () => {
    const tx = mockDbOk();
    const propCreate = jest.fn().mockRejectedValue(
        Object.assign(new Error('dup'), { name: 'SequelizeUniqueConstraintError' })
    );
    const { propFindByPk } = mockModels({ propCreate });
    // Primera consulta (idempotencia) => null; tras la carrera => fila existente.
    propFindByPk
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ foto_nit: 'race/nit.pdf', foto_cedula: 'race/cedula.pdf' });
    const res = await call({ rol: 'Propietario', cognito_sub: 's1', foto_nit: 'propietarios/s1/nit-nuevo.pdf' });
    expect(res.statusCode).toBe(200);
    const b = JSON.parse(res.body);
    expect(b).toEqual({
        id_usuario: 'u1', rol: 'Propietario', ya_asignado: true,
        foto_nit: 'race/nit.pdf', foto_cedula: 'race/cedula.pdf'
    });
    expect(tx.rollback).toHaveBeenCalled();
});

test('401 si el token falta o no es válido', async () => {
    mockTokenError = new Error('Falta el encabezado Authorization');
    const res = await call({ rol: 'Propietario', cognito_sub: 's1' });
    expect(res.statusCode).toBe(401);
});

test('403 si el usuario indicado no es el dueño del token', async () => {
    mockDbOk();
    mockModels({ usuario: { id_usuario: 'u2', cognito_sub: 'otro' } });
    const res = await call({ rol: 'Propietario', cognito_sub: 'otro' });
    expect(res.statusCode).toBe(403);
});

test('403 si la ruta del documento está en la carpeta de otro usuario', async () => {
    const txFn = jest.fn();
    getSequelizeInstance.mockResolvedValue({ transaction: txFn });
    mockModels();
    const res = await call({ rol: 'Propietario', cognito_sub: 's1', foto_cedula: 'propietarios/otro/cedula-1.pdf' });
    expect(res.statusCode).toBe(403);
    expect(txFn).not.toHaveBeenCalled();
});
