import type { RequestHandler } from "express";
import { verificarToken } from "../services/auth.service";
import type { UsuarioSesion } from "../types/incidencia.types";
import { AppError } from "../utils/AppError";

// 401: no sé quién eres. Lee "Authorization: Bearer <token>" y deja el usuario en res.locals.usuario.
// Equivale a [Authorize] con AddJwtBearer en ASP.NET Core, o a Depends(get_current_user) en FastAPI.
export const autenticar: RequestHandler = (req, res, next) => {
  res.set("WWW-Authenticate", "Bearer"); // el estándar pide indicar cómo autenticarse cuando se responde 401
  const [tipo, token] = (req.headers.authorization ?? "").split(" ");
  if (tipo.toLowerCase() !== "bearer" || !token) {
    throw AppError.unauthorized("Inicia sesión y envía la cabecera Authorization: Bearer <token>");
  }
  res.locals.usuario = verificarToken(token);
  res.removeHeader("WWW-Authenticate");
  next();
};

// 403: sé quién eres, pero no tienes permiso. Va siempre después de autenticar.
// Equivale a [Authorize(Roles = "Tecnico")].
export const soloTecnicos: RequestHandler = (_req, res, next) => {
  const usuario = res.locals.usuario as UsuarioSesion;
  if (!usuario.esTecnico) throw AppError.forbidden("Solo el personal técnico puede hacer esto");
  next();
};
