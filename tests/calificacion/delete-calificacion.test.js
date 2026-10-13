jest.mock('../../lambdas/calificacion/delete-calificacion/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/calificacion/delete-calificacion/Calificacion', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/calificacion/delete-calificacion/db');
const defineCalificacion = require('../../lambdas/calificacion/delete-calificacion/Calificacion');
const { handler } = require('../../lambdas/calificacion/delete-calificacion/handler');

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
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_calificacion: 'c1' } })).statusCode).toBe(404);
});

test('409 si ya estaba eliminada', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockResolvedValue({ eliminado: true, update: jest.fn() }) });
    expect((await handler({ pathParameters: { id_calificacion: 'c1' } })).statusCode).toBe(409);
});

test('200 elimina lógicamente y recalcula el promedio excluyendo la eliminada', async () => {
    const update = jest.fn().mockResolvedValue();
    defineCalificacion.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ eliminado: false, update, id_propiedad: 'p1', id_evento: null })
    });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' } });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalledWith({ eliminado: true }, { transaction: txMock });
    // El recalculo con AVG/COUNT excluye eliminado = true, por eso basta con
    // volver a derivar el promedio tras el borrado logico.
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/UPDATE propiedad/);
    expect(sql).toMatch(/eliminado = false/);
    expect(opts.replacements.id).toBe('p1');
});

test('200 recalcula el promedio del evento asociado', async () => {
    const update = jest.fn().mockResolvedValue();
    defineCalificacion.mockReturnValue({
        findByPk: jest.fn().mockResolvedValue({ eliminado: false, update, id_propiedad: null, id_evento: 'e1' })
    });
    const res = await handler({ pathParameters: { id_calificacion: 'c1' } });
    expect(res.statusCode).toBe(200);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/UPDATE evento/);
    expect(opts.replacements.id).toBe('e1');
});

test('500 en error', async () => {
    defineCalificacion.mockReturnValue({ findByPk: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { id_calificacion: 'c1' } })).statusCode).toBe(500);
});
