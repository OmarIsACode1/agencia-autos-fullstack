const request = require('supertest');
const bcrypt = require('bcryptjs');
require('./setup');

const app = require('../app');
const Usuario = require('../models/Usuario');

describe('Pruebas de usuarios', () => {

    test('Debe registrar un usuario correctamente', async () => {
        const respuesta = await request(app)
            .post('/api/registro')
            .send({
                email: 'nuevo@test.com',
                password: 'Password123'
            });

        expect(respuesta.statusCode).toBe(201);

        const usuario = await Usuario.findOne({
            email: 'nuevo@test.com'
        });

        expect(usuario).not.toBeNull();
        expect(usuario.rol).toBe('cliente');
    });

    test('Debe guardar la contraseña cifrada y no en texto plano', async () => {
        await request(app)
            .post('/api/registro')
            .send({
                email: 'cifrado@test.com',
                password: 'Password123'
            });

        const usuario = await Usuario.findOne({
            email: 'cifrado@test.com'
        });

        expect(usuario.password).not.toBe('Password123');

        const coincide = await bcrypt.compare(
            'Password123',
            usuario.password
        );

        expect(coincide).toBe(true);
    });

    test('No debe permitir registrar correos duplicados', async () => {
        const datos = {
            email: 'duplicado@test.com',
            password: 'Password123'
        };

        await request(app)
            .post('/api/registro')
            .send(datos);

        const segundaRespuesta = await request(app)
            .post('/api/registro')
            .send(datos);

        expect(segundaRespuesta.statusCode).toBe(409);
    });

    test('Debe rechazar un correo con formato inválido', async () => {
        const respuesta = await request(app)
            .post('/api/registro')
            .send({
                email: 'correo-invalido',
                password: 'Password123'
            });

        expect(respuesta.statusCode).toBe(400);
    });

    test('Debe rechazar contraseñas menores a ocho caracteres', async () => {
        const respuesta = await request(app)
            .post('/api/registro')
            .send({
                email: 'corto@test.com',
                password: '12345'
            });

        expect(respuesta.statusCode).toBe(400);
    });

    test('Debe iniciar sesión con credenciales correctas', async () => {
        const passwordHash = await bcrypt.hash('Password123', 10);

        await Usuario.create({
            email: 'login@test.com',
            password: passwordHash,
            rol: 'cliente'
        });

        const respuesta = await request(app)
            .post('/api/login')
            .send({
                email: 'login@test.com',
                password: 'Password123'
            });

        expect(respuesta.statusCode).toBe(200);
        expect(respuesta.body.token).toBeDefined();
        expect(respuesta.body.usuario.email).toBe('login@test.com');
    });

    test('Debe rechazar una contraseña incorrecta', async () => {
        const passwordHash = await bcrypt.hash('Password123', 10);

        await Usuario.create({
            email: 'incorrecto@test.com',
            password: passwordHash,
            rol: 'cliente'
        });

        const respuesta = await request(app)
            .post('/api/login')
            .send({
                email: 'incorrecto@test.com',
                password: 'OtraPassword123'
            });

        expect(respuesta.statusCode).toBe(401);
    });

    test('Debe rechazar el inicio de sesión de un usuario inexistente', async () => {
        const respuesta = await request(app)
            .post('/api/login')
            .send({
                email: 'inexistente@test.com',
                password: 'Password123'
            });

        expect(respuesta.statusCode).toBe(401);
    });

});
