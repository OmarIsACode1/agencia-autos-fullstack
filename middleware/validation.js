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

function validarConsultaVehiculos(req, res, next) {
    const { marca, modelo, estado, buscar, minPrecio, maxPrecio, pagina, limite } = req.query;

    const estadosPermitidos = [
        'Disponible',
        'Vendido',
        'En reparación'
    ];

    // Validar textos
    const textos = { marca, modelo, buscar };

    for (const [campo, valor] of Object.entries(textos)) {
        if (valor !== undefined) {
            if (
                typeof valor !== 'string' ||
                !valor.trim() ||
                valor.length > 100
            ) {
                return res.status(400).json({
                    mensaje: `El parámetro ${campo} no es válido.`
                });
            }
        }
    }

    // Validar estado
    if (estado !== undefined && !estadosPermitidos.includes(estado)) {
        return res.status(400).json({
            mensaje: 'El estado seleccionado no es válido.'
        });
    }

    // Validar precios
    for (const [campo, valor] of Object.entries({ minPrecio, maxPrecio })) {
        if (valor !== undefined) {
            if (
                typeof valor !== 'string' ||
                !/^\d+(\.\d{1,2})?$/.test(valor) ||
                !Number.isFinite(Number(valor))
            ) {
                return res.status(400).json({
                    mensaje: `El parámetro ${campo} debe ser un precio válido.`
                });
            }
        }
    }

    if (
        minPrecio !== undefined &&
        maxPrecio !== undefined &&
        Number(minPrecio) > Number(maxPrecio)
    ) {
        return res.status(400).json({
            mensaje: 'El precio mínimo no puede ser mayor que el máximo.'
        });
    }

    // Validar paginación
    for (const [campo, valor] of Object.entries({ pagina, limite })) {
        if (valor !== undefined) {
            if (!/^[1-9]\d*$/.test(valor)) {
                return res.status(400).json({
                    mensaje: `El parámetro ${campo} debe ser un entero positivo.`
                });
            }
        }
    }

    if (pagina !== undefined && Number(pagina) > 1000000) {
        return res.status(400).json({
            mensaje: 'El número de página es demasiado grande.'
        });
    }

    if (limite !== undefined && Number(limite) > 50) {
        return res.status(400).json({
            mensaje: 'El límite máximo es de 50 vehículos por página.'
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
    validarId,
    validarConsultaVehiculos
};