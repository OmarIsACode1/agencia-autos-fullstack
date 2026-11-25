const mongoose = require('mongoose');

// Definir la estructura de los vehículos
const vehiculoSchema = new mongoose.Schema({
    marca: {
        type: String,
        required: true,
        trim: true
    },

    modelo: {
        type: String,
        required: true
    },

    anio: {
        type: Number,
        required: true
    },

    precio: {
        type: Number,
        required: true,
        min: 0
    },

    estado: {
        type: String,
        required: true,
        enum: ['Disponible', 'Vendido', 'En reparación']
    }
});

// Crear el modelo
const Vehiculo = mongoose.model('Vehiculo', vehiculoSchema);

module.exports = Vehiculo;