const request = require('supertest');
const app = require('../app');

describe('Pruebas de la API', () => {

    test('GET /api debe responder correctamente', async () => {

        const respuesta = await request(app).get('/api');

        expect(respuesta.status).toBe(200);

        expect(respuesta.body).toEqual({
            mensaje: 'Bienvenido al API REST de SimplyAwesome'
        });
    });

    test('El chequeo de salud informa si MongoDB está desconectado', async () => {
        await request(app).get('/api/salud').expect(503);
    });

    test('Las rutas API desconocidas devuelven un error JSON', async () => {
        await request(app).get('/api/desconocida').expect('Content-Type', /json/).expect(404);
    });

    test('Devuelve un error estable si el cuerpo JSON está incompleto', async () => {
        await request(app).post('/api/login').type('json').send('{')
            .expect(400, { mensaje: 'El cuerpo de la solicitud debe ser JSON válido.' });
    });
});
