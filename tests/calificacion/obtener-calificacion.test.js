jest.mock('../../lambdas/calificacion/obtener-calificacion/db', () => ({ getPrismaClient: jest.fn() }));

const db = require('../../lambdas/calificacion/obtener-calificacion/db');
const { handler } = require('../../lambdas/calificacion/obtener-calificacion/handler');

const UUID = '11111111-1111-1111-1111-111111111111';

beforeEach(() => {
    db.getPrismaClient.mockReset();
});

test('400 si falta id_calificacion', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('400 si el id no es un UUID válido', async () => {
    expect((await handler({ pathParameters: { id_calificacion: 'no-uuid' } })).statusCode).toBe(400);
});

test('404 si no se encuentra', async () => {
    db.getPrismaClient.mockResolvedValue({ calificacion: { findFirst: jest.fn().mockResolvedValue(null) } });
    expect((await handler({ pathParameters: { id_calificacion: UUID } })).statusCode).toBe(404);
});

test('200 devuelve la calificación', async () => {
    db.getPrismaClient.mockResolvedValue({ calificacion: { findFirst: jest.fn().mockResolvedValue({ id_calificacion: UUID }) } });
    const res = await handler({ pathParameters: { id_calificacion: UUID } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).id_calificacion).toBe(UUID);
});

test('500 en error de Prisma', async () => {
    db.getPrismaClient.mockRejectedValue(new Error('boom'));
    expect((await handler({ pathParameters: { id_calificacion: UUID } })).statusCode).toBe(500);
});
