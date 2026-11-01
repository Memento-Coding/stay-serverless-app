jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Propiedad', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const definePropiedad = require('../../lambdas/_shared/models/Propiedad');
const { Op } = require('sequelize');
const { handler } = require('../../lambdas/propiedad/get-propiedades-by-name/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    definePropiedad.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta nombre', async () => {
    expect((await handler({})).statusCode).toBe(400);
});

test('404 si no hay resultados', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockResolvedValue([]) });
    expect((await handler({ pathParameters: { nombre: 'x' } })).statusCode).toBe(404);
});

test('200 devuelve propiedades', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockResolvedValue([{ id_propiedad: 'pr1' }]) });
    expect((await handler({ queryStringParameters: { nombre: 'Casa' } })).statusCode).toBe(200);
});

test('decodifica espacios en el nombre desde la ruta', async () => {
    const findAll = jest.fn().mockResolvedValue([{ id_propiedad: 'pr1' }]);
    definePropiedad.mockReturnValue({ findAll });

    await handler({ pathParameters: { nombre: 'Casa%20Bonita' } });

    expect(findAll).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
            nombre: expect.objectContaining({ [Op.iLike]: '%Casa Bonita%' })
        })
    }));
});

test('decodifica espacios en el nombre desde query string', async () => {
    const findAll = jest.fn().mockResolvedValue([{ id_propiedad: 'pr1' }]);
    definePropiedad.mockReturnValue({ findAll });

    await handler({ queryStringParameters: { nombre: 'Casa+Bonita' } });

    expect(findAll).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
            nombre: expect.objectContaining({ [Op.iLike]: '%Casa Bonita%' })
        })
    }));
});

test('500 en error', async () => {
    definePropiedad.mockReturnValue({ findAll: jest.fn().mockRejectedValue(new Error('boom')) });
    expect((await handler({ pathParameters: { nombre: 'x' } })).statusCode).toBe(500);
});
