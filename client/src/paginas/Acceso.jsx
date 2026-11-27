import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { peticion } from '../api.js';
import { usarSesion } from '../sesion.jsx';

export function Acceso({ registro = false }) {
    const { usuario, iniciarSesion, validando, error: errorSesion, cerrarSesion } = usarSesion();
    const { state } = useLocation();
    const navigate = useNavigate();
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState('');

    if (validando) return <p role="status">Comprobando sesión…</p>;
    if (usuario) return <Navigate to={state?.destino ?? '/vehiculos'} replace />;

    async function enviar(event) {
        event.preventDefault();
        const datos = Object.fromEntries(new FormData(event.currentTarget));
        setError('');
        setCargando(true);
        try {
            if (registro) {
                await peticion('/registro', { method: 'POST', datos });
                navigate('/login', { replace: true, state: { destino: state?.destino, registrada: true } });
            } else {
                await iniciarSesion(datos);
            }
        } catch (fallo) {
            setError(fallo.message);
        } finally {
            setCargando(false);
        }
    }

    return (
        <section className="panel-acceso">
            <div className={registro ? 'acceso-intro' : 'acceso-intro acceso-intro-login'}>
                <h1>{registro ? 'Crea tu cuenta' : 'Accede al inventario'}</h1>
                <p>Explora el catálogo y consulta los precios de los vehículos en distintas monedas.</p>
            </div>
            <form className="formulario acceso-form" onSubmit={enviar}>
                <h2>{registro ? 'Registro' : 'Iniciar sesión'}</h2>
                {state?.registrada && <p className="aviso exito" role="status">Tu cuenta ya está lista. Inicia sesión para continuar.</p>}
                {errorSesion && <div className="aviso" role="status">
                    <p>{errorSesion}</p>
                    <button type="button" className="enlace-boton" onClick={() => { cerrarSesion(); window.location.reload(); }}>Restablecer sesión</button>
                </div>}
                {error && <p className="aviso error" role="alert">{error}</p>}
                <label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={120} /></label>
                <label>Contraseña
                    <input name="password" type="password" required minLength={registro ? 8 : undefined}
                        autoComplete={registro ? 'new-password' : 'current-password'} />
                </label>
                <button className="boton" disabled={cargando}>{cargando ? 'Enviando…' : registro ? 'Crear cuenta' : 'Iniciar sesión'}</button>
                <Link to={registro ? '/login' : '/registro'} state={{ destino: state?.destino }}>
                    {registro ? 'Ya tengo una cuenta' : 'Crear una cuenta'}
                </Link>
            </form>
        </section>
    );
}
