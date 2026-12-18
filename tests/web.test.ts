// Prueba que Express sirve la web compilada y deja pasar las rutas de la API.
// Usa una carpeta temporal con archivos falsos: no necesita compilar Angular ni la base de datos.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { errorHandler, notFoundHandler } from "../src/middlewares/errorHandler";
import { rutasWeb } from "../src/web";

let carpeta: string;

// Mini app con el mismo orden que app.ts: API, web y al final el 404 en JSON
function crearApp(dir: string) {
  const app = express();
  app.get("/api/ping", (_req, res) => res.json({ ok: true }));
  app.use(rutasWeb(dir));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

beforeAll(() => {
  carpeta = mkdtempSync(path.join(tmpdir(), "web-"));
  writeFileSync(path.join(carpeta, "index.html"), "<!doctype html><title>Incidencias</title>");
  writeFileSync(path.join(carpeta, "main-Z5NQSZM5.js"), "console.log('app')");
  mkdirSync(path.join(carpeta, "media"));
  writeFileSync(path.join(carpeta, "favicon.ico"), "ico");
});
afterAll(() => rmSync(carpeta, { recursive: true, force: true }));

test("la raíz y las rutas de Angular devuelven index.html sin caché", async () => {
  const app = crearApp(carpeta);
  for (const url of ["/", "/incidencias/5", "/panel"]) {
    const res = await request(app).get(url).set("Accept", "text/html");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>Incidencias</title>");
    expect(res.headers["cache-control"]).toBe("no-cache");
  }
});

test("los archivos con hash se sirven con caché larga", async () => {
  const res = await request(crearApp(carpeta)).get("/main-Z5NQSZM5.js");
  expect(res.status).toBe(200);
  expect(res.headers["content-type"]).toMatch(/javascript/);
  expect(res.headers["cache-control"]).toContain("immutable");

  const icono = await request(crearApp(carpeta)).get("/favicon.ico");
  expect(icono.headers["cache-control"]).toBe("no-cache");
});

test("la API sigue funcionando y sus rutas desconocidas dan 404 en JSON, no la web", async () => {
  const app = crearApp(carpeta);
  expect((await request(app).get("/api/ping")).body).toEqual({ ok: true });

  const res = await request(app).get("/api/no-existe").set("Accept", "text/html");
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe("NOT_FOUND");
});

test("un POST a una ruta de la web no devuelve index.html", async () => {
  const res = await request(crearApp(carpeta)).post("/incidencias").set("Accept", "text/html");
  expect(res.status).toBe(404);
});

test("si la web no está compilada, solo se sirve la API", async () => {
  const aviso = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  const app = crearApp(path.join(carpeta, "no-existe"));

  expect(aviso).toHaveBeenCalledWith(expect.stringContaining("No hay web compilada"));
  expect((await request(app).get("/").set("Accept", "text/html")).status).toBe(404);
  aviso.mockRestore();
});
