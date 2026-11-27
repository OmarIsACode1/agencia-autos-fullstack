const monedas = ['MXN', 'USD', 'EUR', 'CAD'];
const cache = new Map();
const vigenciaMs = 15 * 60 * 1000;

function errorProveedor(status, mensaje) {
    return Object.assign(new Error(mensaje), { status });
}

async function consultarTasa(moneda) {
    const signal = AbortSignal.timeout(4000);
    let datos;
    try {
        const respuesta = await fetch(`https://api.frankfurter.dev/v2/rate/MXN/${moneda}`, { signal });
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        datos = await respuesta.json();
    } catch (error) {
        if (signal.aborted || error.name === 'TimeoutError') {
            throw errorProveedor(504, 'El proveedor de monedas tardó demasiado en responder.');
        }
        throw errorProveedor(502, 'El proveedor de monedas no está disponible.');
    }

    if (datos?.base !== 'MXN' || datos.quote !== moneda ||
        !Number.isFinite(datos.rate) || datos.rate <= 0 ||
        typeof datos.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datos.date)) {
        throw errorProveedor(502, 'El proveedor devolvió una tasa no válida.');
    }

    return { base: 'MXN', moneda, tasa: datos.rate, fecha: datos.date };
}

async function obtenerTasa(moneda) {
    if (moneda === 'MXN') return { base: 'MXN', moneda, tasa: 1, fecha: null };

    const guardada = cache.get(moneda);
    if (guardada && guardada.vence > Date.now()) return guardada.resultado;

    const resultado = consultarTasa(moneda).catch(error => {
        cache.delete(moneda);
        throw error;
    });
    cache.set(moneda, { resultado, vence: Date.now() + vigenciaMs });
    return resultado;
}

module.exports = { monedas, obtenerTasa };
