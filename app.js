const express = require('express');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const { rateLimit } = require('express-rate-limit');
const mongoose = require('mongoose');
const { obtenerTasa } = require('./services/monedas');

const Usuario = require('./models/Usuario');
const Vehiculo = require('./models/Vehiculo');

const {
    verificarToken,
    exigirPermiso
} = require('./middleware/authentication');

const {
    validarRegistro,
    validarLogin,
    validarVehiculo,
    validarId,
    validarConsultaVehiculos,
    validarMoneda
} = require('./middleware/validation');

const manejarErrores = require('./middleware/errors');

const app = express();
const frontend = path.join(__dirname, 'dist');

if (process.env.RENDER === 'true') app.set('trust proxy', 1);

app.use(helmet({
    contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: process.env.RENDER === 'true' ? [] : null }
    }
}));
app.use(express.json({ limit: '10kb' }));

const limiteAutenticacion = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        mensaje: 'Demasiados intentos. Inténtalo nuevamente más tarde.'
    }
});

app.get('/api', (req, res) => {
    res.json({
        mensaje: 'Bienvenido al API REST de SimplyAwesome'
    });
});

app.get('/api/salud', (req, res) => {
    const conectado = mongoose.connection.readyState === 1;
    res.status(conectado ? 200 : 503).json({ estado: conectado ? 'ok' : 'sin base de datos' });
});

app.get('/api/sesion', verificarToken, (req, res) => {
    const { id, email, rol, exp } = req.usuario;
    res.set('Cache-Control', 'no-store');
    res.json({ usuario: { id, email, rol }, expiraEn: exp });
});

app.get('/api/monedas/:moneda', verificarToken, exigirPermiso('monedas:leer'), validarMoneda, async (req, res) => {
    res.json(await obtenerTasa(req.params.moneda));
});

app.post(
    '/api/registro',
    limiteAutenticacion,
    validarRegistro,
    async (req, res) => {

        const { email, password } = req.body;

        // Cifrar la contraseña antes de almacenarla.
        const passwordHash = await bcrypt.hash(password, 10);

        const nuevoUsuario = new Usuario({
            email,
            password: passwordHash
            // El modelo asigna automáticamente el rol "cliente".
        });

        await nuevoUsuario.save();

        res.status(201).json({
            mensaje: '¡Usuario registrado con éxito!'
        });
    }
);

app.post(
    '/api/login',
    limiteAutenticacion,
    validarLogin,
    async (req, res) => {

        const { email, password } = req.body;

        const usuario = await Usuario.findOne({
            email: email.trim().toLowerCase()
        });

        // No revelar si el correo o la contraseña fueron incorrectos.
        if (!usuario) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos.'
            });
        }

        const passwordValida = await bcrypt.compare(
            password,
            usuario.password
        );

        if (!passwordValida) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos.'
            });
        }

        if (!process.env.JWT_SECRET) {
            const error = new Error('JWT_SECRET no está configurado.');
            error.status = 500;
            throw error;
        }

        const token = jwt.sign(
            {
                id: usuario._id,
                email: usuario.email,
                rol: usuario.rol
            },
            process.env.JWT_SECRET,
            { algorithm: 'HS256', expiresIn: '1h' }
        );

        res.set('Cache-Control', 'no-store');
        res.json({
            mensaje: 'Login exitoso',
            token,
            usuario: {
                id: usuario._id,
                email: usuario.email,
                rol: usuario.rol
            }
        });
    }
);

function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

