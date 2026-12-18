// Documentación Swagger / OpenAPI: que sea válida y que no se desfase de las rutas reales.
import SwaggerParser from "@apidevtools/swagger-parser";
import request from "supertest";
import { app } from "../src/app";
import { cerrarPool } from "../src/db/pool";
import { openapi } from "../src/docs/openapi";

afterAll(() => cerrarPool());

// Rutas documentadas, como "post /api/incidencias/{id}/comentarios"
const documentadas = Object.entries(openapi.paths).flatMap(([ruta, metodos]) =>
  Object.keys(metodos).map((metodo) => `${metodo} ${ruta}`),
);

// Rutas que Express tiene registradas (recorre la app y sus routers)
interface Capa {
  route?: { path: string; methods: Record<string, boolean> };
  handle: { stack?: Capa[] };
}
const registradas = (stack: Capa[]): string[] =>
  stack.flatMap((capa) => {
    if (capa.route) return Object.keys(capa.route.methods).map((m) => `${m} ${capa.route!.path}`);
    return capa.handle.stack ? registradas(capa.handle.stack) : [];
  });

test("el documento cumple la especificación OpenAPI", async () => {
  // validate() modifica el objeto que recibe, por eso se le pasa una copia
  await expect(SwaggerParser.validate(structuredClone(openapi) as never)).resolves.toBeDefined();
});

test.each(documentadas)("la ruta documentada %s existe", async (operacion) => {
  const [metodo, ruta] = operacion.split(" ") as ["get" | "post" | "put" | "patch" | "delete", string];
  const res = await request(app)[metodo](ruta.replace("{id}", "1"));
  expect(res.body?.error?.message ?? "").not.toMatch(/Ruta no encontrada/);
});

test("no hay rutas sin documentar", () => {
  const stack = (app as unknown as { router: { stack: Capa[] } }).router.stack;
  const rutas = registradas(stack).filter((r) => !r.endsWith("/api/docs.json"));
  // Si alguien añade un endpoint y no lo documenta, este número deja de coincidir
  expect(rutas).toHaveLength(documentadas.length);
});

test("el body de crear sale de zod: no pide quién reporta", () => {
  const schema = openapi.paths["/api/incidencias"].post.requestBody.content["application/json"].schema as {
    properties: Record<string, unknown>;
    required: string[];
  };
  expect(schema.required).toEqual(["titulo", "descripcion", "prioridad"]);
  expect(schema.properties).not.toHaveProperty("reportadoPorId");
});

test("Swagger UI y el JSON se sirven sin token", async () => {
  const pagina = await request(app).get("/api/docs/");
  expect(pagina.status).toBe(200);
  expect(pagina.text).toContain("swagger-ui");

  const json = await request(app).get("/api/docs.json");
  expect(json.status).toBe(200);
  expect(json.body.openapi).toBe("3.0.3");
});
