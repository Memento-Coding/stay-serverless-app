jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineEvento = require('../../lambdas/_shared/models/Evento');
const { handler } = require('../../lambdas/events/create-evento/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEvento.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('201 crea el evento (body string)', async () => {
    defineEvento.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_evento: 'e1' }) });
    expect((await handler({ body: JSON.stringify({ nombre: 'Fiesta' }) })).statusCode).toBe(201);
});

test('201 crea el evento (event como body)', async () => {
    defineEvento.mockReturnValue({ create: jest.fn().mockResolvedValue({ id_evento: 'e1' }) });
    expect((await handler({ nombre: 'Fiesta' })).statusCode).toBe(201);
});

test('500 en error (incluye JSON inválido)', async () => {
    defineEvento.mockReturnValue({ create: jest.fn() });
    expect((await handler({ body: '{bad' })).statusCode).toBe(500);
});

test('201 guarda la foto si llega en el body', async () => {
    const create = jest.fn().mockResolvedValue({ id_evento: 'e1' });
    defineEvento.mockReturnValue({ create });
    const foto = 'https://media.example/eventos/e1.jpg';
    await handler({ body: JSON.stringify({ nombre: 'Fiesta', foto }) });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ foto }));
});
