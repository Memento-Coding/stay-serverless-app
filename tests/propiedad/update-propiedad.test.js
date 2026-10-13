jest.mock('../../lambdas/propiedad/update-propiedad/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/update-propiedad/Propiedad', () => jest.fn());
jest.mock('../../lambdas/propiedad/update-propiedad/bedrock_client', () => ({
    generarEmbedding: jest.fn(),
    vectorLiteral: jest.fn()
}));

const { getSequelizeInstance } = require('../../lambdas/propiedad/update-propiedad/db');
const definePropiedad = require('../../lambdas/propiedad/update-propiedad/Propiedad');
const { generarEmbedding, vectorLiteral } = require('../../lambdas/propiedad/update-propiedad/bedrock_client');
const { handler } = require('../../lambdas/propiedad/update-propiedad/handler');

let query;
let txMock;

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    generarEmbedding.mockReset();
    vectorLiteral.mockReset();

    query = jest.fn().mockResolvedValue();
    txMock = {};
    const transaction = jest.fn((cb) => cb(txMock));
    getSequelizeInstance.mockResolvedValue({ transaction, query });

    generarEmbedding.mockResolvedValue(new Array(1024).fill(0.1));
    vectorLiteral.mockReturnValue('[0.1,0.1]');
});

function propiedadMock(extra = {}) {
    return {
        nombre: 'Casa',
        descripcion: 'Vieja',
        update: jest.fn().mockResolvedValue(),
        ...extra
    };
}

test('400 si falta id_propiedad', async () => {
    expect((await handler({ pathParameters: {}, body: '{}' })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' }, body: '{}' })).statusCode).toBe(404);
});

test('200 actualiza campos (update)', async () => {
    const prop = propiedadMock();
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(prop) });
    const res = await handler({
        pathParameters: { id_propiedad: 'pr1' },
        body: JSON.stringify({ nombre: 'X', descripcion: 'd', direccion: 'c', nit: '1', foto: 'f', id_propietario: 'p2' })
    });
    expect(res.statusCode).toBe(200);
    expect(prop.update).toHaveBeenCalled();
});

test('regenera embedding si cambia el nombre', async () => {
    const prop = propiedadMock();
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(prop) });

    const res = await handler({
        pathParameters: { id_propiedad: 'pr1' },
        body: JSON.stringify({ nombre: 'Nuevo nombre' })
    });

    expect(res.statusCode).toBe(200);
    expect(generarEmbedding).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql] = query.mock.calls[0];
    expect(sql).toMatch(/CAST\(:emb AS vector\)/);
    expect(sql).toMatch(/'propiedad'/);
});

test('regenera embedding si cambia la descripcion', async () => {
    const prop = propiedadMock();
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(prop) });

    const res = await handler({
        pathParameters: { id_propiedad: 'pr1' },
        body: JSON.stringify({ descripcion: 'Descripcion nueva' })
    });

    expect(res.statusCode).toBe(200);
    expect(generarEmbedding).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledTimes(1);
});

test('NO regenera embedding si solo cambia foto/nit', async () => {
    const prop = propiedadMock();
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(prop) });

    const res = await handler({
        pathParameters: { id_propiedad: 'pr1' },
        body: JSON.stringify({ foto: 'nueva.jpg', nit: '999' })
    });

    expect(res.statusCode).toBe(200);
    expect(generarEmbedding).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
});

test('NO regenera embedding si el nombre llega igual al actual', async () => {
    const prop = propiedadMock({ nombre: 'Casa' });
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(prop) });

    const res = await handler({
        pathParameters: { id_propiedad: 'pr1' },
        body: JSON.stringify({ nombre: 'Casa' })
    });

    expect(res.statusCode).toBe(200);
    expect(generarEmbedding).not.toHaveBeenCalled();
});

test('409 en NIT duplicado', async () => {
    const prop = propiedadMock({ update: jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' })) });
    definePropiedad.mockReturnValue({ findOne: jest.fn().mockResolvedValue(prop) });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' }, body: JSON.stringify({ nit: '1' }) })).statusCode).toBe(409);
});

test('500 en error (JSON inválido cae en catch)', async () => {
    definePropiedad.mockReturnValue({ findOne: jest.fn() });
    expect((await handler({ pathParameters: { id_propiedad: 'pr1' }, body: '{bad' })).statusCode).toBe(500);
});
