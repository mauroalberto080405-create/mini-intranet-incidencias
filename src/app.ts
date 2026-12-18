// Crea y configura la app Express, pero NO la pone a escuchar.
// Separarlo de server.ts permite que Supertest (Fase 3) pruebe la app sin abrir un puerto,
// igual que WebApplicationFactory en ASP.NET Core o TestClient en FastAPI.
import path from "node:path";
import express from "express";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./docs/openapi";
import { logger } from "./middlewares/logger";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler";
import { authRouter } from "./routes/auth.routes";
import { usuariosRouter } from "./routes/usuarios.routes";
import { comprobarConexion } from "./repositories/incidencias.repo";
import { incidenciasRouter, reportesRouter } from "./routes/incidencias.routes";
import { rutasWeb } from "./web";

export const app = express();

// El orden importa: los middlewares se ejecutan en el orden en que se registran (como el pipeline de ASP.NET Core).
app.disable("x-powered-by"); // no anunciar que usamos Express
app.use(logger);
app.use(express.json({ limit: "100kb" }));

// Comprueba que la API y la base de datos respondan. 503 = servicio no disponible.
app.get("/api/health", async (_req, res) => {
  const info = { uptime: process.uptime(), timestamp: new Date().toISOString() };
  try {
    await comprobarConexion();
    res.json({ status: "ok", db: "ok", ...info });
  } catch (err) {
    console.error("[HEALTH] La base de datos no responde:", err);
    res.status(503).json({ status: "error", db: "error", ...info });
  }
});

// Documentación interactiva (Swagger UI) y el documento OpenAPI en JSON (se puede importar en Postman).
// Es pública: describe la API, pero los datos siguen pidiendo token.
app.get("/api/docs.json", (_req, res) => {
  res.json(openapi);
});
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(openapi, {
    customSiteTitle: "Incidencias API · Docs",
    swaggerOptions: { persistAuthorization: true }, // no perder el token al recargar la página
  }),
);

app.use("/api/auth", authRouter);
app.use("/api/usuarios", usuariosRouter);
app.use("/api/incidencias", incidenciasRouter);
app.use("/api/reportes", reportesRouter);

// La web de Angular compilada (frontend/dist). Va después de la API para que /api nunca acabe en index.html.
// __dirname es src/ (desarrollo y pruebas) o dist/ (producción): en ambos casos la raíz está un nivel arriba.
app.use(rutasWeb(path.resolve(__dirname, "..", "frontend", "dist", "frontend", "browser")));

// Siempre al final: primero el 404 y luego el manejador de errores.
app.use(notFoundHandler);
app.use(errorHandler);
