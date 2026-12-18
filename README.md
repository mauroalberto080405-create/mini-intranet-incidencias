# Mini Intranet de Incidencias

[![CI](https://github.com/mauroalberto080405-create/mini-intranet-incidencias/actions/workflows/ci.yml/badge.svg)](https://github.com/mauroalberto080405-create/mini-intranet-incidencias/actions/workflows/ci.yml)

Aplicación web para que los empleados de una empresa registren incidencias internas (por ejemplo, "no funciona la impresora del 2.º piso") y el área de TI les dé seguimiento: asignar responsable, cambiar el estado, comentar y ver un resumen.

Tiene dos partes: una API REST (Express + SQL Server) y una web en Angular, que el mismo servidor sirve en producción.

| Lista (técnica) | Detalle con actividad |
|---|---|
| ![Lista de incidencias](docs/capturas/lista.jpg) | ![Detalle de una incidencia](docs/capturas/detalle.jpg) |
| **Panel de TI** | **Inicio de sesión** |
| ![Panel con totales](docs/capturas/panel.jpg) | ![Inicio de sesión](docs/capturas/login.jpg) |

## Stack

| Capa | Tecnología |
|---|---|
| Servidor | Node.js 22, Express 5, TypeScript (`strict`) |
| Base de datos | SQL Server 2022 en Docker, con procedimientos almacenados |
| Acceso a datos | `mssql` con consultas parametrizadas |
| Validación | `zod` |
| Autenticación | JWT (`jsonwebtoken`) y contraseñas con `bcryptjs` |
| Documentación | OpenAPI 3 y Swagger UI (`swagger-ui-express`) |
| Web | Angular 22 (componentes standalone, signals, `httpResource`) y Angular Material |
| Pruebas | Jest y Supertest contra un SQL Server real; Vitest en la web |
| CI | GitHub Actions |
| Despliegue | Ubuntu y pm2 |

## Arquitectura

```
Petición → logger → express.json → autenticar (JWT) → soloTecnicos* → validate (zod)
         → controller → service → repository → SQL Server

* solo en las rutas que lo necesitan. Cualquier error termina en errorHandler.
```

| Carpeta | Responsabilidad |
|---|---|
| `src/routes` | Une cada URL con su validación y su controller |
| `src/controllers` | HTTP: lee los datos validados y decide el código de respuesta |
| `src/services` | Reglas de negocio |
| `src/repositories` | Consultas SQL y llamadas a procedimientos |
| `src/schemas` | Esquemas zod y los tipos que salen de ellos |
| `src/docs` | Documento OpenAPI, que reutiliza los esquemas zod |
| `src/middlewares` | Logs, autenticación, permisos, validación y manejo central de errores |
| `sql` | Tablas, datos de ejemplo y procedimientos almacenados |
| `src/web.ts` | Sirve la web compilada y devuelve `index.html` en sus rutas |
| `frontend` | La web en Angular (ver abajo) |

### La web (`frontend/`)

| Pantalla | Quién | Qué hace |
|---|---|---|
| Inicio de sesión | Todos | Correo y contraseña; avisa si la sesión caducó |
| Lista | Todos | Filtros por estado, prioridad y responsable, guardados en la URL; paginación. Un empleado solo ve las suyas |
| Detalle | Todos | Datos, actividad (comentarios y cambios de estado) y caja para comentar |
| Nueva incidencia | Todos | Formulario con las mismas reglas que la API |
| Acciones de técnico | Técnicos | En el detalle: cambiar estado, asignar, editar y eliminar con confirmación |
| Panel | Técnicos | Totales por estado y prioridad; cada tarjeta abre la lista filtrada |

- **Sesión:** el token se guarda en `sessionStorage` (se borra al cerrar la pestaña). Un interceptor lo añade a cada petición a `/api`; si la API responde 401, vuelve al inicio de sesión.
- **Permisos:** los guards de Angular y los botones ocultos solo mejoran la experiencia. Quien protege de verdad los datos es la API.
- **Carga diferida:** cada pantalla se descarga al visitarla. La carga inicial pesa unos 94 kB comprimidos.

## Base de datos

```mermaid
erDiagram
    Usuarios ||--o{ Incidencias : "reporta"
    Usuarios |o--o{ Incidencias : "tiene asignadas"
    Usuarios ||--o{ Comentarios : "escribe"
    Incidencias ||--o{ Comentarios : "tiene"

    Usuarios {
        int Id PK
        nvarchar Nombre
        nvarchar Correo UK
        nvarchar Area
        bit EsTecnico
        char PasswordHash "bcrypt"
    }
    Incidencias {
        int Id PK
        nvarchar Titulo
        nvarchar Descripcion
        nvarchar Prioridad "baja, media, alta"
        nvarchar Estado "abierta, en_proceso, resuelta, cerrada"
        int ReportadoPorId FK
        int AsignadoAId FK "puede ser NULL"
        datetime2 FechaCreacion "UTC"
        datetime2 FechaActualizacion "UTC, puede ser NULL"
    }
    Comentarios {
        int Id PK
        int IncidenciaId FK "borrado en cascada"
        int AutorId FK
        nvarchar Texto
        datetime2 Fecha "UTC"
    }
```

**Procedimientos almacenados:**

- `sp_CambiarEstadoIncidencia`: valida el cambio, actualiza la incidencia y agrega un comentario automático, todo en una transacción. Si algo falla, no se guarda nada.
- `sp_ResumenIncidenciasPorEstado`: cuenta las incidencias por estado y por prioridad.

## Cómo ejecutarlo

Necesitas [Node.js 22 o superior](https://nodejs.org) y [Docker](https://www.docker.com).

```bash
git clone https://github.com/mauroalberto080405-create/mini-intranet-incidencias.git
cd mini-intranet-incidencias
npm ci
cp .env.example .env
```

Abre `.env` y:

- Cambia la contraseña de ejemplo. `MSSQL_SA_PASSWORD` y `DB_PASSWORD` deben tener el mismo valor.
- Rellena `JWT_SECRET` con una clave aleatoria. Puedes generarla así:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Después:

```bash
docker compose up -d --wait   # levanta SQL Server y espera a que esté listo
npm run db:reset              # crea la base, las tablas y los datos de ejemplo
npm run dev                   # API en http://localhost:3000
```

Para la web, en otra terminal:

```bash
cd frontend
npm ci
npm start                     # http://localhost:4200
```

`npm start` usa un proxy: las peticiones a `/api` van a `http://localhost:3000` (cámbialo con la variable `API_URL`). Así el navegador ve un solo origen y la API no necesita CORS. Usuarios de prueba: `ana.torres@empresa.test` (técnica) y `carla.diaz@empresa.test` (empleada), con la contraseña de demo `Demo_1234`.

> `npm run db:reset` borra y recrea las tablas: se pierden los datos que hubiera.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo, con recarga automática |
| `npm run build` | Compila la API a `dist/` |
| `npm run web:build` | Compila la web a `frontend/dist/`; desde ese momento `npm start` la sirve en `/` |
| `npm start` | Ejecuta la versión compilada |
| `npm run typecheck` | Revisa los tipos sin compilar |
| `npm test` | Ejecuta las pruebas |
| `npm run db:reset` | Recrea la base con los datos de ejemplo |

## Inicio de sesión y permisos

Todas las rutas necesitan un token, salvo `/api/health` y `/api/auth/login`. El token dura 1 hora.

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"ana.torres@empresa.test","password":"Demo_1234"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0)).token")

curl http://localhost:3000/api/incidencias -H "Authorization: Bearer $TOKEN"
```

Usuarios de ejemplo, todos con la contraseña `Demo_1234` (solo para desarrollo):

| Correo | Rol |
|---|---|
| `ana.torres@empresa.test`, `luis.ramos@empresa.test` | Técnico |
| `carla.diaz@empresa.test`, `jorge.salas@empresa.test`, `rosa.medina@empresa.test` | Empleado |

| Acción | Empleado | Técnico |
|---|---|---|
| Crear una incidencia | Sí | Sí |
| Ver y comentar | Solo las que reportó | Todas |
| Editar, asignar, cambiar el estado y eliminar | No | Sí |
| Ver el resumen | No | Sí |

Quién reporta, comenta o cambia un estado sale siempre del token, nunca del body.

## Endpoints

Con la API en marcha, abre **http://localhost:3000/api/docs** para ver la documentación interactiva (Swagger UI):

1. En `POST /api/auth/login`, pulsa *Try it out* y *Execute*. El ejemplo ya trae el usuario de Ana.
2. Copia el `token` de la respuesta, pulsa **Authorize** arriba a la derecha y pégalo.
3. Ya puedes probar cualquier endpoint desde el navegador.

El documento en JSON está en `/api/docs.json` y se puede importar en Postman. Lo que acepta cada endpoint se genera a partir de los esquemas zod, y una prueba falla si se añade una ruta sin documentarla.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/health` | Comprueba la API y la base de datos |
| POST | `/api/auth/login` | Inicia sesión y devuelve el token |
| GET | `/api/incidencias` | Lista con filtros (`estado`, `prioridad`, `asignadoA`) y paginación (`page`, `pageSize`) |
| GET | `/api/incidencias/:id` | Detalle con sus comentarios |
| POST | `/api/incidencias` | Crea una incidencia |
| PUT | `/api/incidencias/:id` | Edita título, descripción, prioridad o responsable |
| PATCH | `/api/incidencias/:id/estado` | Cambia el estado |
| DELETE | `/api/incidencias/:id` | Elimina la incidencia y sus comentarios |
| POST | `/api/incidencias/:id/comentarios` | Agrega un comentario |
| GET | `/api/reportes/resumen` | Totales por estado y por prioridad |

En [`requests.http`](requests.http) hay una petición de ejemplo para cada uno, lista para usar con la extensión REST Client de VS Code.

**Crear una incidencia**

```bash
curl -X POST http://localhost:3000/api/incidencias \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"titulo":"Teclado no responde","descripcion":"Puesto 7","prioridad":"media"}'
```

```json
{
  "id": 16,
  "titulo": "Teclado no responde",
  "descripcion": "Puesto 7",
  "prioridad": "media",
  "estado": "abierta",
  "reportadoPorId": 1,
  "asignadoAId": null,
  "fechaCreacion": "2026-12-11T23:48:38.000Z",
  "fechaActualizacion": null
}
```

**Cambiar el estado**

```bash
curl -X PATCH http://localhost:3000/api/incidencias/1/estado \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"estado":"en_proceso"}'
```

**Filtrar y paginar**

```bash
curl "http://localhost:3000/api/incidencias?estado=abierta&prioridad=alta&page=1&pageSize=5" \
  -H "Authorization: Bearer $TOKEN"
```

**Errores.** Todos tienen el mismo formato; `details` solo aparece en los errores de validación de campos:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Los datos enviados no son válidos",
    "details": [
      { "campo": "prioridad", "mensaje": "Opción inválida: se esperaba una de \"baja\"|\"media\"|\"alta\"" }
    ]
  }
}
```

| Código | Cuándo |
|---|---|
| 400 | Datos no válidos |
| 401 | Falta el token, no vale o ha caducado, o el login es incorrecto |
| 403 | Tu rol no permite esa acción |
| 404 | La ruta o la incidencia no existe, o no es tuya |
| 409 | Cambio de estado no permitido (de `cerrada` a `abierta`) |
| 500 | Error inesperado, sin mostrar detalles internos |
| 503 | `/api/health` cuando la base de datos no responde |

## Pruebas

Con SQL Server levantado:

```bash
npm test
```

**API:** 83 pruebas, casi todas de integración: hacen peticiones HTTP a la API, que consulta un SQL Server real. Usan una base aparte (`IncidenciasTest`), que se recrea antes de cada prueba, así que no tocan los datos de desarrollo ni dependen unas de otras.

**Web:** 18 pruebas con Vitest (`cd frontend && npx ng test --watch=false`): sesión, interceptor, guards y lista. Simulan la API con `HttpTestingController`, así que no necesitan el servidor.

GitHub Actions ejecuta las dos en cada push a `main` y en cada pull request: la API con un SQL Server temporal, y la web compilándola y pasando sus pruebas.

## Despliegue en Ubuntu

Pasos para Ubuntu 24.04, en un servidor o en WSL.

**1. Instalar Node.js 22, git y pm2**

```bash
sudo apt update
sudo apt install -y curl git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

