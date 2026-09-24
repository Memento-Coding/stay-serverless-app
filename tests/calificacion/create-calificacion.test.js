jest.mock('../../lambdas/calificacion/create-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/calificacion/create-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/calificacion/create-calificacion/db');
const defineCalificacion = require('../../lambdas/calificacion/create-calificacion/Calificacion');
const { handler } = require('../../lambdas/calificacion/create-calificacion/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCalificacion.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si faltan cantidad_estrellas o id_cliente', async () => {
    const res = await handler({ body: JSON.stringify({ comentario: 'x' }) });
    expect(res.statusCode).toBe(400);
});

test('201 crea la calificación', async () => {
    const create = jest.fn().mockResolvedValue({ id_calificacion: 'c1' });
    defineCalificacion.mockReturnValue({ create });
    const res = await handler({ body: JSON.stringify({ cantidad_estrellas: 5, id_cliente: 'cli1' }) });
    expect(res.statusCode).toBe(201);
    expect(create).toHaveBeenCalled();
});

test('acepta body como objeto directo', async () => {
    defineCalificacion.mockReturnValue({ create: jest.fn().mockResolvedValue({}) });
    const res = await handler({ body: { cantidad_estrellas: 4, id_cliente: 'cli1' } });
    expect(res.statusCode).toBe(201);
});

test('500 si falla la creación', async () => {
    defineCalificacion.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    const res = await handler({ body: JSON.stringify({ cantidad_estrellas: 5, id_cliente: 'cli1' }) });
    expect(res.statusCode).toBe(500);
});
