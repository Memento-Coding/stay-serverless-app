jest.mock('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/db');
const defineCalificacion = require('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/Calificacion');
const { handler } = require('../../lambdas/propiedad-calificacion/create-propiedad-calificacion/handler');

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
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1' }) })).statusCode).toBe(400);
});

test('400 si cantidad_estrellas fuera de rango', async () => {
    const res = await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_cliente: 'c1', cantidad_estrellas: 9 }) });
    expect(res.statusCode).toBe(400);
});

test('201 crea un rating nuevo y recalcula el promedio', async () => {
    const create = jest.fn().mockResolvedValue({ id_calificacion: 'cal1' });
    const findOne = jest.fn().mockResolvedValue(null);
    defineCalificacion.mockReturnValue({ findOne, create });

    const res = await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_cliente: 'c1', cantidad_estrellas: 4 }) });

    expect(res.statusCode).toBe(201);
    expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ id_propiedad: 'p1', id_cliente: 'c1', cantidad_estrellas: 4 }),
        { transaction: txMock }
    );
    // recalculo: UPDATE con AVG/COUNT sobre la propiedad.
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/AVG\(cantidad_estrellas\)/);
    expect(sql).toMatch(/COUNT\(\*\)/);
    expect(opts.replacements.id).toBe('p1');
    expect(opts.transaction).toBe(txMock);
});

test('200 upsert: si el cliente ya calificó, actualiza (no crea nuevo)', async () => {
    const update = jest.fn().mockResolvedValue();
    const existente = { id_calificacion: 'cal1', update };
    const create = jest.fn();
    const findOne = jest.fn().mockResolvedValue(existente);
    defineCalificacion.mockReturnValue({ findOne, create });

    const res = await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_cliente: 'c1', cantidad_estrellas: 5 }) });

    expect(res.statusCode).toBe(200);
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ cantidad_estrellas: 5 }),
        { transaction: txMock }
    );
    expect(query).toHaveBeenCalledTimes(1);
});

test('500 en error', async () => {
    defineCalificacion.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')), create: jest.fn() });
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_cliente: 'c1', cantidad_estrellas: 3 }) })).statusCode).toBe(500);
});

// ---------------------------------------------------------------------------
// Ejemplo numerico del requerimiento, verificado a nivel de SQL de recalculo:
// el promedio es DERIVADO con AVG/COUNT sobre las filas vivas de `calificacion`.
// Simulamos la tabla con un arreglo en memoria y una implementacion de `query`
// que evalua el AVG/COUNT como lo haria Postgres, para comprobar los valores
// 5,4,3 -> 4.00/3 ; +2 -> 3.50/4 ; mismo usuario 2->5 (upsert) -> 4.25/4.
// ---------------------------------------------------------------------------
test('ejemplo numerico 5,4,3->4.00/3; +2->3.50/4; upsert 2->5->4.25/4', async () => {
    const ID = 'propA';
    // Estado simulado de la tabla calificacion (solo filas de esta propiedad).
    let filas = []; // { id_cliente, cantidad_estrellas, eliminado }
    let promedio = { calificacion_promedio: 0, total_calificaciones: 0 };

    // query simula el UPDATE ... SELECT AVG/COUNT del recalculo.
    const query = jest.fn().mockImplementation(() => {
        const vivas = filas.filter((f) => !f.eliminado);
        const total = vivas.length;
        const avg = total === 0
            ? 0
            : Number((vivas.reduce((s, f) => s + f.cantidad_estrellas, 0) / total).toFixed(2));
        promedio = { calificacion_promedio: avg, total_calificaciones: total };
        return Promise.resolve();
    });
    const transaction = jest.fn((cb) => cb({}));
    getSequelizeInstance.mockResolvedValue({ transaction, query });

    // findOne busca por (id_propiedad, id_cliente) entre las filas vivas.
    const makeModel = () => ({
        findOne: jest.fn(({ where }) => {
            const fila = filas.find((f) => f.id_cliente === where.id_cliente && !f.eliminado);
            if (!fila) return Promise.resolve(null);
            return Promise.resolve({
                update: ({ cantidad_estrellas }) => {
                    fila.cantidad_estrellas = cantidad_estrellas;
                    return Promise.resolve();
                }
            });
        }),
        create: jest.fn(({ id_cliente, cantidad_estrellas }) => {
            filas.push({ id_cliente, cantidad_estrellas, eliminado: false });
            return Promise.resolve({ id_calificacion: 'x' });
        })
    });
    defineCalificacion.mockImplementation(makeModel);

    const calificar = (id_cliente, estrellas) => handler({
        body: JSON.stringify({ id_propiedad: ID, id_cliente, cantidad_estrellas: estrellas })
    });

    // 5, 4, 3 -> promedio 4.00, total 3
    await calificar('u1', 5);
    await calificar('u2', 4);
    await calificar('u3', 3);
    expect(promedio).toEqual({ calificacion_promedio: 4, total_calificaciones: 3 });

    // + un cuarto usuario con 2 -> {5,4,3,2} = 14/4 = 3.50, total 4
    await calificar('u4', 2);
    expect(promedio).toEqual({ calificacion_promedio: 3.5, total_calificaciones: 4 });

    // el mismo usuario u4 cambia su rating de 2 a 5 (upsert, no duplica):
    // {5,4,3,5} = 17/4 = 4.25, total sigue en 4
    await calificar('u4', 5);
    expect(promedio).toEqual({ calificacion_promedio: 4.25, total_calificaciones: 4 });
    expect(filas.length).toBe(4); // no se duplico la fila de u4
});
