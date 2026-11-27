export async function peticion(ruta, { token, datos, method = 'GET', signal } = {}) {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (datos !== undefined) headers['Content-Type'] = 'application/json';

    let respuesta;
    try {
        respuesta = await fetch(`/api${ruta}`, {
            method, headers, signal, body: datos === undefined ? undefined : JSON.stringify(datos)
        });
    } catch (error) {
        if (signal?.aborted) throw error;
        throw new Error('No se pudo conectar con el servicio. Intenta de nuevo.');
    }

    const cuerpo = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !cuerpo) {
        throw Object.assign(new Error(cuerpo?.mensaje ?? 'El servicio devolvió una respuesta inesperada.'), {
            status: respuesta.status
        });
    }
    return cuerpo;
}
