jest.mock('../../lambdas/evento-calificacion/create-evento-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/evento-calificacion/create-evento-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/evento-calificacion/create-evento-calificacion/db');
const defineCalificacion = require('../../lambdas/evento-calificacion/create-evento-calificacion/Calificacion');
const { handler } = require('../../lambdas/evento-calificacion/create-evento-calificacion/handler');

let query;
let txMock;

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineCalificacion.mockReset();

    query = jest.fn().mockResolvedValue();
    txMock = {};
    const transaction = jest.fn((cb) => cb(txMock));
    getSequelizeInstance.mockResolvedValue({ transaction, query });
});

test('400 si faltan campos', async () => {
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1' }) })).statusCode).toBe(400);
});

test('400 si cantidad_estrellas fuera de rango', async () => {
    const res = await handler({ body: JSON.stringify({ id_evento: 'e1', id_cliente: 'c1', cantidad_estrellas: 0 }) });
    expect(res.statusCode).toBe(400);
});

test('201 crea un rating nuevo y recalcula el promedio del evento', async () => {
    const create = jest.fn().mockResolvedValue({ id_calificacion: 'cal1' });
    const findOne = jest.fn().mockResolvedValue(null);
    defineCalificacion.mockReturnValue({ findOne, create });

    const res = await handler({ body: JSON.stringify({ id_evento: 'e1', id_cliente: 'c1', cantidad_estrellas: 4 }) });

    expect(res.statusCode).toBe(201);
    expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ id_evento: 'e1', id_cliente: 'c1', cantidad_estrellas: 4 }),
        { transaction: txMock }
    );
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/AVG\(cantidad_estrellas\)/);
    expect(sql).toMatch(/id_evento = :id/);
    expect(opts.replacements.id).toBe('e1');
    expect(opts.transaction).toBe(txMock);
});

test('200 upsert: si el cliente ya calificó el evento, actualiza (no crea nuevo)', async () => {
    const update = jest.fn().mockResolvedValue();
    const create = jest.fn();
    const findOne = jest.fn().mockResolvedValue({ id_calificacion: 'cal1', update });
    defineCalificacion.mockReturnValue({ findOne, create });

    const res = await handler({ body: JSON.stringify({ id_evento: 'e1', id_cliente: 'c1', cantidad_estrellas: 5 }) });

    expect(res.statusCode).toBe(200);
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ cantidad_estrellas: 5 }),
        { transaction: txMock }
    );
    expect(query).toHaveBeenCalledTimes(1);
});

test('acepta el propio event como body', async () => {
    defineCalificacion.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) });
    expect((await handler({ id_evento: 'e1', id_cliente: 'c1', cantidad_estrellas: 3 })).statusCode).toBe(201);
});

test('500 en error', async () => {
    defineCalificacion.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')), create: jest.fn() });
    expect((await handler({ body: JSON.stringify({ id_evento: 'e1', id_cliente: 'c1', cantidad_estrellas: 3 }) })).statusCode).toBe(500);
});
