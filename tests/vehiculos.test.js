const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('./setup');

const app = require('../app');
const Usuario = require('../models/Usuario');
const Vehiculo = require('../models/Vehiculo');

describe('Pruebas de vehículos', () => {

    let tokenAdmin;
    let tokenCliente;

    const vehiculoPrueba = {
        marca: 'Toyota',
        modelo: 'Corolla',
        anio: 2022,
        precio: 250000,
        estado: 'Disponible'
    };

    beforeEach(async () => {
        const passwordHash = await bcrypt.hash('Password123', 10);

        const admin = await Usuario.create({
            email: 'admin@test.com',
            password: passwordHash,
            rol: 'admin'
        });

        const cliente = await Usuario.create({
            email: 'cliente@test.com',
            password: passwordHash,
            rol: 'cliente'
        });

        tokenAdmin = jwt.sign(
            {
                id: admin._id,
                email: admin.email,
                rol: admin.rol
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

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

    test('Debe consultar los vehículos con autenticación', async () => {
        await Vehiculo.create(vehiculoPrueba);

        const respuesta = await request(app)
            .get('/api/vehiculos')
            .set('Authorization', `Bearer ${tokenCliente}`);

        expect(respuesta.statusCode).toBe(200);
        expect(respuesta.body.vehiculos).toHaveLength(1);
        expect(respuesta.body.paginacion).toBeDefined();
    });

    test('Debe permitir que un administrador registre vehículos', async () => {
        const respuesta = await request(app)
            .post('/api/vehiculos')
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .send(vehiculoPrueba);

        expect(respuesta.statusCode).toBe(201);

        const vehiculo = await Vehiculo.findOne({
            marca: 'Toyota',
            modelo: 'Corolla'
        });

        expect(vehiculo).not.toBeNull();
    });

    test('Debe permitir que un administrador actualice vehículos', async () => {
        const vehiculo = await Vehiculo.create(vehiculoPrueba);

        const respuesta = await request(app)
            .put(`/api/vehiculos/${vehiculo._id}`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .send({
                marca: 'Honda',
                modelo: 'Civic',
                anio: 2023,
                precio: 300000,
                estado: 'Disponible'
            });

        expect(respuesta.statusCode).toBe(200);

        const actualizado = await Vehiculo.findById(vehiculo._id);

        expect(actualizado.marca).toBe('Honda');
        expect(actualizado.modelo).toBe('Civic');
    });

    test('Debe permitir que un administrador elimine vehículos', async () => {
        const vehiculo = await Vehiculo.create(vehiculoPrueba);

        const respuesta = await request(app)
            .delete(`/api/vehiculos/${vehiculo._id}`)
            .set('Authorization', `Bearer ${tokenAdmin}`);

        expect(respuesta.statusCode).toBe(200);

        const eliminado = await Vehiculo.findById(vehiculo._id);

        expect(eliminado).toBeNull();
    });

    test('Debe rechazar la creación de vehículos por parte de clientes', async () => {
        const respuesta = await request(app)
            .post('/api/vehiculos')
            .set('Authorization', `Bearer ${tokenCliente}`)
            .send(vehiculoPrueba);

        expect(respuesta.statusCode).toBe(403);
    });

    test('Debe rechazar vehículos con datos inválidos', async () => {
        const respuesta = await request(app)
            .post('/api/vehiculos')
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .send({
                marca: '',
                modelo: 'Corolla',
                anio: 2022,
                precio: -100,
                estado: 'Disponible'
            });

        expect(respuesta.statusCode).toBe(400);
    });

    test('Debe rechazar identificadores inválidos', async () => {
        const respuesta = await request(app)
            .put('/api/vehiculos/id-invalido')
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .send(vehiculoPrueba);

        expect(respuesta.statusCode).toBe(400);
    });

    test('Debe filtrar vehículos por marca', async () => {
        await Vehiculo.create([
            vehiculoPrueba,
            {
                marca: 'Honda',
                modelo: 'Civic',
                anio: 2023,
                precio: 300000,
                estado: 'Disponible'
            }
        ]);

        const respuesta = await request(app)
            .get('/api/vehiculos?marca=Toyota')
            .set('Authorization', `Bearer ${tokenCliente}`);

        expect(respuesta.statusCode).toBe(200);
        expect(respuesta.body.vehiculos).toHaveLength(1);
        expect(respuesta.body.vehiculos[0].marca).toBe('Toyota');
    });

    test('Combina búsqueda literal, rango de precio y paginación', async () => {
        await Vehiculo.create([
            { ...vehiculoPrueba, modelo: 'Plus+', precio: 150000, createdAt: new Date('2025-01-01') },
            { ...vehiculoPrueba, modelo: 'Plus+ Premium', precio: 200000, createdAt: new Date('2025-01-02') },
            { ...vehiculoPrueba, modelo: 'Plus+', precio: 300000 },
            { ...vehiculoPrueba, modelo: 'Plus', precio: 175000 }
        ]);

        const respuesta = await request(app).get('/api/vehiculos')
            .query({ buscar: 'plus+', minPrecio: 150000, maxPrecio: 200000, pagina: 2, limite: 1 })
            .set('Authorization', `Bearer ${tokenCliente}`).expect(200);

        expect(respuesta.body.vehiculos.map(({ precio }) => precio)).toEqual([150000]);
        expect(respuesta.body.paginacion).toEqual({ pagina: 2, limite: 1, total: 2, totalPaginas: 2 });
    });

    test.each(['limite=51', 'pagina=1&pagina=2', 'minPrecio=200&maxPrecio=100'])('Rechaza la consulta %s', async consulta => {
        await request(app).get(`/api/vehiculos?${consulta}`)
            .set('Authorization', `Bearer ${tokenCliente}`).expect(400);
    });

    test('Consulta el detalle de un vehículo y devuelve 404 si ya no existe', async () => {
        const vehiculo = await Vehiculo.create(vehiculoPrueba);
        const ruta = `/api/vehiculos/${vehiculo.id}`;
        const detalle = await request(app).get(ruta).set('Authorization', `Bearer ${tokenCliente}`).expect(200);
        expect(detalle.body.vehiculo).toMatchObject(vehiculoPrueba);

        await Vehiculo.deleteOne({ _id: vehiculo.id });
        await request(app).get(ruta).set('Authorization', `Bearer ${tokenCliente}`).expect(404);
    });

});
