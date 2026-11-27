import { createContext, useContext, useEffect, useState } from 'react';
import { usarSesion } from './sesion.jsx';

const ContextoPrecio = createContext(null);
const opciones = ['MXN', 'USD', 'EUR', 'CAD'];
const formatos = Object.fromEntries(opciones.map(moneda => [
    moneda, new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda, currencyDisplay: 'code' })
]));

export function formatoMXN(precio) {
    return formatos.MXN.format(precio);
}

export function PanelMoneda({ children }) {
    const { api } = usarSesion();
    const [moneda, setMoneda] = useState('MXN');
    const [resultado, setResultado] = useState(null);
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        if (moneda === 'MXN') return;
        const controlador = new AbortController();
        api(`/monedas/${moneda}`, { signal: controlador.signal })
            .then(tasa => {
                if (!controlador.signal.aborted) setResultado({ moneda, intento, tasa });
            })
            .catch(error => {
                if (!controlador.signal.aborted) setResultado({ moneda, intento, error: error.message });
            });
        return () => controlador.abort();
    }, [api, moneda, intento]);

    const actual = resultado?.moneda === moneda && resultado.intento === intento ? resultado : null;
    const tasa = actual?.tasa;

    return (
        <ContextoPrecio.Provider value={tasa}>
            <div className="barra-moneda">
                <label htmlFor="moneda">Mostrar precios en</label>
                <select id="moneda" value={moneda} onChange={event => {
                    setMoneda(event.target.value);
                    setResultado(null);
                }}>
                    {opciones.map(codigo => <option key={codigo}>{codigo}</option>)}
                </select>
                <span role="status">
                    {moneda !== 'MXN' && !actual && 'Consultando tasa. Los precios siguen en MXN.'}
                    {actual?.error && `${actual.error} Se muestran precios en MXN.`}
                    {tasa && `Tasa de referencia del ${tasa.fecha}`}
                </span>
                {actual?.error && <button className="enlace-boton" onClick={() => setIntento(valor => valor + 1)}>Reintentar</button>}
            </div>
            {children}
        </ContextoPrecio.Provider>
    );
}

export function Precio({ valor }) {
    const tasa = useContext(ContextoPrecio);
    const convertido = tasa ? valor * tasa.tasa : null;
    return (
        <div className="precio">
            <strong>{formatoMXN(valor)}</strong>
            {Number.isFinite(convertido) && <small>≈ {formatos[tasa.moneda].format(convertido)}</small>}
        </div>
    );
}
