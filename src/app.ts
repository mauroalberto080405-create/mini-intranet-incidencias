// Crea y configura la app Express, pero NO la pone a escuchar.
// Separarlo de server.ts permite que Supertest (Fase 3) pruebe la app sin abrir un puerto,
// igual que WebApplicationFactory en ASP.NET Core o TestClient en FastAPI.
import express from "express";
import { logger } from "./middlewares/logger";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler";
import { authRouter } from "./routes/auth.routes";
import { comprobarConexion } from "./repositories/incidencias.repo";
import { incidenciasRouter, reportesRouter } from "./routes/incidencias.routes";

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

app.use("/api/auth", authRouter);
app.use("/api/incidencias", incidenciasRouter);
app.use("/api/reportes", reportesRouter);

// Siempre al final: primero el 404 y luego el manejador de errores.
app.use(notFoundHandler);
app.use(errorHandler);
