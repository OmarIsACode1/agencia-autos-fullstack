function manejarErrores(err, req, res, next) {
    if (res.headersSent) return next(err);

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ mensaje: 'El cuerpo de la solicitud debe ser JSON válido.' });
    }

    // Error por intentar registrar un correo que ya existe.
    if (err.code === 11000) {
        return res.status(409).json({
            mensaje: 'Ya existe un usuario con ese correo electrónico.'
        });
    }

    // Error de validación generado por Mongoose.
    if (err.name === 'ValidationError') {
        const mensajes = Object.values(err.errors).map(
            error => error.message
        );

        return res.status(400).json({
            mensaje: 'Los datos proporcionados no son válidos.',
            errores: mensajes
        });
    }

    // Error al convertir un ID de MongoDB.
    if (err.name === 'CastError') {
        return res.status(400).json({
            mensaje: 'El identificador o dato proporcionado no es válido.'
        });
    }

    // Error general.
    const status = err.status || 500;

    if (status === 500) console.error('Error de la API', err.name, err.code ?? '');

    res.status(status).json({
        mensaje: status === 500
            ? 'Ocurrió un error interno en el servidor.'
            : err.message
    });
}

module.exports = manejarErrores;
