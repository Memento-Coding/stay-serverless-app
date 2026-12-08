jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const { handler } = require('../../lambdas/evento-calificacion/get-evento-calificacion/handler');

let query;
beforeEach(() => {
    query = jest.fn();
    getSequelizeInstance.mockReset();
    getSequelizeInstance.mockResolvedValue({ query });
});

test('400 si falta id_evento', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
});

test('404 si no hay calificaciones para el evento', async () => {
    query.mockResolvedValue([]);
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(404);
});

test('200 devuelve las calificaciones activas del evento con el autor', async () => {
    query.mockResolvedValue([
        { id_calificacion: 'c1', id_evento: 'e1', nombre_autor: 'ana maría gómez' },
        { id_calificacion: 'c2', id_evento: 'e1', nombre_autor: null }
    ]);

    const res = await handler({ pathParameters: { id_evento: 'e1' } });

    expect(res.statusCode).toBe(200);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/c\.id_evento = :id AND c\.eliminado = false/);
    expect(opts).toEqual({ replacements: { id: 'e1' }, type: 'SELECT' });
    expect(JSON.parse(res.body)).toEqual({
        id_evento: 'e1',
        calificaciones: [
            { id_calificacion: 'c1', id_evento: 'e1', autor: 'Ana G.' },
            { id_calificacion: 'c2', id_evento: 'e1', autor: null }
        ]
    });
});

test('500 si falla la consulta de calificaciones', async () => {
    query.mockRejectedValue(new Error('boom'));
    expect((await handler({ pathParameters: { id_evento: 'e1' } })).statusCode).toBe(500);
});
