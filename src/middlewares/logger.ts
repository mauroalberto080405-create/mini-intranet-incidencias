import type { RequestHandler } from "express";
import { env } from "../config/env";

// Middleware de logs: [fecha] MÉTODO /ruta → status (ms)
// Es como un middleware de ASP.NET Core que envuelve a next(): mide el tiempo antes y
// escribe el log cuando la respuesta termina (evento "finish").
export const logger: RequestHandler = (req, res, next) => {
  if (env.nodeEnv === "test") return next(); // sin ruido en la salida de las pruebas

  const inicio = performance.now();

  res.on("finish", () => {
    const ms = (performance.now() - inicio).toFixed(1);
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} → ${res.statusCode} (${ms} ms)`,
    );
  });

  next(); // sin esto la petición se queda "colgada": nunca llega a la ruta
};
