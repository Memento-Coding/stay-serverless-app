jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Propietario', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePropietario = require('../../lambdas/_shared/models/Propietario');
const { handler } = require('../../lambdas/propietarios/get-propietarios/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropietario.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('200 lista propietarios', async () => {
    definePropietario.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_usuario: 'u1' }]) });
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toHaveLength(1);
});

test('500 en error', async () => {
    definePropietario.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({})).statusCode).toBe(500);
});

test('la lista no incluye las rutas de la cédula ni del NIT', async () => {
    const findAll = jest.fn().mockResolvedValue([]);
    definePropietario.mockReturnValue({ findAll });
    await handler({});
    expect(findAll.mock.calls[0][0].attributes).toEqual({ exclude: ['foto_nit', 'foto_cedula'] });
});
