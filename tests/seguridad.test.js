const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('./setup');

const app = require('../app');
const Usuario = require('../models/Usuario');
const Vehiculo = require('../models/Vehiculo');

describe('Pruebas de seguridad', () => {

    let tokenCliente;

    beforeEach(async () => {
        const passwordHash = await bcrypt.hash('Password123', 10);

        const cliente = await Usuario.create({
            email: 'cliente@test.com',
            password: passwordHash,
            rol: 'cliente'
        });

        tokenCliente = jwt.sign(
            {
                id: cliente._id,
                email: cliente.email,
                rol: cliente.rol
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );
    });

    test('Debe rechazar solicitudes sin token', async () => {
        const respuesta = await request(app)
            .get('/api/vehiculos');

        expect(respuesta.statusCode).toBe(401);
    });

    test('Debe rechazar tokens inválidos', async () => {
        const respuesta = await request(app)
            .get('/api/vehiculos')
            .set('Authorization', 'Bearer token-invalido');

        expect(respuesta.statusCode).toBe(401);
    });

    test('Debe impedir que un cliente registre vehículos', async () => {
        const respuesta = await request(app)
            .post('/api/vehiculos')
            .set('Authorization', `Bearer ${tokenCliente}`)
            .send({
                marca: 'Toyota',
                modelo: 'Corolla',
                anio: 2022,
                precio: 250000,
                estado: 'Disponible'
            });

        expect(respuesta.statusCode).toBe(403);
    });

    test('Rechaza un JWT expirado al consultar la sesión', async () => {
        const token = jwt.sign({ id: 'cuenta-prueba', rol: 'cliente' }, process.env.JWT_SECRET, { expiresIn: -1 });
        await request(app).get('/api/sesion').set('Authorization', `Bearer ${token}`).expect(401);
    });

    test('La sesión devuelve el rol verificado sin divulgar la contraseña', async () => {
        const respuesta = await request(app).get('/api/sesion').set('Authorization', `Bearer ${tokenCliente}`).expect(200);
        expect(respuesta.body.usuario).toMatchObject({ email: 'cliente@test.com', rol: 'cliente' });
        expect(respuesta.body.usuario).not.toHaveProperty('password');
        expect(respuesta.headers['cache-control']).toBe('no-store');
    });

    test('Un registro público siempre recibe el rol cliente', async () => {
        const email = 'nuevo-rol@test.com';
        await request(app).post('/api/registro').send({ email, password: 'Password123', rol: 'admin' }).expect(201);
        expect((await Usuario.findOne({ email })).rol).toBe('cliente');
    });

    test('Un cliente no puede editar ni borrar un vehículo existente', async () => {
        const datos = { marca: 'Toyota', modelo: 'Corolla', anio: 2022, precio: 250000, estado: 'Disponible' };
        const vehiculo = await Vehiculo.create(datos);
        const ruta = `/api/vehiculos/${vehiculo.id}`;

        await request(app).put(ruta).set('Authorization', `Bearer ${tokenCliente}`).send(datos).expect(403);
        await request(app).delete(ruta).set('Authorization', `Bearer ${tokenCliente}`).expect(403);
        expect(await Vehiculo.findById(vehiculo.id)).toMatchObject(datos);
    });

    test('Rechaza campos ajenos al esquema y valores estructurados en un campo escalar', async () => {
        const token = jwt.sign({ id: 'admin-prueba', rol: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' });
        const datos = { marca: 'Toyota', modelo: 'Corolla', anio: 2022, precio: 250000, estado: 'Disponible' };

        await request(app).post('/api/vehiculos').set('Authorization', `Bearer ${token}`)
            .send({ ...datos, color: 'Azul' }).expect(400);
        await request(app).post('/api/vehiculos').set('Authorization', `Bearer ${token}`)
            .send({ ...datos, precio: [250000] }).expect(400);
        expect(await Vehiculo.countDocuments()).toBe(0);
    });

});
