# SimplyAwesome

SimplyAwesome es una agencia de autos con inventario autenticado. Los clientes consultan el catálogo y los administradores también registran, editan y eliminan vehículos. El inventario conserva los precios en pesos mexicanos. La interfaz puede mostrar su equivalente de referencia en USD, EUR o CAD.

## Levantar el proyecto

Requiere Node.js 24 o superior, npm y una conexión a MongoDB Atlas para ejecutar la aplicación. Define estas variables en el entorno del servidor o en tu archivo `.env` local.

| Variable | Uso |
| --- | --- |
| `MONGODB_URI` | URI de MongoDB Atlas con el nombre de la base de datos. |
| `JWT_SECRET` | Secreto del servidor para firmar y verificar JWT HS256. |
| `PORT` | Puerto de Express, con valor local predeterminado de `3000`. Render proporciona este valor. |

```bash
npm ci
npm test
npm run build
npm start
```

Abre `http://localhost:3000`. Para desarrollar la interfaz, ejecuta `npm start` y, en otra terminal, `npm run dev`. Abre la URL que imprime Vite. Su proxy espera la API local en el puerto `3000`.

## Arquitectura y permisos

- `app.js` configura Express y exporta la app para Supertest. `server.js` configura el entorno, conecta Mongoose y abre el puerto HTTP.
- `middleware/` verifica JWT, asigna permisos por rol, valida entradas protegidas y normaliza los errores. `models/` contiene los esquemas de Mongoose.
- `client/src/` contiene los componentes y las rutas de React. `npm run build` genera `dist/`, que Express sirve en el mismo origen que `/api`.
- `services/monedas.js` consulta Frankfurter v2 desde Node con `fetch`. Valida código, tasa y fecha, limita la espera a cuatro segundos y reutiliza tasas durante 15 minutos por proceso. El frontend multiplica el precio original por la tasa y muestra la fecha de referencia. Si el proveedor falla, el precio original sigue disponible. [Documentación de Frankfurter](https://frankfurter.dev/)

El registro público siempre asigna el rol `cliente`. Las cuentas `admin` deben estar aprovisionadas por una persona con acceso autorizado a Atlas. Los permisos de un token corresponden al rol que tenía la cuenta cuando inició sesión. Un cambio de rol se refleja al emitir un token nuevo. Los tokens duran una hora y React los guarda en el `sessionStorage` de la pestaña. La recarga comprueba el token en el servidor. Al vencer la sesión, recibir un `401` de una ruta protegida o cerrar sesión se retira el token de la pestaña.

| Permiso | Cliente | Admin |
| --- | --- | --- |
| Consultar inventario y detalle | Sí | Sí |
| Consultar tasas de referencia | Sí | Sí |
| Crear, editar y eliminar vehículos | | Sí |

## API y navegación

Las rutas protegidas reciben `Authorization: Bearer <token>`. Registro, login, creación y edición aceptan cuerpos JSON. Los errores tienen un campo `mensaje` y, para errores de validación de Mongoose, pueden incluir `errores`.

| Método y ruta | Acceso | Resultado |
| --- | --- | --- |
| `GET /api` | Público | Identificación del servicio. |
| `GET /api/salud` | Público | `200` si Mongoose está conectado, `503` si se desconecta. |
| `POST /api/registro` | Público | Crea una cuenta a partir de `email` y `password`. |
| `POST /api/login` | Público | Devuelve JWT y datos de la cuenta. |
| `GET /api/sesion` | Autenticado | Devuelve cuenta y vencimiento validado. |
| `GET /api/vehiculos` | Autenticado | Inventario filtrado y metadatos de paginación. |
| `GET /api/vehiculos/:id` | Autenticado | Detalle de un vehículo. |
| `POST /api/vehiculos` | Admin | Crea un vehículo. |
| `PUT /api/vehiculos/:id` | Admin | Actualiza marca, modelo, año, precio y estado. |
| `DELETE /api/vehiculos/:id` | Admin | Elimina un vehículo. |
| `GET /api/monedas/:moneda` | Autenticado | Tasa desde MXN, código de destino y fecha. Puede devolver `502` o `504` por fallos del proveedor. |

Por ejemplo, `GET /api/vehiculos?buscar=Corolla&estado=Disponible&minPrecio=150000&maxPrecio=350000&pagina=2&limite=5` busca el texto en marca o modelo, aplica los filtros y omite cinco resultados para obtener la segunda página. La respuesta devuelve `vehiculos` y `paginacion` con `pagina`, `limite`, `total` y `totalPaginas`. También se pueden filtrar `marca` y `modelo` por separado. La API usa páginas de 10 por defecto y limita cada página a 50.

React Router usa `/login`, `/registro`, `/vehiculos`, `/vehiculos/:id`, `/vehiculos/nuevo` y `/vehiculos/:id/editar`. Los segmentos `:id` se leen con `useParams`. Las rutas anidadas verifican la sesión y el rol antes de mostrar los formularios. Express devuelve el documento de React para enlaces directos y recargas del navegador. [Rutas declarativas de React Router](https://reactrouter.com/start/declarative/routing)

## Pruebas y depuración

```bash
npm test -- --detectOpenHandles
npm run test:watch
npm run debug
```

Jest y Supertest cubren registro, login, roles, expiración del JWT, CRUD, búsqueda, límites de paginación y respuestas inválidas o tardías del proveedor. Las pruebas usan una base desechable de `mongodb-memory-server`, conexiones a localhost y respuestas simuladas de Frankfurter. En la primera ejecución, el entorno necesita acceso a la descarga del binario de MongoDB si aún no está en caché.

El timeout original ocurría mientras Mongoose intentaba completar el saludo inicial con MongoDB bajo Jest. La configuración de pruebas proporciona al driver el adaptador `node:os`, limita el tiempo de selección del servidor y detiene la instancia temporal también si falla la conexión. `npm run debug` abre Node Inspector en `127.0.0.1:9229`. Puedes conectar el depurador y poner puntos de interrupción en los validadores o en el manejador de errores.

## Docker y Render

Para probar la imagen con una base de desarrollo, define tus variables de entorno localmente y ejecuta lo siguiente.

```bash
docker build -t simplyawesome .
docker run --rm -p 3000:3000 --env-file .env simplyawesome
```

El Dockerfile compila React y lo copia a una imagen de ejecución de Node. El contenedor ejecuta Express con un usuario sin privilegios y carga las credenciales al arrancar. El contexto de Docker excluye los archivos `.env`.

1. Una vez publicada la revisión que quieras desplegar, crea un Blueprint en Render y vincula esa rama. `render.yaml` define un servicio web Docker y configura `/api/salud` como chequeo. [Blueprints en Render](https://render.com/docs/infrastructure-as-code)
2. Introduce `MONGODB_URI` desde el panel de Render. El Blueprint genera `JWT_SECRET`. En la lista de acceso de red de Atlas, habilita los rangos de salida del servicio de Render según corresponda. [Rangos de salida de Render](https://render.com/docs/outbound-ip-addresses)
3. Comprueba que el despliegue está activo. Abre `/api/salud`, inicia sesión en la URL pública, recarga una ruta de detalle y selecciona una moneda extranjera para verificar el flujo integrado.
