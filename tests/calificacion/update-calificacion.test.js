jest.mock('../../lambdas/calificacion/update-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/calificacion/update-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/calificacion/update-calificacion/db');
const defineCalificacion = require('../../lambdas/calificacion/update-calificacion/Calificacion');
const { handler } = require('../../lambdas/calificacion/update-calificacion/handler');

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

test('400 si falta id_calificacion', async () => {
    const res = await handler({ pathParameters: {} });
    expect(res.statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' }, body: '{}' });
    expect(res.statusCode).toBe(404);
});

test('400 si cantidad_estrellas fuera de rango', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ update: jest.fn() }) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' }, body: JSON.stringify({ cantidad_estrellas: 9 }) });
    expect(res.statusCode).toBe(400);
});

test('200 actualiza y recalcula el promedio de la propiedad asociada', async () => {
    const update = jest.fn().mockResolvedValue();
    defineCalificacion.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ update, id_propiedad: 'p1', id_evento: null })
    });
    const res = await handler({
        pathParameters: { id_calificacion: 'c1' },
        body: JSON.stringify({ cantidad_estrellas: 4 })
    });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ cantidad_estrellas: 4 }), { transaction: txMock });
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/UPDATE propiedad/);
    expect(opts.replacements.id).toBe('p1');
    expect(opts.transaction).toBe(txMock);
});

test('200 recalcula el promedio del evento si la calificación es de un evento', async () => {
    const update = jest.fn().mockResolvedValue();
    defineCalificacion.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ update, id_propiedad: null, id_evento: 'e1' })
    });
    const res = await handler({
        pathParameters: { id_calificacion: 'c1' },
        body: JSON.stringify({ cantidad_estrellas: 2 })
    });
    expect(res.statusCode).toBe(200);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/UPDATE evento/);
    expect(opts.replacements.id).toBe('e1');
});

test('500 en error inesperado', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockRejectedValue(new Error('boom')) });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' }, body: '{}' });
    expect(res.statusCode).toBe(500);
});
