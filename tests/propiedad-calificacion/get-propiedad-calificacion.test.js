jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const { handler } = require('../../lambdas/propiedad-calificacion/get-propiedad-calificacion/handler');
const { nombreCorto, listarResenas } = require('../../lambdas/_shared/resenas');

let query;
beforeEach(() => {
    query = jest.fn();
    getSequelizeInstance.mockReset();
    getSequelizeInstance.mockResolvedValue({ query });
});

test('400 si falta id_propiedad', async () => {
    expect((await handler({ pathParameters: {} })).statusCode).toBe(400);
    expect(query).not.toHaveBeenCalled();
});

test('200 con lista vacía si la propiedad no tiene reseñas', async () => {
    query.mockResolvedValue([]);
    const res = await handler({ pathParameters: { id_propiedad: 'p1' } });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ id_propiedad: 'p1', calificaciones: [] });
});

test('200 devuelve las reseñas activas con el nombre corto del autor, sin el nombre completo', async () => {
    query.mockResolvedValue([
        { id_calificacion: 'c1', id_propiedad: 'p1', cantidad_estrellas: 5, comentario: 'Muy bueno', nombre_autor: 'JUAN MANUEL HOYOS' }
    ]);

    const res = await handler({ pathParameters: { id_propiedad: 'p1' } });

    expect(res.statusCode).toBe(200);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/c\.id_propiedad = :id AND c\.eliminado = false/);
    expect(sql).toMatch(/ORDER BY c\.fecha_publicacion DESC/);
    expect(sql).not.toMatch(/correo/);
    expect(opts).toEqual({ replacements: { id: 'p1' }, type: 'SELECT' });
    const body = JSON.parse(res.body);
    expect(body.calificaciones).toEqual([
        { id_calificacion: 'c1', id_propiedad: 'p1', cantidad_estrellas: 5, comentario: 'Muy bueno', autor: 'Juan H.' }
    ]);
    expect(res.body).not.toMatch(/HOYOS/);
});

test('500 si falla la consulta', async () => {
    query.mockRejectedValue(new Error('boom'));
    expect((await handler({ pathParameters: { id_propiedad: 'p1' } })).statusCode).toBe(500);
});

describe('nombreCorto', () => {
    test.each([
        ['ana', 'Ana'],
        ['  ÁLVARO   ñúñez ', 'Álvaro Ñ.'],
        ['maría josé de la torre', 'María T.'],
        ['', null],
        [null, null],
    ])('%p -> %p', (entrada, salida) => expect(nombreCorto(entrada)).toBe(salida));
});

test('listarResenas rechaza tipos desconocidos', async () => {
    await expect(listarResenas({ query }, 'usuario', 'x')).rejects.toThrow(/no soportado/);
});
