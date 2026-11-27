import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { peticion } from './api.js';

const ContextoSesion = createContext(null);
const llave = 'simplyawesome.jwt';

export function ProveedorSesion({ children }) {
    const [sesion, setSesion] = useState(null);
    const [validando, setValidando] = useState(true);
    const [error, setError] = useState('');

    const cerrarSesion = useCallback((tokenEsperado) => {
        if (tokenEsperado && sessionStorage.getItem(llave) !== tokenEsperado) return;
        sessionStorage.removeItem(llave);
        setSesion(null);
    }, []);

    useEffect(() => {
        const controlador = new AbortController();
        const token = sessionStorage.getItem(llave);
        if (!token) {
            setValidando(false);
            return;
        }

        peticion('/sesion', { token, signal: controlador.signal })
            .then(datos => {
                if (!controlador.signal.aborted) setSesion({ ...datos, token });
            })
            .catch(fallo => {
                if (controlador.signal.aborted) return;
                if (fallo.status === 401) cerrarSesion(token);
                else setError(fallo.message);
            })
            .finally(() => {
                if (!controlador.signal.aborted) setValidando(false);
            });

        return () => controlador.abort();
    }, [cerrarSesion]);

    useEffect(() => {
        if (!sesion) return;
        const tiempo = Math.max(0, sesion.expiraEn * 1000 - Date.now());
        const temporizador = setTimeout(() => cerrarSesion(sesion.token), tiempo);
        return () => clearTimeout(temporizador);
    }, [sesion, cerrarSesion]);

    async function iniciarSesion(datos) {
        const { token } = await peticion('/login', { method: 'POST', datos });
        const verificada = await peticion('/sesion', { token });
        sessionStorage.setItem(llave, token);
        setError('');
        setSesion({ ...verificada, token });
    }

    const token = sesion?.token;
    const api = useCallback(async (ruta, opciones) => {
        try {
            return await peticion(ruta, { ...opciones, token });
        } catch (fallo) {
            if (fallo.status === 401 && token) cerrarSesion(token);
            throw fallo;
        }
    }, [token, cerrarSesion]);

    return (
        <ContextoSesion.Provider value={{ usuario: sesion?.usuario, validando, error, iniciarSesion, cerrarSesion, api }}>
            {children}
        </ContextoSesion.Provider>
    );
}

export function usarSesion() {
    return useContext(ContextoSesion);
}
