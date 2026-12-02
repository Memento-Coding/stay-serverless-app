jest.mock('../../lambdas/_shared/db', () => ({ getSequelizeInstance: jest.fn() }));
jest.mock('../../lambdas/_shared/models/Evento', () => jest.fn());

const { getSequelizeInstance } = require('../../lambdas/_shared/db');
const defineEvento = require('../../lambdas/_shared/models/Evento');
const { handler } = require('../../lambdas/events/update-evento/handler');

beforeEach(() => {
    getSequelizeInstance.mockReset();
    defineEvento.mockReset();
    getSequelizeInstance.mockResolvedValue({});
});

test('400 si falta id', async () => {
    expect((await handler({ body: '{}' })).statusCode).toBe(400);
});

test('404 si no existe', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });
    expect((await handler({ pathParameters: { id: 'e1' }, body: '{}' })).statusCode).toBe(404);
});

test('200 actualiza campos', async () => {
    const save = jest.fn().mockResolvedValue();
    defineEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue({ save }) });
    const res = await handler({
        pathParameters: { id: 'e1' },
        body: JSON.stringify({ nombre: 'Nuevo', fecha_hora_inicio: '2026-01-01', fecha_hora_fin: '2026-01-02' })
    });
    expect(res.statusCode).toBe(200);
    expect(save).toHaveBeenCalled();
});

test('500 en error (JSON inválido cae en catch)', async () => {
    defineEvento.mockReturnValue({ findOne: jest.fn() });
    expect((await handler({ pathParameters: { id: 'e1' }, body: '{bad' })).statusCode).toBe(500);
});

test('200 actualiza la foto y permite quitarla con null', async () => {
    const evento = { save: jest.fn().mockResolvedValue(), foto: 'vieja' };
    defineEvento.mockReturnValue({ findOne: jest.fn().mockResolvedValue(evento) });
    await handler({ pathParameters: { id: 'e1' }, body: JSON.stringify({ foto: 'https://media.example/eventos/e1.jpg' }) });
    expect(evento.foto).toBe('https://media.example/eventos/e1.jpg');
    await handler({ pathParameters: { id: 'e1' }, body: JSON.stringify({ foto: null }) });
    expect(evento.foto).toBeNull();
});
