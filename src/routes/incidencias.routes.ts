// Rutas: solo conectan método + URL con el handler del controller.
// Un Router de Express es como un APIRouter de FastAPI o el [Route("api/incidencias")] de un controller .NET.
import { Router } from "express";
import * as ctrl from "../controllers/incidencias.controller";

export const incidenciasRouter = Router();

incidenciasRouter.get("/", ctrl.listar);
incidenciasRouter.get("/:id", ctrl.obtener);
incidenciasRouter.post("/", ctrl.crear);
incidenciasRouter.put("/:id", ctrl.editar);
incidenciasRouter.patch("/:id/estado", ctrl.cambiarEstado);
incidenciasRouter.delete("/:id", ctrl.eliminar);
incidenciasRouter.post("/:id/comentarios", ctrl.agregarComentario);

export const reportesRouter = Router();

reportesRouter.get("/resumen", ctrl.resumen);
