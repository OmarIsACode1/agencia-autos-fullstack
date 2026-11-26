// ==========================================
// 1. CONFIGURACIÓN Y ELEMENTOS DEL DOM
// ==========================================

const API_URL = '/api';

const seccionLogin = document.getElementById('seccion-login');
const seccionApp = document.getElementById('seccion-app');
const btnAcceso = document.getElementById('btn-logout');

let rolUsuario = null;
let vehiculosActuales = [];

// ==========================================
// 2. OBTENER LOS DATOS DEL TOKEN
// ==========================================

function obtenerDatosToken() {
    const token = localStorage.getItem('token');

    if (!token) return null;

    try {
        const parteToken = token.split('.')[1]
            .replace(/-/g, '+')
            .replace(/_/g, '/');

        const contenido = JSON.parse(atob(parteToken));

        // Comprobar si el token ya expiró.
        if (contenido.exp && contenido.exp * 1000 < Date.now()) {
            localStorage.removeItem('token');
            return null;
        }

        return contenido;

    } catch (error) {
        localStorage.removeItem('token');
        return null;
    }
}

// ==========================================
// 3. ACTUALIZAR LA INTERFAZ SEGÚN LA SESIÓN
// ==========================================

function actualizarInterfaz() {
    const datosUsuario = obtenerDatosToken();
    rolUsuario = datosUsuario ? datosUsuario.rol : null;

    // El inventario solo se muestra con una sesión activa.
    seccionApp.hidden = !datosUsuario;

    btnAcceso.textContent = datosUsuario
        ? 'Cerrar sesión'
        : 'Iniciar sesión o registrarse';

    const formularioAdmin = document.getElementById('formulario-admin');
    formularioAdmin.hidden = rolUsuario !== 'admin';
}

// ==========================================
// 4. ABRIR O CERRAR SESIÓN
// ==========================================

btnAcceso.addEventListener('click', () => {
    const datosUsuario = obtenerDatosToken();

    if (datosUsuario) {
        localStorage.removeItem('token');
        seccionLogin.hidden = false;
        actualizarInterfaz();
        document.getElementById('lista-vehiculos').replaceChildren();
        
        alert('Has cerrado sesión correctamente.');
    } else {
        seccionLogin.hidden = false;
    }
});

document.getElementById('btn-cancelar-login')
    .addEventListener('click', () => {
        seccionLogin.hidden = true;
    });

// ==========================================
// 5. INICIAR SESIÓN
// ==========================================

document.getElementById('btn-login')
    .addEventListener('click', async () => {

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        if (!email.trim() || !password) {
            alert('Por favor, ingresa tu correo y contraseña.');
            return;
        }

        try {
            const respuesta = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                alert(resultado.mensaje || 'No se pudo iniciar sesión.');
                return;
            }

            localStorage.setItem('token', resultado.token);
            seccionLogin.hidden = true;
            actualizarInterfaz();

            document.getElementById('login-email').value = '';
            document.getElementById('login-password').value = '';

            alert('¡Inicio de sesión exitoso!');

            cargarVehiculos();

        } catch (error) {
            console.error('Error en el login:', error);
            alert('No se pudo conectar con el servidor.');
        }
    });

// ==========================================
// 6. REGISTRAR USUARIO
// ==========================================

document.getElementById('btn-registrar')
    .addEventListener('click', async () => {

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        if (!email.trim() || !password) {
            alert('Ingresa un correo y una contraseña.');
            return;
        }

        try {
            const respuesta = await fetch(`${API_URL}/registro`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                alert(resultado.mensaje || 'No se pudo registrar el usuario.');
                return;
            }

            alert('¡Registro exitoso! Ahora puedes iniciar sesión.');

            document.getElementById('login-password').value = '';

        } catch (error) {
            console.error('Error en el registro:', error);
            alert('No se pudo conectar con el servidor.');
        }
    });

// ==========================================
// 7. CARGAR INVENTARIO
// ==========================================

async function cargarVehiculos() {
    const listaUl = document.getElementById('lista-vehiculos');

    listaUl.textContent = 'Cargando inventario...';

    try {
        const token = localStorage.getItem('token');
        
        if (!token) {
            return;
        }
        
        const respuesta = await fetch(`${API_URL}/vehiculos`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.mensaje || 'Error al cargar vehículos.');
        }

        // El backend ahora devuelve un objeto con vehiculos y paginacion.
        vehiculosActuales = resultado.vehiculos || [];

        listaUl.replaceChildren();

        if (vehiculosActuales.length === 0) {
            const mensaje = document.createElement('li');
            mensaje.textContent = 'Todavía no hay vehículos registrados.';
            listaUl.appendChild(mensaje);
            return;
        }

        vehiculosActuales.forEach(vehiculo => {

            const li = document.createElement('li');

            const informacion = document.createElement('div');

            const titulo = document.createElement('strong');
            titulo.textContent = `${vehiculo.marca} ${vehiculo.modelo}`;

            const detalles = document.createElement('p');
            detalles.textContent =
                `Año: ${vehiculo.anio} | Precio: $${vehiculo.precio} | Estado: ${vehiculo.estado}`;

            informacion.append(titulo, detalles);
            li.appendChild(informacion);

            // Opciones exclusivas para administradores.
            if (rolUsuario === 'admin') {

                const btnEditar = document.createElement('button');
                btnEditar.textContent = 'Editar';
                btnEditar.dataset.accion = 'editar';
                btnEditar.dataset.id = vehiculo._id;

                const btnEliminar = document.createElement('button');
                btnEliminar.textContent = 'Eliminar';
                btnEliminar.dataset.accion = 'eliminar';
                btnEliminar.dataset.id = vehiculo._id;

                li.append(btnEditar, btnEliminar);
            }

            listaUl.appendChild(li);
        });

    } catch (error) {
        console.error('Error al cargar el inventario:', error);

        listaUl.textContent = 'No se pudo cargar el inventario.';
    }
}

