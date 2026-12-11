import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../utils/AppError";

// 404 para rutas que no existen. Va DESPUÉS de todas las rutas.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Ruta no encontrada: ${req.method} ${req.originalUrl}`));
};

// Manejo central de errores. Express lo reconoce porque recibe 4 parámetros (err, req, res, next).
// Equivale a app.UseExceptionHandler() en ASP.NET Core o a @app.exception_handler en FastAPI.
// En Express 5, si un handler async lanza un error (o una promesa se rechaza), llega aquí solo.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // Errores esperados de la aplicación (400, 404, 409...)
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      },
    });
    return;
  }

  // JSON mal formado en el body (lo lanza express.json())
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({
      error: { code: "INVALID_JSON", message: "El cuerpo de la petición no es un JSON válido" },
    });
    return;
  }

  // Cualquier otro error: se registra completo en el servidor, pero al cliente
  // solo se le envía un mensaje genérico (no se filtran detalles internos).
  console.error(`[ERROR] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" },
  });
};
