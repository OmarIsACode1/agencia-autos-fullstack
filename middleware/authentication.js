const jwt = require('jsonwebtoken');

// Verifica que el usuario haya iniciado sesión.
function verificarToken(req, res, next) {
    const encabezado = req.headers.authorization;

    if (!encabezado || !encabezado.startsWith('Bearer ')) {
        return res.status(401).json({
            mensaje: 'Debes iniciar sesión para realizar esta acción.'
        });
    }

    if (!process.env.JWT_SECRET) {
        const error = new Error('JWT_SECRET no está configurado.');
        error.status = 500;
        return next(error);
    }

    const token = encabezado.split(' ')[1];

    try {
        const datosUsuario = jwt.verify(token, process.env.JWT_SECRET);

        req.usuario = datosUsuario;

        next();
    } catch (error) {
        return res.status(401).json({
            mensaje: 'El token es inválido o ha expirado.'
        });
    }
}

// Comprueba que el usuario tenga el rol de administrador.
function verificarAdmin(req, res, next) {
    if (!req.usuario || req.usuario.rol !== 'admin') {
        return res.status(403).json({
            mensaje: 'No tienes permisos para realizar esta acción.'
        });
    }

    next();
}

module.exports = {
    verificarToken,
    verificarAdmin
};