**2. Tener Docker disponible**

- En un servidor: `sudo apt install -y docker.io docker-compose-v2`, luego `sudo usermod -aG docker $USER`, y cerrar y abrir la sesión.
- En WSL con Docker Desktop: activar la distribución en *Settings → Resources → WSL integration*.

**3. Descargar y configurar**

```bash
cd ~
git clone https://github.com/mauroalberto080405-create/mini-intranet-incidencias.git
cd mini-intranet-incidencias
npm ci
cp .env.example .env
chmod 600 .env      # solo tu usuario puede leerlo
nano .env           # cambia MSSQL_SA_PASSWORD y DB_PASSWORD (mismo valor) y rellena JWT_SECRET
```

**4. Preparar la base y compilar**

```bash
docker compose up -d --wait
npm run db:reset    # solo la primera vez: borra los datos que hubiera
npm run build
npm run web:build   # la web; Express la sirve en http://localhost:3000
```

**5. Arrancar con pm2**

```bash
pm2 start ecosystem.config.js
pm2 status
curl http://localhost:3000/api/health
```

**6. Que arranque solo al reiniciar**

```bash
pm2 startup         # muestra un comando con sudo: cópialo y ejecútalo
pm2 save            # guarda la lista de procesos actual
```

En WSL, el comando que muestra `pm2 startup` falla porque el `PATH` incluye rutas de Windows con espacios. Usa este en su lugar:

```bash
sudo env PATH=/usr/local/bin:/usr/bin:/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp $HOME
```

**Para actualizar a una versión nueva:**

```bash
git pull
npm ci
npm run build
npm run web:build
pm2 restart incidencias-api
```

Otros comandos útiles: `pm2 logs incidencias-api` y `pm2 stop incidencias-api`.

## Limitaciones conocidas

Es un proyecto de aprendizaje. Antes de usarlo en una empresa real habría que:

- Proteger o desactivar `/api/docs` en producción. Ahora es pública: muestra cómo es la API, aunque los datos siguen pidiendo token.
- Limitar los intentos de inicio de sesión, para frenar a quien pruebe contraseñas.
- Agregar registro de usuarios y cambio de contraseña: ahora solo existen los de ejemplo.
- Poder anular un token antes de que caduque. Hoy, un cambio de rol tarda hasta 1 hora en aplicarse.
- Conectarse a SQL Server con un usuario de permisos limitados, en lugar de `sa`.
- Poner HTTPS delante, por ejemplo con nginx.
- Guardar el token en una cookie `HttpOnly` en vez de `sessionStorage`, para que un script inyectado no pueda leerlo.

## Cómo se desarrolló

Desarrollado con apoyo de asistentes de IA; revisé, probé y documenté cada parte.
