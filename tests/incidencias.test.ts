// Pruebas de integración: petición HTTP real -> Express -> SQL Server (base IncidenciasTest).
// Supertest usa la app sin abrir un puerto fijo, como WebApplicationFactory en ASP.NET Core.
import request from "supertest";
import { app } from "../src/app";
import { env } from "../src/config/env";
import { cerrarPool, getPool } from "../src/db/pool";
import { recrearBase } from "../src/db/setup";
import * as repo from "../src/repositories/incidencias.repo";
import { crearToken } from "../src/services/auth.service";

// Aislamiento: cada prueba empieza con la base recién creada y los 15 datos del seed.
// En xUnit se consigue parecido porque se crea una instancia nueva de la clase por cada [Fact].
beforeEach(() => recrearBase(env.db.name));
afterEach(() => jest.restoreAllMocks());
afterAll(() => cerrarPool());

// Cliente que envía siempre el token de Ana (id 1, técnica). Los permisos se prueban en auth.test.ts.
const tecnico = request.agent(app).set("Authorization", `Bearer ${crearToken({ id: 1, esTecnico: true })}`);

const nueva = {
  titulo: "Teclado no responde",
  descripcion: "El teclado del puesto 7 no escribe.",
  prioridad: "media",
};

const camposConError = (res: request.Response) =>
  res.body.error.details.map((d: { campo: string }) => d.campo);

test("las pruebas usan la base de pruebas", async () => {
  const { recordset } = await (await getPool()).request().query("SELECT DB_NAME() AS Nombre");
  expect(recordset[0].Nombre).toBe(env.db.name);
  expect(env.db.name).not.toBe(process.env.DB_NAME);
});

describe("GET /api/health", () => {
  test("200 si la base responde", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "ok" });
  });

  test("503 si la base no responde", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(repo, "comprobarConexion").mockRejectedValue(new Error("sin conexión"));
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: "error", db: "error" });
  });
});

describe("POST /api/incidencias", () => {
  test("201 y queda guardada como abierta", async () => {
    const res = await tecnico.post("/api/incidencias").send(nueva);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ...nueva, estado: "abierta", reportadoPorId: 1, asignadoAId: null });
    expect(res.headers.location).toBe(`/api/incidencias/${res.body.id}`);

    const detalle = await tecnico.get(res.headers.location);
    expect(detalle.body).toMatchObject(nueva);
  });

  test.each([
    ["título vacío", { titulo: "   " }, "titulo"],
    ["título de más de 150 caracteres", { titulo: "a".repeat(151) }, "titulo"],
    ["prioridad inválida", { prioridad: "urgente" }, "prioridad"],
    ["id de usuario como texto", { asignadoAId: "2" }, "asignadoAId"],
  ])("400 con %s", async (_caso, cambio, campo) => {
    const res = await tecnico.post("/api/incidencias").send({ ...nueva, ...cambio });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(camposConError(res)).toEqual([campo]);
  });

  test("400 sin body indica que el body es el problema", async () => {
    const res = await tecnico.post("/api/incidencias");
    expect(res.status).toBe(400);
    expect(camposConError(res)).toEqual(["body"]);
  });

  test("400 si el responsable no existe", async () => {
    const res = await tecnico.post("/api/incidencias").send({ ...nueva, asignadoAId: 99 });
    expect(res.status).toBe(400);
  });

  test("400 con JSON mal formado", async () => {
    const res = await tecnico
      .post("/api/incidencias")
      .set("Content-Type", "application/json")
      .send('{"titulo":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  test("un intento de inyección SQL se guarda como texto normal", async () => {
    const titulo = "x'); DROP TABLE dbo.Comentarios;--";
    const res = await tecnico.post("/api/incidencias").send({ ...nueva, titulo });
    expect(res.status).toBe(201);
    expect(res.body.titulo).toBe(titulo);

    const detalle = await tecnico.get("/api/incidencias/2");
    expect(detalle.body.comentarios).toHaveLength(2);
  });
});

