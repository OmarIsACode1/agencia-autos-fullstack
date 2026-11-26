const mongoose = require('mongoose');

// Definir la estructura de los vehículos
const vehiculoSchema = new mongoose.Schema({
    marca: {
        type: String,
        required: [true, 'La marca es obligatoria'],
        trim: true,
        maxlength: 50
    },

    modelo: {
        type: String,
        required: [true, 'El modelo es obligatorio'],
        trim: true,
        maxlength: 80
    },

    anio: {
        type: Number,
        required: true,
        min: 1950,
        max: 2100,
        validate: {
            validator: Number.isInteger,
            message: 'El año debe ser un número entero'
        }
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
}, {
    timestamps: true
});

// Crear el modelo
module.exports = mongoose.model('Vehiculo', vehiculoSchema);