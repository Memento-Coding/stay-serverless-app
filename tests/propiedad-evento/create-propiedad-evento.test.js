jest.mock('../../lambdas/propiedad-evento/create-propiedad-evento/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/propiedad-evento/create-propiedad-evento/PropiedadEvento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/propiedad-evento/create-propiedad-evento/db');
const definePE = require('../../lambdas/propiedad-evento/create-propiedad-evento/PropiedadEvento');
const { handler } = require('../../lambdas/propiedad-evento/create-propiedad-evento/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePE.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si faltan campos', async () => {
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1' }) })).statusCode).toBe(400);
});

test('409 si la relación ya existe', async () => {
    definePE.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ id: 1 }) });
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_evento: 'e1' }) })).statusCode).toBe(409);
});

test('201 crea la relación', async () => {
    definePE.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) });
    expect((await handler({ id_propiedad: 'p1', id_evento: 'e1' })).statusCode).toBe(201);
});

test('500 en error', async () => {
    definePE.mockReturnValue({ findOne: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ body: JSON.stringify({ id_propiedad: 'p1', id_evento: 'e1' }) })).statusCode).toBe(500);
});
