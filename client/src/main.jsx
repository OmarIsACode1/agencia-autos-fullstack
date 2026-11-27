import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ProveedorSesion, usarSesion } from './sesion.jsx';
import { Acceso } from './paginas/Acceso.jsx';
import { Inventario } from './paginas/Inventario.jsx';
import { DetalleVehiculo, EditarVehiculo, FormularioVehiculo } from './paginas/Vehiculo.jsx';
import { PanelMoneda } from './moneda.jsx';
import './styles.css';

function Navegacion() {
    const { usuario, cerrarSesion } = usarSesion();

    return (
        <>
            <header className="barra-principal">
                <div className="contenedor cabecera">
                    <Link className="marca" to="/" aria-label="SimplyAwesome, inicio">
                        <span aria-hidden="true" />SimplyAwesome
                    </Link>
                    <nav aria-label="Navegación principal">
                        {usuario ? <>
                            <NavLink to="/vehiculos">Inventario</NavLink>
                            <button onClick={() => cerrarSesion()}>Cerrar sesión</button>
                        </> : <>
                            <NavLink to="/login">Iniciar sesión</NavLink>
                            <NavLink to="/registro">Crear cuenta</NavLink>
                        </>}
                    </nav>
                </div>
            </header>
            <main className="contenedor contenido"><Outlet /></main>
        </>
    );
}

function SesionRequerida() {
    const { usuario, validando, error } = usarSesion();
    const { pathname, search } = useLocation();
    if (validando) return <p role="status">Comprobando sesión…</p>;
    if (error) return <div className="aviso" role="alert">
        <p>{error}</p>
        <button className="boton secundario" onClick={() => window.location.reload()}>Reintentar</button>
    </div>;
    if (!usuario) return <Navigate to="/login" state={{ destino: pathname + search }} replace />;
    return <PanelMoneda><Outlet /></PanelMoneda>;
}

function Administracion() {
    const { usuario } = usarSesion();
    if (usuario.rol === 'admin') return <Outlet />;
    return <div className="aviso"><h1>Acceso restringido</h1><Link to="/vehiculos">Volver al inventario</Link></div>;
}

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <BrowserRouter>
            <ProveedorSesion>
                <Routes>
                    <Route element={<Navegacion />}>
                        <Route index element={<Navigate to="/vehiculos" replace />} />
                        <Route path="login" element={<Acceso key="login" />} />
                        <Route path="registro" element={<Acceso key="registro" registro />} />
                        <Route element={<SesionRequerida />}>
                            <Route path="vehiculos" element={<Inventario />} />
                            <Route path="vehiculos/:id" element={<DetalleVehiculo />} />
                            <Route element={<Administracion />}>
                                <Route path="vehiculos/nuevo" element={<FormularioVehiculo />} />
                                <Route path="vehiculos/:id/editar" element={<EditarVehiculo />} />
                            </Route>
                        </Route>
                        <Route path="*" element={<div className="aviso"><h1>Página no encontrada</h1><Link to="/">Volver al inicio</Link></div>} />
                    </Route>
                </Routes>
            </ProveedorSesion>
        </BrowserRouter>
    </StrictMode>
);
