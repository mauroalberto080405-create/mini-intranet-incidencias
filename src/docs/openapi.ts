// Documento OpenAPI 3 de la API: lo muestra Swagger UI en /api/docs.
// Lo que se ENVÍA (body y filtros) sale de los esquemas zod, así la documentación no se
// desfasa de la validación. Las respuestas y los permisos se describen a mano.
// En FastAPI o ASP.NET Core este documento se genera solo a partir de los tipos;
// en Express hay que construirlo, y una prueba comprueba que no falta ninguna ruta.
import { z } from "../config/zod";
import { loginSchema } from "../schemas/auth.schema";
import {
  cambiarEstadoSchema,
  comentarioSchema,
  crearSchema,
  editarSchema,
  listarQuerySchema,
} from "../schemas/incidencia.schema";
import { ESTADOS, PRIORIDADES } from "../types/incidencia.types";

type Esquema = Record<string, unknown>;

// zod 4 convierte sus esquemas a JSON Schema. io "input" = lo que el cliente debe enviar.
const deZod = (schema: z.ZodType): Esquema =>
  z.toJSONSchema(schema, { target: "openapi-3.0", io: "input" }) as Esquema;

const ref = (nombre: string) => ({ $ref: `#/components/schemas/${nombre}` });
const json = (schema: Esquema) => ({ "application/json": { schema } });
const body = (schema: z.ZodType) => ({ required: true, content: json(deZod(schema)) });

// ---------- Respuestas reutilizables ----------
const ok = (description: string, schema: Esquema) => ({ description, content: json(schema) });
const error = (description: string) => ({ description, content: json(ref("Error")) });

const E400 = error("Datos inválidos: el detalle de cada campo va en `details`");
const E401 = error("Falta el token, no es válido o ha caducado");
const E403 = error("Tu rol no permite esta acción");
const E404 = error("La incidencia no existe o no es tuya");
const E409 = error("Cambio de estado no permitido");

const seguridad = [{ bearerAuth: [] }];
const paramId = { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } };

// Los filtros de la lista se convierten en parámetros de la URL (?estado=...&page=...)
const listarQuery = deZod(listarQuerySchema) as { properties: Record<string, Esquema> };
const paramsListar = Object.entries(listarQuery.properties).map(([name, schema]) => ({
  name,
  in: "query",
  required: false,
  schema,
}));

const TECNICOS = "**Solo técnicos.**";