describe("GET /api/incidencias", () => {
  test("filtra por estado", async () => {
    const res = await tecnico.get("/api/incidencias?estado=abierta");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(6);
    expect(res.body.data).toHaveLength(6);
    expect(res.body.data.every((i: { estado: string }) => i.estado === "abierta")).toBe(true);
  });

  test("combina filtros", async () => {
    const res = await tecnico.get("/api/incidencias?estado=abierta&prioridad=alta&asignadoA=1");
    expect(res.body.data.map((i: { id: number }) => i.id)).toEqual([11]);
  });

  test("pagina de más reciente a más antigua", async () => {
    const res = await tecnico.get("/api/incidencias?page=2&pageSize=4");
    expect(res.body).toMatchObject({ page: 2, pageSize: 4, total: 15 });
    expect(res.body.data.map((i: { id: number }) => i.id)).toEqual([11, 10, 9, 8]);
  });

  test.each(["estado=xx", "page=0", "pageSize=101", "asignadoA=abc"])("400 con ?%s", async (query) => {
    const res = await tecnico.get(`/api/incidencias?${query}`);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/incidencias/:id", () => {
  test("devuelve el detalle con sus comentarios en orden", async () => {
    const res = await tecnico.get("/api/incidencias/2");
    expect(res.status).toBe(200);
    expect(res.body.comentarios.map((c: { id: number }) => c.id)).toEqual([1, 2]);
  });

  test("404 si no existe", async () => {
    const res = await tecnico.get("/api/incidencias/999");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  test.each(["abc", "0", "99999999999"])("400 si el id es %s", async (id) => {
    const res = await tecnico.get(`/api/incidencias/${id}`);
    expect(res.status).toBe(400);
  });
});

describe("PUT /api/incidencias/:id", () => {
  test("cambia solo los campos enviados", async () => {
    const antes = (await tecnico.get("/api/incidencias/1")).body;
    const res = await tecnico.put("/api/incidencias/1").send({ prioridad: "alta", asignadoAId: 2 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ titulo: antes.titulo, prioridad: "alta", asignadoAId: 2 });
    expect(res.body.fechaActualizacion).not.toBeNull();
  });

  test("asignadoAId: null quita al responsable", async () => {
    const res = await tecnico.put("/api/incidencias/3").send({ asignadoAId: null });
    expect(res.body.asignadoAId).toBeNull();
  });

  test("400 si no se envía ningún campo válido", async () => {
    // estado no se puede cambiar por aquí: tiene su propio endpoint
    const res = await tecnico.put("/api/incidencias/1").send({ estado: "cerrada" });
    expect(res.status).toBe(400);
  });

  test("404 si no existe", async () => {
    const res = await tecnico.put("/api/incidencias/999").send({ prioridad: "alta" });
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/incidencias/:id/estado", () => {
  test("200 y agrega el comentario automático", async () => {
    const res = await tecnico
      .patch("/api/incidencias/1/estado")
      .send({ estado: "en_proceso" });
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe("en_proceso");

    const detalle = await tecnico.get("/api/incidencias/1");
    expect(detalle.body.comentarios).toHaveLength(1);
    expect(detalle.body.comentarios[0]).toMatchObject({ autorId: 1, texto: "Estado cambiado a en_proceso" });
  });

  test("409 de cerrada a abierta, y no cambia nada", async () => {
    const res = await tecnico
      .patch("/api/incidencias/5/estado")
      .send({ estado: "abierta" });
    expect(res.status).toBe(409);

    const detalle = await tecnico.get("/api/incidencias/5");
    expect(detalle.body).toMatchObject({ estado: "cerrada", comentarios: [] });
  });

  test("404 si la incidencia no existe", async () => {
    const res = await tecnico
      .patch("/api/incidencias/999/estado")
      .send({ estado: "cerrada" });
    expect(res.status).toBe(404);
  });

  test("si falla el comentario, la transacción deshace el cambio de estado", async () => {
    // Se llama al repositorio directamente para saltar la comprobación de usuario del service:
    // el UPDATE funciona, pero el INSERT del comentario falla por la clave foránea.
    await expect(repo.cambiarEstado(3, "resuelta", 99)).rejects.toThrow(/FOREIGN KEY/);
    expect(await repo.obtenerPorId(3)).toMatchObject({ estado: "abierta", fechaActualizacion: null });
  });
});

describe("POST /api/incidencias/:id/comentarios", () => {
  test("201 con los datos del comentario", async () => {
    const res = await tecnico
      .post("/api/incidencias/1/comentarios")
      .send({ texto: "Revisando la impresora." });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ incidenciaId: 1, autorId: 1, texto: "Revisando la impresora." });
  });

  test("404 si la incidencia no existe", async () => {
    const res = await tecnico
      .post("/api/incidencias/999/comentarios")
      .send({ texto: "Hola" });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/incidencias/:id", () => {
  test("204, borra también sus comentarios, y la segunda vez da 404", async () => {
    expect((await tecnico.delete("/api/incidencias/2")).status).toBe(204);
    expect(await repo.obtenerComentarios(2)).toEqual([]);
    expect((await tecnico.delete("/api/incidencias/2")).status).toBe(404);
  });
});

describe("GET /api/reportes/resumen", () => {
  test("devuelve los totales del seed", async () => {
    const res = await tecnico.get("/api/reportes/resumen");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      porEstado: { abierta: 6, en_proceso: 4, resuelta: 3, cerrada: 2 },
      porPrioridad: { baja: 4, media: 6, alta: 5 },
      total: 15,
    });
  });
});

describe("Errores", () => {
  test("404 en una ruta que no existe", async () => {
    const res = await request(app).get("/api/nada");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  test("500 sin mostrar detalles internos al cliente", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(repo, "resumen").mockRejectedValue(new Error("detalle secreto"));
    const res = await tecnico.get("/api/reportes/resumen");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" },
    });
  });
});
