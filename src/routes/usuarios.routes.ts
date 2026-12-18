import { Router } from "express";
import * as ctrl from "../controllers/usuarios.controller";
import { autenticar } from "../middlewares/auth";

export const usuariosRouter = Router();

usuariosRouter.get("/", autenticar, ctrl.listar);
