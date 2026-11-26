function manejarErrores(err, req, res, next) {
    console.error(err);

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

    res.status(status).json({
        mensaje: status === 500
            ? 'Ocurrió un error interno en el servidor.'
            : err.message
    });
}

module.exports = manejarErrores;