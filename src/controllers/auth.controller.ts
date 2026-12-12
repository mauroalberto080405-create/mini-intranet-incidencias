import type { Request, Response } from "express";
import type { LoginDto } from "../schemas/auth.schema";
import * as authService from "../services/auth.service";

export async function login(_req: Request, res: Response) {
  const resultado = await authService.login(res.locals.body as LoginDto);
  res.set("Cache-Control", "no-store").json(resultado); // que nadie guarde el token en caché
}
