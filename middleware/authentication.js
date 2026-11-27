const jwt = require('jsonwebtoken');

const permisosPorRol = new Map([
    ['cliente', ['inventario:leer', 'monedas:leer']],
    ['admin', ['inventario:leer', 'inventario:editar', 'monedas:leer']]
]);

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
        const datosUsuario = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

        if (!datosUsuario?.id || !Number.isFinite(datosUsuario.exp) || !permisosPorRol.has(datosUsuario.rol)) {
            return res.status(401).json({ mensaje: 'El token no contiene una sesión válida.' });
        }

        req.usuario = datosUsuario;

        next();
    } catch (error) {
        return res.status(401).json({
            mensaje: 'El token es inválido o ha expirado.'
        });
    }
}

function exigirPermiso(permiso) {
    return (req, res, next) => {
        if (!permisosPorRol.get(req.usuario?.rol)?.includes(permiso)) {
            return res.status(403).json({
                mensaje: 'No tienes permisos para realizar esta acción.'
            });
        }

        next();
    };
}

module.exports = {
    verificarToken,
    exigirPermiso
};