// ==========================================
// 8. EDITAR Y ELIMINAR VEHÍCULOS
// ==========================================

document.getElementById('lista-vehiculos')
    .addEventListener('click', async (event) => {

        const boton = event.target.closest('button[data-accion]');

        if (!boton) return;

        const id = boton.dataset.id;
        const accion = boton.dataset.accion;

        if (accion === 'editar') {
            await editarVehiculo(id);
        }

        if (accion === 'eliminar') {
            await eliminarVehiculo(id);
        }
    });

// ==========================================
// 9. EDITAR VEHÍCULO
// ==========================================

async function editarVehiculo(id) {

    const vehiculo = vehiculosActuales.find(
        v => v._id === id
    );

    if (!vehiculo) {
        alert('No se encontró el vehículo.');
        return;
    }

    const marca = prompt('Nueva marca:', vehiculo.marca);
    if (marca === null) return;

    const modelo = prompt('Nuevo modelo:', vehiculo.modelo);
    if (modelo === null) return;

    const anio = prompt('Nuevo año:', vehiculo.anio);
    if (anio === null) return;

    const precio = prompt('Nuevo precio:', vehiculo.precio);
    if (precio === null) return;

    const estado = prompt('Nuevo estado:', vehiculo.estado);
    if (estado === null) return;

    if (!marca.trim() || !modelo.trim() || !anio.trim() || !precio.trim()) {
        alert('Todos los campos son obligatorios.');
        return;
    }

    const vehiculoActualizado = {
        marca: marca.trim(),
        modelo: modelo.trim(),
        anio: Number(anio),
        precio: Number(precio),
        estado
    };

    const token = localStorage.getItem('token');

    try {
        const respuesta = await fetch(`${API_URL}/vehiculos/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(vehiculoActualizado)
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            alert(resultado.mensaje || 'No se pudo actualizar el vehículo.');
            return;
        }

        alert('¡Vehículo actualizado correctamente!');

        cargarVehiculos();

    } catch (error) {
        console.error('Error al editar vehículo:', error);
        alert('No se pudo conectar con el servidor.');
    }
}

// ==========================================
// 10. AGREGAR VEHÍCULO
// ==========================================

document.getElementById('btn-guardar')
    .addEventListener('click', async () => {

        const marca = document.getElementById('marca').value;
        const modelo = document.getElementById('modelo').value;
        const anio = document.getElementById('anio').value;
        const precio = document.getElementById('precio').value;
        const estado = document.getElementById('estado').value;

        if (!marca.trim() || !modelo.trim() || !anio || !precio || !estado) {
            alert('Por favor, completa todos los campos.');
            return;
        }

        const nuevoVehiculo = {
            marca: marca.trim(),
            modelo: modelo.trim(),
            anio: Number(anio),
            precio: Number(precio),
            estado
        };

        const token = localStorage.getItem('token');

        try {
            const respuesta = await fetch(`${API_URL}/vehiculos`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(nuevoVehiculo)
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                alert(resultado.mensaje || 'No se pudo registrar el vehículo.');
                return;
            }

            alert('¡Vehículo registrado con éxito!');

            document.getElementById('marca').value = '';
            document.getElementById('modelo').value = '';
            document.getElementById('anio').value = '';
            document.getElementById('precio').value = '';
            document.getElementById('estado').value = '';

            cargarVehiculos();

        } catch (error) {
            console.error('Error al guardar vehículo:', error);
            alert('No se pudo conectar con el servidor.');
        }
    });

// ==========================================
// 11. ELIMINAR VEHÍCULO
// ==========================================

async function eliminarVehiculo(id) {

    if (!confirm('¿Estás seguro de que deseas eliminar este vehículo?')) {
        return;
    }

    const token = localStorage.getItem('token');

    try {
        const respuesta = await fetch(`${API_URL}/vehiculos/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            alert(resultado.mensaje || 'No se pudo eliminar el vehículo.');
            return;
        }

        alert('Vehículo eliminado correctamente.');

        cargarVehiculos();

    } catch (error) {
        console.error('Error al eliminar vehículo:', error);
        alert('No se pudo conectar con el servidor.');
    }
}

// ==========================================
// 12. INICIALIZAR APLICACIÓN
// ==========================================

actualizarInterfaz();
cargarVehiculos();