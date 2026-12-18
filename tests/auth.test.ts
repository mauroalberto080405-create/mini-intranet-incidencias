// Inicio de sesión, tokens y permisos por rol.
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../src/app";
import { env } from "../src/config/env";
import { cerrarPool } from "../src/db/pool";
import { recrearBase } from "../src/db/setup";
import * as repo from "../src/repositories/incidencias.repo";
import { crearToken } from "../src/services/auth.service";

beforeEach(() => recrearBase(env.db.name));
afterAll(() => cerrarPool());

const clienteCon = (token: string) => request.agent(app).set("Authorization", `Bearer ${token}`);

const ana = clienteCon(crearToken({ id: 1, esTecnico: true })); // técnica
const carla = clienteCon(crearToken({ id: 3, esTecnico: false })); // empleada: reportó 1, 2, 8, 12 y 14
const AJENA = 3; // la reportó Jorge (id 4)

const nueva = { titulo: "Mouse roto", descripcion: "No hace clic.", prioridad: "baja" };

describe("POST /api/auth/login", () => {
  const login = (correo: unknown, password: unknown) =>
    request(app).post("/api/auth/login").send({ correo, password });

  test("200 con un token que sirve para usar la API", async () => {
    const res = await login("carla.diaz@empresa.test", "Demo_1234");
    expect(res.status).toBe(200);
    expect(res.body.usuario).toMatchObject({ id: 3, nombre: "Carla Díaz", esTecnico: false });
    expect(JSON.stringify(res.body)).not.toMatch(/hash|\$2b\$/i);

    const lista = await clienteCon(res.body.token).get("/api/incidencias");
    expect(lista.status).toBe(200);
    expect(lista.body.total).toBe(5);
  });

  test("401 idéntico si falla el correo o la contraseña", async () => {
    const malaPassword = await login("carla.diaz@empresa.test", "otra");
    const malCorreo = await login("nadie@empresa.test", "Demo_1234");
    expect(malaPassword.status).toBe(401);
    expect(malCorreo.status).toBe(401);
    expect(malCorreo.body).toEqual(malaPassword.body);
  });

  test("400 si faltan datos o no son texto", async () => {
    expect((await login("carla.diaz@empresa.test", undefined)).status).toBe(400);
    expect((await login({ $ne: "" }, "Demo_1234")).status).toBe(400);
  });
});

describe("Tokens rechazados con 401", () => {
  const payload = { esTecnico: true };
  const partes = crearToken({ id: 3, esTecnico: false }).split(".");
  const payloadFalso = Buffer.from(JSON.stringify({ sub: "3", esTecnico: true })).toString("base64url");

  test.each([
    ["texto cualquiera", "hola"],
    ["caducado", jwt.sign(payload, env.jwtSecret, { subject: "1", expiresIn: -1 })],
    ["firmado con otra clave", jwt.sign(payload, "x".repeat(40), { subject: "1" })],
    ["sin firma (alg none)", jwt.sign(payload, "", { subject: "1", algorithm: "none" })],
    ["con el rol cambiado a mano", [partes[0], payloadFalso, partes[2]].join(".")],
    ["bien firmado pero sin usuario", jwt.sign(payload, env.jwtSecret)],
  ])("%s", async (_caso, token) => {
    const res = await clienteCon(token).get("/api/incidencias");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
    expect(res.headers["www-authenticate"]).toBe("Bearer");
  });
});

describe("Sin token", () => {
  test.each([
    ["get", "/api/incidencias"],
    ["get", "/api/incidencias/1"],
    ["post", "/api/incidencias"],
    ["put", "/api/incidencias/1"],
    ["patch", "/api/incidencias/1/estado"],
    ["delete", "/api/incidencias/1"],
    ["post", "/api/incidencias/1/comentarios"],
    ["get", "/api/reportes/resumen"],
  ] as const)("401 en %s %s", async (metodo, ruta) => {
    expect((await request(app)[metodo](ruta)).status).toBe(401);
  });
});

describe("Permisos de un empleado", () => {
  test("solo ve sus incidencias en la lista, también al filtrar", async () => {
    const todas = await carla.get("/api/incidencias");
    expect(todas.body.total).toBe(5);
    expect(todas.body.data.every((i: { reportadoPorId: number }) => i.reportadoPorId === 3)).toBe(true);

    const abiertas = await carla.get("/api/incidencias?estado=abierta");
    expect(abiertas.body.data.map((i: { id: number }) => i.id)).toEqual([8, 1]);
  });

  test("ve el detalle de las suyas; las ajenas parecen no existir", async () => {
    expect((await carla.get("/api/incidencias/1")).status).toBe(200);
    expect((await carla.get(`/api/incidencias/${AJENA}`)).status).toBe(404);
  });

  test("crea a su nombre aunque el body diga otra cosa", async () => {
    const res = await carla.post("/api/incidencias").send({ ...nueva, reportadoPorId: 4 });
    expect(res.status).toBe(201);
    expect(res.body.reportadoPorId).toBe(3);
  });

  test("403 si intenta asignar un responsable al crear", async () => {
    const res = await carla.post("/api/incidencias").send({ ...nueva, asignadoAId: 1 });
    expect(res.status).toBe(403);
  });

  test("comenta en las suyas con su nombre, y no en las ajenas", async () => {
    const propia = await carla.post("/api/incidencias/1/comentarios").send({ texto: "Sigue igual", autorId: 1 });
    expect(propia.status).toBe(201);
    expect(propia.body.autorId).toBe(3);

    const ajena = await carla.post(`/api/incidencias/${AJENA}/comentarios`).send({ texto: "Hola" });
    expect(ajena.status).toBe(404);
    expect(await repo.obtenerComentarios(AJENA)).toEqual([]);
  });

  test("403 al editar, cambiar estado, eliminar o ver el resumen, y nada cambia", async () => {
    const antes = await repo.obtenerPorId(1);
    expect((await carla.put("/api/incidencias/1").send({ prioridad: "alta" })).status).toBe(403);
    expect((await carla.patch("/api/incidencias/1/estado").send({ estado: "cerrada" })).status).toBe(403);
    expect((await carla.delete("/api/incidencias/1")).status).toBe(403);
    expect((await carla.get("/api/reportes/resumen")).status).toBe(403);
    expect(await repo.obtenerPorId(1)).toEqual(antes);
  });
});

test("cualquier usuario con sesión ve la lista de usuarios, sin contraseñas", async () => {
  expect((await request(app).get("/api/usuarios")).status).toBe(401);

  const res = await carla.get("/api/usuarios");
  expect(res.status).toBe(200);
  expect(res.body).toHaveLength(5);
  expect(res.body[0]).toEqual({ id: 1, nombre: "Ana Torres", correo: "ana.torres@empresa.test", area: "TI", esTecnico: true });
  expect(JSON.stringify(res.body)).not.toMatch(/hash|\$2b\$/i);
});

test("un técnico ve y comenta cualquier incidencia", async () => {
  expect((await ana.get("/api/incidencias")).body.total).toBe(15);
  expect((await ana.post(`/api/incidencias/${AJENA}/comentarios`).send({ texto: "Reviso" })).status).toBe(201);
});