app.get('/api/vehiculos', verificarToken, exigirPermiso('inventario:leer'), validarConsultaVehiculos, async (req, res) => {

    const {
        marca,
        modelo,
        estado,
        buscar,
        minPrecio,
        maxPrecio
    } = req.query;

    // Configurar paginación.
    const pagina = Number(req.query.pagina) || 1;

    const limite = Number(req.query.limite) || 10;

    const salto = (pagina - 1) * limite;

    // Construir los filtros de búsqueda.
    const filtros = {};

    if (marca) {
        filtros.marca = {
            $regex: escaparRegex(marca.trim()),
            $options: 'i'
        };
    }

    if (modelo) {
        filtros.modelo = {
            $regex: escaparRegex(modelo.trim()),
            $options: 'i'
        };
    }

    if (estado) {
        filtros.estado = estado;
    }

    if (buscar) {
        const terminoSeguro = escaparRegex(buscar.trim());

        filtros.$or = [
            { marca: { $regex: terminoSeguro, $options: 'i' } },
            { modelo: { $regex: terminoSeguro, $options: 'i' } }
        ];
    }

    // Filtros por precio.
    if (minPrecio !== undefined || maxPrecio !== undefined) {
        filtros.precio = {};

        if (minPrecio !== undefined) {
            filtros.precio.$gte = Number(minPrecio);
        }

        if (maxPrecio !== undefined) {
            filtros.precio.$lte = Number(maxPrecio);
        }
    }

    // Obtener vehículos y cantidad de resultados.
    const [vehiculos, total] = await Promise.all([
        Vehiculo.find(filtros)
            .sort({ createdAt: -1, _id: -1 })
            .skip(salto)
            .limit(limite),

        Vehiculo.countDocuments(filtros)
    ]);

    res.json({
        vehiculos,
        paginacion: {
            pagina,
            limite,
            total,
            totalPaginas: Math.ceil(total / limite)
        }
    });
});

app.get('/api/vehiculos/:id', verificarToken, exigirPermiso('inventario:leer'), validarId, async (req, res) => {
    const vehiculo = await Vehiculo.findById(req.params.id);
    if (!vehiculo) return res.status(404).json({ mensaje: 'No se encontró el vehículo.' });

    res.json({ vehiculo });
});

app.post(
    '/api/vehiculos',
    verificarToken,
    exigirPermiso('inventario:editar'),
    validarVehiculo,
    async (req, res) => {

        const nuevoVehiculo = new Vehiculo(res.locals.vehiculo);

        await nuevoVehiculo.save();

        res.status(201).json({
            mensaje: 'Vehículo agregado exitosamente.',
            vehiculo: nuevoVehiculo
        });
    }
);

app.put(
    '/api/vehiculos/:id',
    verificarToken,
    exigirPermiso('inventario:editar'),
    validarId,
    validarVehiculo,
    async (req, res) => {

        const vehiculoActualizado = await Vehiculo.findByIdAndUpdate(
            req.params.id,
            res.locals.vehiculo,
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!vehiculoActualizado) {
            return res.status(404).json({
                mensaje: 'No se encontró el vehículo.'
            });
        }

        res.json({
            mensaje: 'Vehículo actualizado correctamente.',
            vehiculo: vehiculoActualizado
        });
    }
);

app.delete(
    '/api/vehiculos/:id',
    verificarToken,
    exigirPermiso('inventario:editar'),
    validarId,
    async (req, res) => {

        const vehiculoEliminado = await Vehiculo.findByIdAndDelete(
            req.params.id
        );

        if (!vehiculoEliminado) {
            return res.status(404).json({
                mensaje: 'No se encontró el vehículo.'
            });
        }

        res.json({
            mensaje: 'Vehículo eliminado correctamente.'
        });
    }
);

app.use(express.static(frontend, { index: false }));

// React Router necesita index.html cuando se abre directamente una ruta del frontend.
app.get(/^(?!\/(?:api|assets)(?:\/|$)).*/i, (req, res, next) => {
    if (!req.accepts('html') || path.extname(req.path)) return next();
    res.sendFile('index.html', { root: frontend }, error => {
        if (error) next(error);
    });
});

app.use((req, res, next) => {
    const error = new Error('La ruta solicitada no existe.');
    error.status = 404;
    next(error);
});

app.use(manejarErrores);

module.exports = app;
