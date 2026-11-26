
// ==========================================
// 1. IMPORTAR LIBRERÍAS Y CONFIGURACIONES
// ==========================================

const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const path = require('path');

dotenv.config();

const Usuario = require('./models/Usuario');
const Vehiculo = require('./models/Vehiculo');

const {
    verificarToken,
    verificarAdmin
} = require('./middleware/authentication');

const {
    validarRegistro,
    validarLogin,
    validarVehiculo,
    validarId
} = require('./middleware/validation');

const manejarErrores = require('./middleware/errors');


// ==========================================
// 2. INICIALIZAR EXPRESS
// ==========================================

const app = express();

app.use(helmet());
app.use(express.json({ limit: '10kb' }));

// Servir los archivos del frontend.
app.use(express.static(path.join(__dirname, 'public')));


// ==========================================
// 3. LIMITAR SOLICITUDES DE AUTENTICACIÓN
// ==========================================

const limiteAutenticacion = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        mensaje: 'Demasiados intentos. Inténtalo nuevamente más tarde.'
    }
});


// ==========================================
// 4. RUTA DE PRUEBA
// ==========================================

app.get('/api', (req, res) => {
    res.json({
        mensaje: 'Bienvenido al API REST de SimplyAwesome'
    });
});

// ==========================================
// 5. REGISTRO DE USUARIOS
// ==========================================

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

// ==========================================
// 6. INICIO DE SESIÓN
// ==========================================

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
            { expiresIn: '1h' }
        );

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


// ==========================================
// 7. CONSULTAR VEHÍCULOS
// ==========================================

function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

app.get('/api/vehiculos', verificarToken, async (req, res) => {

    const {
        marca,
        modelo,
        estado,
        buscar,
        minPrecio,
        maxPrecio
    } = req.query;

    // Configurar paginación.
    const pagina = Math.max(1, parseInt(req.query.pagina, 10) || 1);

    const limite = Math.min(
        50,
        Math.max(1, parseInt(req.query.limite, 10) || 10)
    );

    const salto = (pagina - 1) * limite;

    // Construir los filtros de búsqueda.
    const filtros = {};

    if (marca) {
        filtros.marca = {
            $regex: escaparRegex(marca),
            $options: 'i'
        };
    }

    if (modelo) {
        filtros.modelo = {
            $regex: escaparRegex(modelo),
            $options: 'i'
        };
    }

    if (estado) {
        filtros.estado = estado;
    }

    if (buscar) {
        const terminoSeguro = buscar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        filtros.$or = [
            { marca: { $regex: terminoSeguro, $options: 'i' } },
            { modelo: { $regex: terminoSeguro, $options: 'i' } }
        ];
    }

    // Filtros por precio.
    if (minPrecio !== undefined || maxPrecio !== undefined) {
        filtros.precio = {};

        if (minPrecio !== undefined && Number.isFinite(Number(minPrecio))) {
            filtros.precio.$gte = Number(minPrecio);
        }

        if (maxPrecio !== undefined && Number.isFinite(Number(maxPrecio))) {
            filtros.precio.$lte = Number(maxPrecio);
        }
    }

    // Obtener vehículos y cantidad de resultados.
    const [vehiculos, total] = await Promise.all([
        Vehiculo.find(filtros)
            .sort({ createdAt: -1 })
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

// ==========================================
// 8. AGREGAR VEHÍCULOS
// ==========================================

app.post(
    '/api/vehiculos',
    verificarToken,
    verificarAdmin,
    validarVehiculo,
    async (req, res) => {

        const nuevoVehiculo = new Vehiculo(req.body);

        await nuevoVehiculo.save();

        res.status(201).json({
            mensaje: 'Vehículo agregado exitosamente.',
            vehiculo: nuevoVehiculo
        });
    }
);

// ==========================================
// 9. MODIFICAR VEHÍCULOS
// ==========================================

app.put(
    '/api/vehiculos/:id',
    verificarToken,
    verificarAdmin,
    validarId,
    validarVehiculo,
    async (req, res) => {

        const vehiculoActualizado = await Vehiculo.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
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


// ==========================================
// 10. ELIMINAR VEHÍCULOS
// ==========================================

app.delete(
    '/api/vehiculos/:id',
    verificarToken,
    verificarAdmin,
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


// ==========================================
// 11. RUTA PARA RECURSOS NO ENCONTRADOS
// ==========================================

app.use((req, res, next) => {
    const error = new Error('La ruta solicitada no existe.');
    error.status = 404;
    next(error);
});


// ==========================================
// 12. MANEJO CENTRALIZADO DE ERRORES
// ==========================================

app.use(manejarErrores);


// ==========================================
// 13. CONECTAR A MONGODB E INICIAR SERVIDOR
// ==========================================

async function iniciarServidor() {
    try {
        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET no está configurado en .env');
        }

        await mongoose.connect(process.env.MONGODB_URI);

        console.log('¡Conexión exitosa con MongoDB Atlas!');

        const PORT = process.env.PORT || 3000;

        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Error al iniciar el servidor:', error.message);
        process.exit(1);
    }
}

iniciarServidor();