export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Mini Intranet de Incidencias",
    version: "1.0.0",
    description: [
      "API REST para reportar y gestionar incidencias técnicas.",
      "",
      "**Cómo probarla:** ejecuta `POST /api/auth/login`, copia el `token` de la respuesta,",
      "pulsa **Authorize** y pégalo. El token dura 1 hora.",
      "",
      "Usuarios de ejemplo (contraseña `Demo_1234`, solo para desarrollo):",
      "`ana.torres@empresa.test` (técnica) y `carla.diaz@empresa.test` (empleada).",
      "",
      "Los empleados solo ven y comentan las incidencias que reportaron.",
    ].join("\n"),
  },
  tags: [
    { name: "Sistema" },
    { name: "Autenticación" },
    { name: "Usuarios" },
    { name: "Incidencias" },
    { name: "Reportes" },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Sistema"],
        summary: "Estado de la API y de la base de datos",
        responses: {
          200: ok("Todo funciona", ref("Health")),
          503: ok("La base de datos no responde", ref("Health")),
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Autenticación"],
        summary: "Inicia sesión y devuelve un token JWT",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: deZod(loginSchema),
              example: { correo: "ana.torres@empresa.test", password: "Demo_1234" },
            },
          },
        },
        responses: {
          200: ok("Sesión iniciada", ref("LoginRespuesta")),
          400: E400,
          401: error("Correo o contraseña incorrectos"),
        },
      },
    },
    "/api/usuarios": {
      get: {
        tags: ["Usuarios"],
        summary: "Lista de usuarios, para mostrar nombres y elegir responsables",
        security: seguridad,
        responses: { 200: ok("Usuarios ordenados por nombre", { type: "array", items: ref("Usuario") }), 401: E401 },
      },
    },
    "/api/incidencias": {
      get: {
        tags: ["Incidencias"],
        summary: "Lista paginada con filtros opcionales",
        description: "Un técnico ve todas; un empleado, solo las que reportó. Orden: más recientes primero.",
        security: seguridad,
        parameters: paramsListar,
        responses: { 200: ok("Página de resultados", ref("ListaIncidencias")), 400: E400, 401: E401 },
      },
      post: {
        tags: ["Incidencias"],
        summary: "Crea una incidencia a tu nombre",
        description: "Quien reporta sale del token. Solo un técnico puede indicar `asignadoAId`.",
        security: seguridad,
        requestBody: body(crearSchema),
        responses: { 201: ok("Creada", ref("Incidencia")), 400: E400, 401: E401, 403: E403 },
      },
    },
    "/api/incidencias/{id}": {
      get: {
        tags: ["Incidencias"],
        summary: "Detalle con sus comentarios",
        security: seguridad,
        parameters: [paramId],
        responses: { 200: ok("Incidencia", ref("IncidenciaDetalle")), 400: E400, 401: E401, 404: E404 },
      },
      put: {
        tags: ["Incidencias"],
        summary: "Edita título, descripción, prioridad o responsable",
        description: `${TECNICOS} Envía solo los campos que cambian. \`asignadoAId: null\` quita el responsable.`,
        security: seguridad,
        parameters: [paramId],
        requestBody: body(editarSchema),
        responses: { 200: ok("Actualizada", ref("Incidencia")), 400: E400, 401: E401, 403: E403, 404: E404 },
      },
      delete: {
        tags: ["Incidencias"],
        summary: "Elimina una incidencia y sus comentarios",
        description: TECNICOS,
        security: seguridad,
        parameters: [paramId],
        responses: { 204: { description: "Eliminada" }, 400: E400, 401: E401, 403: E403, 404: E404 },
      },
    },
    "/api/incidencias/{id}/estado": {
      patch: {
        tags: ["Incidencias"],
        summary: "Cambia el estado",
        description: `${TECNICOS} Una incidencia cerrada no puede volver a abierta. Se añade un comentario automático.`,
        security: seguridad,
        parameters: [paramId],
        requestBody: body(cambiarEstadoSchema),
        responses: {
          200: ok("Estado cambiado", ref("Incidencia")),
          400: E400,
          401: E401,
          403: E403,
          404: E404,
          409: E409,
        },
      },
    },
    "/api/incidencias/{id}/comentarios": {
      post: {
        tags: ["Incidencias"],
        summary: "Añade un comentario a tu nombre",
        description: "Un empleado solo puede comentar en las incidencias que reportó.",
        security: seguridad,
        parameters: [paramId],
        requestBody: body(comentarioSchema),
        responses: { 201: ok("Comentario creado", ref("Comentario")), 400: E400, 401: E401, 404: E404 },
      },
    },
    "/api/reportes/resumen": {
      get: {
        tags: ["Reportes"],
        summary: "Totales por estado y por prioridad",
        description: TECNICOS,
        security: seguridad,
        responses: { 200: ok("Resumen", ref("Resumen")), 401: E401, 403: E403 },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    // Respuestas: escritas a mano a partir de src/types/incidencia.types.ts
    schemas: {
      Incidencia: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          titulo: { type: "string" },
          descripcion: { type: "string" },
          prioridad: { type: "string", enum: [...PRIORIDADES] },
          estado: { type: "string", enum: [...ESTADOS] },
          reportadoPorId: { type: "integer" },
          asignadoAId: { type: "integer", nullable: true },
          fechaCreacion: { type: "string", format: "date-time" },
          fechaActualizacion: { type: "string", format: "date-time", nullable: true },
        },
      },
      Comentario: {
        type: "object",
        properties: {
          id: { type: "integer" },
          incidenciaId: { type: "integer" },
          autorId: { type: "integer" },
          texto: { type: "string" },
          fecha: { type: "string", format: "date-time" },
        },
      },
      IncidenciaDetalle: {
        allOf: [
          ref("Incidencia"),
          { type: "object", properties: { comentarios: { type: "array", items: ref("Comentario") } } },
        ],
      },
      ListaIncidencias: {
        type: "object",
        properties: {
          data: { type: "array", items: ref("Incidencia") },
          page: { type: "integer", example: 1 },
          pageSize: { type: "integer", example: 10 },
          total: { type: "integer", example: 15 },
        },
      },
      Resumen: {
        type: "object",
        properties: {
          porEstado: { type: "object", additionalProperties: { type: "integer" }, example: { abierta: 6 } },
          porPrioridad: { type: "object", additionalProperties: { type: "integer" }, example: { alta: 5 } },
          total: { type: "integer" },
        },
      },
      Usuario: {
        type: "object",
        properties: {
          id: { type: "integer" },
          nombre: { type: "string" },
          correo: { type: "string" },
          area: { type: "string" },
          esTecnico: { type: "boolean" },
        },
      },
      LoginRespuesta: {
        type: "object",
        properties: {
          token: { type: "string" },
          expiraEnSegundos: { type: "integer", example: 3600 },
          usuario: ref("Usuario"),
        },
      },
      Health: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["ok", "error"] },
          db: { type: "string", enum: ["ok", "error"] },
          uptime: { type: "number" },
          timestamp: { type: "string", format: "date-time" },
        },
      },
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string", example: "NOT_FOUND" },
              message: { type: "string" },
              details: {},
            },
          },
        },
      },
    },
  },
};
