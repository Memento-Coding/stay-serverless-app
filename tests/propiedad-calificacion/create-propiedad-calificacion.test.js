jest.mock('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/PropiedadCalificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/db');
const definePC = require('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/PropiedadCalificacion');
const { handler } = require('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePC.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si faltan campos', async () => {
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1' }) })).statusCode).toBe(400);
});

test('409 si la propiedad ya tiene calificación', async () => {
    definePC.mockReturnValue({ findOne: jest.fn().mockResolvedValueOnce({ id: 1 }) });
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_calificacion: 'c1' }) })).statusCode).toBe(409);
});

test('409 si la calificación ya está asociada', async () => {
    definePC.mockReturnValue({ findOne: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 }) });
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_calificacion: 'c1' }) })).statusCode).toBe(409);
});

test('201 crea la relación', async () => {
    definePC.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) });
    expect((await handler({ id_propiedad: 'p1', id_calificacion: 'c1' })).statusCode).toBe(201);
});

test('500 en error', async () => {
    definePC.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_calificacion: 'c1' }) })).statusCode).toBe(500);
});
