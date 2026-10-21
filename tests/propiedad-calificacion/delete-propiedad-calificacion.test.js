jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/PropiedadCalificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePropiedadCalificacion = require('../../lambdas/_shared/models/PropiedadCalificacion');
const { handler } = require('../../lambdas/propiedad-calificacion/delete-propiedad-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedadCalificacion.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id_propiedad o id_calificacion', async () => {
    expect((await handler({ pathParameters: { id_propiedad: 'p1' } })).statusCode).toBe(400);
});

test('404 si no existe la relación', async () => {
    definePropiedadCalificacion.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_propiedad: 'p1', id_calificacion: 'c1' } })).statusCode).toBe(404);
});

test('200 elimina la relación', async () => {
    definePropiedadCalificacion.mockReturnValue({
        findOne: jest.fn().mockResolvedValue({ destroy: jest.fn().mockResolvedValue() })
    });
    expect((await handler({ pathParameters: { id_propiedad: 'p1', id_calificacion: 'c1' } })).statusCode).toBe(200);
});

test('500 en error inesperado', async () => {
    definePropiedadCalificacion.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_propiedad: 'p1', id_calificacion: 'c1' } })).statusCode).toBe(500);
});
