jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/ClientePropiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineClientePropiedad = require('../../lambdas/_shared/models/ClientePropiedad');
const { handler } = require('../../lambdas/cliente-propiedad/delete-cliente-propiedad/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineClientePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_usuario o id_propiedad', async () => {
    expect((await handler({ pathParameters: { id_usuario: 'u1' } })).statusCode).toBe(400);
});

test('404 si no existe la relación', async () => {
    defineClientePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_usuario: 'u1', id_propiedad: 'p1' } })).statusCode).toBe(404);
});

test('200 elimina la relación', async () => {
    defineClientePropiedad.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ destroy: jest.fn().mockResolvedValue() })
    });
    expect((await handler({ pathParameters: { id_usuario: 'u1', id_propiedad: 'p1' } })).statusCode).toBe(200);
});

test('500 en error inesperado', async () => {
    defineClientePropiedad.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_usuario: 'u1', id_propiedad: 'p1' } })).statusCode).toBe(500);
});
