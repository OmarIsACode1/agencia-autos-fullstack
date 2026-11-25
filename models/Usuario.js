const mongoose = require('mongoose');

// Definir la estructura de los usuarios
const usuarioSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    password: {
        type: String,
        required: true
    },

    rol: {
        type: String,
        enum: ['admin', 'cliente'],
        default: 'cliente'
    }
});

// Crear el modelo
const Usuario = mongoose.model('Usuario', usuarioSchema);

module.exports = Usuario;