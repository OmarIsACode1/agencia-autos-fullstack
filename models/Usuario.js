const mongoose = require('mongoose');

// Definir la estructura de los usuarios
const usuarioSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [true, 'El correo es obligatorio'],
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 120
    },

    password: {
        type: String,
        required: [true, 'La contraseña es obligatoria']
    },

    rol: {
        type: String,
        enum: ['admin', 'cliente'],
        default: 'cliente'
    }
}, {
    timestamps: true
});

// Crear el modelo
module.exports = mongoose.model('Usuario', usuarioSchema);