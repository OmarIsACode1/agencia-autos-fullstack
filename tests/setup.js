const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const os = require('node:os');

let mongoServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        // El adaptador explícito evita el import dinámico del driver dentro de Jest.
        runtimeAdapters: { os },
        serverSelectionTimeoutMS: 3000
    });
    await Promise.all(Object.values(mongoose.models).map(modelo => modelo.init()));
}, 60000);

afterEach(async () => {
    if (mongoose.connection.readyState !== 1) return;

    const colecciones = mongoose.connection.collections;

    for (const nombre of Object.keys(colecciones)) {
        await colecciones[nombre].deleteMany({});
    }
});

afterAll(async () => {
    try {
        await mongoose.disconnect();
    } finally {
        await mongoServer?.stop();
    }
}, 15000);
