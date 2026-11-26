const mongoose = require('mongoose');

// Vlaidar los datos para registrar un usuario.
function validarRegistro(req, res, next) {
    const { email, password } = req.body;

    if(!email || !password) {
        return res.status(400).json({
            mensaje: 'El correo y la contraseña son obligatorios.'
        });
    }

    if (
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            mensaje: 'El correo electrónico no es válido.'
        });
    }

    if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({
            mensaje: 'La contraseña debe tener al menos 8 caracteres.'
        });
    }

    next();
}

// Validar los datos para iniciar sesión.
function validarLogin(req, res, next) {
    const { email, password } = req.body;

    if (
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !email.trim() ||
        !password
    ) {
        return res.status(400).json({
            mensaje: 'Debes proporcionar un correo y una contraseña válidos.'
        });
    }

    next();
}

// Validar los datos de un vehículo.
function validarVehiculo(req, res, next) {
    const { marca, modelo, anio, precio, estado } = req.body;

    const estadosPermitidos = ['Disponible', 'Vendido', 'En reparación'];

    if (
        typeof marca !== 'string' ||
        !marca.trim() ||
        marca.trim().length > 50
    ) {
        return res.status(400).json({
            mensaje: 'La marca es obligatoria y no debe superar 50 caracteres.'
        });
    }

    if (
        typeof modelo !== 'string' ||
        !modelo.trim() ||
        modelo.trim().length > 80
    ) {
        return res.status(400).json({
            mensaje: 'El modelo es obligatorio y no debe superar 80 caracteres.'
        });
    }

    if (
        anio === undefined ||
        !Number.isInteger(Number(anio)) ||
        Number(anio) < 1950 ||
        Number(anio) > 2100
    ) {
        return res.status(400).json({
            mensaje: 'El año debe ser un número entero válido.'
        });
    }

    if (
        (typeof precio !== 'number' && typeof precio !== 'string') ||
        precio === '' ||
        !Number.isFinite(Number(precio)) ||
        Number(precio) < 0
    ) {
        return res.status(400).json({
            mensaje: 'El precio debe ser un número válido mayor o igual a cero.'
        });
    }

    if (!estadosPermitidos.includes(estado)) {
        return res.status(400).json({
            mensaje: 'El estado del vehículo no es válido.'
        });
    }

    next();
}

// Validar que el ID tenga el formato de MongoDB
function validarId(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
            mensaje: 'El identificador del vehículo no es válido.'
        });
    }

    next();
}

module.exports = {
    validarRegistro,
    validarLogin,
    validarVehiculo,
    validarId
};