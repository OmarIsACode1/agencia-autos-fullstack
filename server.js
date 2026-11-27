const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ quiet: true });
const app = require('./app');

async function iniciarServidor() {
    for (const nombre of ['MONGODB_URI', 'JWT_SECRET']) {
        if (!process.env[nombre]) {
            console.error(`Falta la variable de entorno ${nombre}.`);
            process.exitCode = 1;
            return;
        }
    }

    const puerto = Number(process.env.PORT ?? 3000);
    if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
        console.error('PORT debe ser un entero entre 1 y 65535.');
        process.exitCode = 1;
        return;
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });

        const servidor = app.listen(puerto, '0.0.0.0', async (error) => {
            if (error) {
                console.error('No se pudo abrir el puerto HTTP.', error.code ?? error.name);
                process.exitCode = 1;
                await mongoose.disconnect();
                return;
            }
            console.log(`SimplyAwesome escucha en el puerto ${puerto}.`);
        });

        function cerrarServidor() {
            servidor.close(async () => {
                await mongoose.disconnect();
            });
        }

        process.once('SIGINT', cerrarServidor);
        process.once('SIGTERM', cerrarServidor);
    } catch (error) {
        console.error('No se pudo iniciar el servicio.', error.name, error.code ?? '');
        process.exitCode = 1;
        await mongoose.disconnect();
    }
}

iniciarServidor();
