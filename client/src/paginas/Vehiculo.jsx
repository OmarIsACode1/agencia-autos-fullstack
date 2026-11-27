import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Precio } from '../moneda.jsx';
import { usarSesion } from '../sesion.jsx';
import { estados } from './Inventario.jsx';

function usarDetalle(id) {
    const { api } = usarSesion();
    const [resultado, setResultado] = useState(null);
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        const controlador = new AbortController();
        api(`/vehiculos/${encodeURIComponent(id)}`, { signal: controlador.signal })
            .then(({ vehiculo }) => {
                if (!controlador.signal.aborted) setResultado({ id, intento, vehiculo });
            })
            .catch(error => {
                if (!controlador.signal.aborted) setResultado({ id, intento, error });
            });
        return () => controlador.abort();
    }, [api, id, intento]);

    const actual = resultado?.id === id && resultado.intento === intento ? resultado : null;
    return { actual, reintentar: () => setIntento(valor => valor + 1) };
}

function EstadoDetalle({ actual, reintentar }) {
    if (!actual) return <p role="status">Cargando vehículo…</p>;
    return <div className="aviso error" role="alert">
        <p>{actual.error.message}</p>
        {![400, 404].includes(actual.error.status) && <button className="enlace-boton" onClick={reintentar}>Reintentar</button>}
        <Link to="/vehiculos">Volver al inventario</Link>
    </div>;
}

export function DetalleVehiculo() {
    const { id } = useParams();
    const { state } = useLocation();
    const navigate = useNavigate();
    const { api, usuario } = usarSesion();
    const { actual, reintentar } = usarDetalle(id);
    const [borrando, setBorrando] = useState(false);
    const [error, setError] = useState('');

    if (!actual?.vehiculo) return <EstadoDetalle actual={actual} reintentar={reintentar} />;

    const { vehiculo } = actual;
    const titulo = `${vehiculo.marca} ${vehiculo.modelo}`;
    const regreso = state?.regreso ?? '/vehiculos';

    async function eliminar() {
        if (!window.confirm(`¿Eliminar ${titulo} del inventario?`)) return;
        setBorrando(true);
        setError('');
        try {
            await api(`/vehiculos/${vehiculo._id}`, { method: 'DELETE' });
            navigate(regreso, { replace: true });
        } catch (fallo) {
            setError(fallo.message);
            setBorrando(false);
        }
    }

    return (
        <>
            <Link className="volver" to={regreso}>← Volver al inventario</Link>
            <article className="detalle">
                <div className="titulo-pagina">
                    <div><h1>{titulo}</h1><p>Año {vehiculo.anio}</p></div>
                    <span className="estado" data-estado={vehiculo.estado}>{vehiculo.estado}</span>
                </div>
                <Precio valor={vehiculo.precio} />
                {usuario.rol === 'admin' && <div className="acciones">
                    <Link className="boton secundario" to={`/vehiculos/${vehiculo._id}/editar`} state={{ regreso }}>Editar</Link>
                    <button className="boton peligro" onClick={eliminar} disabled={borrando}>{borrando ? 'Eliminando…' : 'Eliminar'}</button>
                </div>}
                {error && <p role="alert" className="aviso error">{error}</p>}
            </article>
        </>
    );
}

export function EditarVehiculo() {
    const { id } = useParams();
    const { actual, reintentar } = usarDetalle(id);
    if (!actual?.vehiculo) return <EstadoDetalle actual={actual} reintentar={reintentar} />;
    return <FormularioVehiculo key={id} vehiculo={actual.vehiculo} />;
}

export function FormularioVehiculo({ vehiculo }) {
    const { api } = usarSesion();
    const { state } = useLocation();
    const navigate = useNavigate();
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');
    const detalle = vehiculo ? `/vehiculos/${vehiculo._id}` : '/vehiculos';

    async function guardar(event) {
        event.preventDefault();
        const valores = Object.fromEntries(new FormData(event.currentTarget));
        const datos = { ...valores, anio: Number(valores.anio), precio: Number(valores.precio) };
        setGuardando(true);
        setError('');
        try {
            const resultado = await api(detalle, { method: vehiculo ? 'PUT' : 'POST', datos });
            navigate(`/vehiculos/${resultado.vehiculo._id}`, { replace: true, state });
        } catch (fallo) {
            setError(fallo.message);
            setGuardando(false);
        }
    }

    return (
        <section className="editor">
            <h1>{vehiculo ? 'Editar vehículo' : 'Agregar vehículo'}</h1>
            <form className="formulario" onSubmit={guardar}>
                <div className="campos-vehiculo">
                    <label>Marca<input name="marca" maxLength={50} defaultValue={vehiculo?.marca} required /></label>
                    <label>Modelo<input name="modelo" maxLength={80} defaultValue={vehiculo?.modelo} required /></label>
                    <label>Año<input name="anio" type="number" min="1950" max="2100" step="1" defaultValue={vehiculo?.anio} required /></label>
                    <label>Precio (MXN)<input name="precio" type="number" min="0" step="0.01" defaultValue={vehiculo?.precio} required /></label>
                    <label>Estado<select name="estado" defaultValue={vehiculo?.estado ?? estados[0]}>
                        {estados.map(estado => <option key={estado}>{estado}</option>)}
                    </select></label>
                </div>
                {error && <p className="aviso error" role="alert">{error}</p>}
                <div className="acciones">
                    <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar vehículo'}</button>
                    <Link className="boton secundario" to={detalle} state={state}>Cancelar</Link>
                </div>
            </form>
        </section>
    );
}
