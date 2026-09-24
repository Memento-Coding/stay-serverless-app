jest.mock('../../lambdas/propiedad/update-propiedad/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/update-propiedad/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad/update-propiedad/db');
const definePropiedad = require('../../lambdas/propiedad/update-propiedad/Propiedad');
const { handler } = require('../../lambdas/propiedad/update-propiedad/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_propiedad', async () => {
    expect((await handler({ pathParameters: {}, body: '{}' })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' }, body: '{}' })).statusCode).toBe(404);
});

test('200 actualiza campos (update)', async () => {
    const update = jest.fn().mockResolvedValue();
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ update }) });
    const res = await handler({
        pathParameters: { id_propiedad: 'pr1' },
        body: JSON.stringify({ nombre: 'X', descripcion: 'd', direccion: 'c', nit: '1', foto: 'f', id_propietario: 'p2' })
    });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalled();
});

test('409 en NIT duplicado', async () => {
    const update = jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' }));
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ update }) });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' }, body: JSON.stringify({ nit: '1' }) })).statusCode).toBe(409);
});

test('500 en error (JSON inválido cae en catch)', async () => {
    definePropiedad.mockReturnValue({ findOne: jest.fn() });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' }, body: '{bad' })).statusCode).toBe(500);
});
