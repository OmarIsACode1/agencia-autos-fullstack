import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usarSesion } from '../sesion.jsx';
import { Precio } from '../moneda.jsx';

export const estados = ['Disponible', 'Vendido', 'En reparación'];
const filtros = ['buscar', 'estado', 'minPrecio', 'maxPrecio', 'limite'];

export function Inventario() {
    const { usuario, api } = usarSesion();
    const [consulta, setConsulta] = useSearchParams();
    const parametros = consulta.toString();
    const [resultado, setResultado] = useState(null);
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        const controlador = new AbortController();
        api(`/vehiculos?${parametros}`, { signal: controlador.signal })
            .then(datos => {
                if (!controlador.signal.aborted) setResultado({ parametros, intento, datos });
            })
            .catch(error => {
                if (!controlador.signal.aborted) setResultado({ parametros, intento, error: error.message });
            });
        return () => controlador.abort();
    }, [api, parametros, intento]);

    function aplicar(event) {
        event.preventDefault();
        const datos = new FormData(event.currentTarget);
        const nuevos = new URLSearchParams();
        for (const filtro of filtros) {
            const valor = datos.get(filtro)?.trim();
            if (valor) nuevos.set(filtro, valor);
        }
        setConsulta(nuevos);
    }

    function cambiarPagina(numero) {
        const nuevos = new URLSearchParams(consulta);
        nuevos.set('pagina', numero);
        setConsulta(nuevos);
    }

    const actual = resultado?.parametros === parametros && resultado.intento === intento ? resultado : null;
    const { vehiculos, paginacion } = actual?.datos ?? {};

    return (
        <>
            <div className="titulo-pagina">
                <div><h1>Inventario</h1><p>Encuentra un vehículo por marca, modelo, estado o precio.</p></div>
                {usuario.rol === 'admin' && <Link className="boton" to="/vehiculos/nuevo">Agregar vehículo</Link>}
            </div>

            <form className="filtros" key={parametros} onSubmit={aplicar} aria-label="Filtros del inventario">
                <label className="campo-busqueda">Marca o modelo<input type="search" name="buscar" maxLength={100}
                    defaultValue={consulta.get('buscar') ?? ''} placeholder="Ej. Corolla" /></label>
                <label>Estado<select name="estado" defaultValue={consulta.get('estado') ?? ''}>
                    <option value="">Todos</option>
                    {estados.map(estado => <option key={estado}>{estado}</option>)}
                </select></label>
                <label>Mínimo (MXN)<input name="minPrecio" type="number" min="0" step="0.01" defaultValue={consulta.get('minPrecio') ?? ''} /></label>
                <label>Máximo (MXN)<input name="maxPrecio" type="number" min="0" step="0.01" defaultValue={consulta.get('maxPrecio') ?? ''} /></label>
                <label>Por página<select name="limite" defaultValue={consulta.get('limite') ?? ''}>
                    <option value="">10</option><option>20</option><option>50</option>
                </select></label>
                <div className="acciones-filtros"><button className="boton">Aplicar filtros</button>
                    {parametros && <Link className="enlace-boton" to="/vehiculos">Limpiar</Link>}</div>
            </form>

            {!actual && <p role="status">Cargando inventario…</p>}
            {actual?.error && <div className="aviso error" role="alert"><p>{actual.error}</p>
                <button className="enlace-boton" onClick={() => setIntento(valor => valor + 1)}>Reintentar</button></div>}
            {paginacion && <p className="recuento" role="status">{paginacion.total} {paginacion.total === 1 ? 'vehículo encontrado' : 'vehículos encontrados'}</p>}
            {vehiculos?.length === 0 && <p className="aviso">No hay vehículos en esta página.</p>}
            {vehiculos?.length > 0 && <ul className="inventario">
                {vehiculos.map(vehiculo => <li key={vehiculo._id}>
                    <div><h2>{vehiculo.marca} {vehiculo.modelo}</h2><p>{vehiculo.anio}</p></div>
                    <span className="estado" data-estado={vehiculo.estado}>{vehiculo.estado}</span>
                    <Precio valor={vehiculo.precio} />
                    <Link to={`/vehiculos/${vehiculo._id}`} aria-label={`Ver detalle de ${vehiculo.marca} ${vehiculo.modelo}`}
                        state={{ regreso: `/vehiculos${parametros ? `?${parametros}` : ''}` }}>Ver detalle <span aria-hidden="true">→</span></Link>
                </li>)}
            </ul>}
            {paginacion?.total > 0 && (paginacion.totalPaginas > 1 || paginacion.pagina > 1) && (
                <nav className="paginacion" aria-label="Paginación del inventario">
                    <button className="boton secundario" disabled={paginacion.pagina <= 1}
                        onClick={() => cambiarPagina(Math.min(paginacion.pagina - 1, paginacion.totalPaginas))}>Anterior</button>
                    <span>Página {paginacion.pagina} de {paginacion.totalPaginas}</span>
                    <button className="boton secundario" disabled={paginacion.pagina >= paginacion.totalPaginas}
                        onClick={() => cambiarPagina(paginacion.pagina + 1)}>Siguiente</button>
                </nav>
            )}
        </>
    );
}
