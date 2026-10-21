jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/PropiedadEvento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePropiedadEvento = require('../../lambdas/_shared/models/PropiedadEvento');
const { handler } = require('../../lambdas/propiedad-evento/delete-propiedad-evento/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedadEvento.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_propiedad o id_evento', async () => {
    expect((await handler({ pathParameters: { id_propiedad: 'p1' } })).statusCode).toBe(400);
});

test('404 si no existe la relación', async () => {
    definePropiedadEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_propiedad: 'p1', id_evento: 'e1' } })).statusCode).toBe(404);
});

test('200 elimina la relación', async () => {
    definePropiedadEvento.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ destroy: jest.fn().mockResolvedValue() })
    });
    expect((await handler({ pathParameters: { id_propiedad: 'p1', id_evento: 'e1' } })).statusCode).toBe(200);
});

test('500 en error inesperado', async () => {
    definePropiedadEvento.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_propiedad: 'p1', id_evento: 'e1' } })).statusCode).toBe(500);
});
