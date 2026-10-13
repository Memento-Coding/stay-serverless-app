jest.mock('../../lambdas/propiedad/create-propiedad/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad/create-propiedad/Propiedad', () => jest.fn());
jest.mock('../../lambdas/propiedad/create-propiedad/bedrock_client', () => ({
    generarEmbedding: jest.fn(),
    vectorLiteral: jest.fn()
}));

const { getSequelizeInstance } = require('../../lambdas/propiedad/create-propiedad/db');
const definePropiedad = require('../../lambdas/propiedad/create-propiedad/Propiedad');
const { generarEmbedding, vectorLiteral } = require('../../lambdas/propiedad/create-propiedad/bedrock_client');
const { handler } = require('../../lambdas/propiedad/create-propiedad/handler');

const okBody = { nombre: 'Casa', descripcion: 'Linda', direccion: 'Calle 1', id_propietario: 'p1' };

let query;
let txMock;

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    generarEmbedding.mockReset();
    vectorLiteral.mockReset();

    query = jest.fn().mockResolvedValue();
    txMock = {};
    // transaction gestionada: ejecuta el callback con un objeto tx y propaga el throw.
    const transaction = jest.fn((cb) => cb(txMock));
    getSequelizeInstance.mockResolvedValue({ transaction, query });

    generarEmbedding.mockResolvedValue(new Array(1024).fill(0.1));
    vectorLiteral.mockReturnValue('[0.1,0.1]');
});

test('400 si faltan campos obligatorios', async () => {
    expect((await handler({ body: JSON.stringify({ nombre: 'Casa' }) })).statusCode).toBe(400);
});

test('201 crea la propiedad y upserta el vector con categoria propiedad', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_propiedad: 'pr1' }) });

    const res = await handler({ body: JSON.stringify(okBody) });

    expect(res.statusCode).toBe(201);
    expect(generarEmbedding).toHaveBeenCalledWith('Casa. Linda');
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, opts] = query.mock.calls[0];
    expect(sql).toMatch(/CAST\(:emb AS vector\)/);
    expect(sql).toMatch(/'propiedad'/);
    expect(opts.replacements.id).toBe('pr1');
    expect(opts.transaction).toBe(txMock);
});

test('500 y rollback si falla el embedding (propiedad no queda a medias)', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_propiedad: 'pr1' }) });
    generarEmbedding.mockRejectedValue(new Error('bedrock down'));

    const res = await handler({ body: JSON.stringify(okBody) });

    expect(res.statusCode).toBe(500);
    // Al fallar el embedding el UPSERT nunca se ejecuta y la transaccion revierte.
    expect(query).not.toHaveBeenCalled();
});

test('409 en NIT duplicado', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'SequelizeUniqueConstraintError' })) });
    expect((await handler({ body: JSON.stringify(okBody) })).statusCode).toBe(409);
});

test('500 en otro error', async () => {
    definePropiedad.mockReturnValue({ create: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler(okBody)).statusCode).toBe(500);
});
