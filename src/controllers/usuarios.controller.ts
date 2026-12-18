import type { Request, Response } from "express";
import * as usuariosService from "../services/usuarios.service";

export async function listar(_req: Request, res: Response) {
  res.json(await usuariosService.listar());
}
