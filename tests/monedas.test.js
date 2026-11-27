const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const { obtenerTasa } = require('../services/monedas');

function consultar(moneda) {
    const token = jwt.sign({ id: 'cliente-prueba', rol: 'cliente' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    return request(app).get(`/api/monedas/${moneda}`).set('Authorization', `Bearer ${token}`);
}

afterEach(() => jest.restoreAllMocks());

test('MXN usa tasa unitaria sin llamar al proveedor', async () => {
    const fetchSimulado = jest.spyOn(globalThis, 'fetch');
    await expect(obtenerTasa('MXN')).resolves.toEqual({ base: 'MXN', moneda: 'MXN', tasa: 1, fecha: null });
    expect(fetchSimulado).not.toHaveBeenCalled();
});

test('Protege la ruta de monedas y valida el código antes de consultar el proveedor', async () => {
    const fetchSimulado = jest.spyOn(globalThis, 'fetch');
    await request(app).get('/api/monedas/USD').expect(401);
    await consultar('XYZ').expect(400);
    expect(fetchSimulado).not.toHaveBeenCalled();
});

test('Devuelve la tasa de referencia y reutiliza la respuesta', async () => {
    const fetchSimulado = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
        base: 'MXN', quote: 'USD', rate: 0.051, date: '2025-01-15'
    })));

    const esperada = { base: 'MXN', moneda: 'USD', tasa: 0.051, fecha: '2025-01-15' };
    await consultar('USD').expect(200, esperada);
    await consultar('USD').expect(200, esperada);
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    expect(fetchSimulado).toHaveBeenCalledWith('https://api.frankfurter.dev/v2/rate/MXN/USD', expect.any(Object));
});

test('Devuelve 502 ante un error HTTP o una tasa inválida y permite reintentar', async () => {
    const fetchSimulado = jest.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ base: 'MXN', quote: 'EUR', rate: -1 })));
    await consultar('EUR').expect(502, { mensaje: 'El proveedor de monedas no está disponible.' });
    await consultar('EUR').expect(502, { mensaje: 'El proveedor devolvió una tasa no válida.' });
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
});

test('Devuelve 504 si el proveedor supera el tiempo de espera', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('Tiempo agotado', 'TimeoutError'));
    await consultar('CAD').expect(504, { mensaje: 'El proveedor de monedas tardó demasiado en responder.' });
});
