import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../utils/AppError";

interface Esquemas {
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
}

// Valida params, query y body ANTES de llegar al controller. Si algo falla, responde 400 con el detalle.
// Es lo que hace FastAPI con los modelos de pydantic, o [ApiController] con las DataAnnotations.
//
// Los datos ya validados y convertidos se dejan en res.locals, el sitio que Express reserva para pasar
// datos entre middlewares (en Express 5 no se puede reasignar req.query, es de solo lectura).
export const validate = (esquemas: Esquemas): RequestHandler => (req, res, next) => {
  const detalles: { campo: string; mensaje: string }[] = [];

  for (const parte of ["params", "query", "body"] as const) {
    const esquema = esquemas[parte];
    if (!esquema) continue;

    const resultado = esquema.safeParse(req[parte]);
    if (resultado.success) {
      res.locals[parte] = resultado.data;
    } else {
      for (const error of resultado.error.issues) {
        detalles.push({ campo: error.path.join(".") || parte, mensaje: error.message });
      }
    }
  }

  if (detalles.length > 0) throw AppError.badRequest("Los datos enviados no son válidos", detalles);
  next();
};
