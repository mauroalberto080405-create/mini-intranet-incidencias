// Rutas: conectan método + URL con su validación y con el handler del controller.
// Un Router de Express es como un APIRouter de FastAPI o el [Route("api/incidencias")] de un controller .NET.
import { Router } from "express";
import * as ctrl from "../controllers/incidencias.controller";
import { autenticar, soloTecnicos } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import {
  cambiarEstadoSchema,
  comentarioSchema,
  crearSchema,
  editarSchema,
  idParamsSchema as params,
  listarQuerySchema,
} from "../schemas/incidencia.schema";

export const incidenciasRouter = Router();

incidenciasRouter.use(autenticar); // todas las rutas de este router necesitan token

incidenciasRouter.get("/", validate({ query: listarQuerySchema }), ctrl.listar);
incidenciasRouter.get("/:id", validate({ params }), ctrl.obtener);
incidenciasRouter.post("/", validate({ body: crearSchema }), ctrl.crear);
incidenciasRouter.put("/:id", soloTecnicos, validate({ params, body: editarSchema }), ctrl.editar);
incidenciasRouter.patch("/:id/estado", soloTecnicos, validate({ params, body: cambiarEstadoSchema }), ctrl.cambiarEstado);
incidenciasRouter.delete("/:id", soloTecnicos, validate({ params }), ctrl.eliminar);
incidenciasRouter.post("/:id/comentarios", validate({ params, body: comentarioSchema }), ctrl.agregarComentario);

export const reportesRouter = Router();

reportesRouter.get("/resumen", autenticar, soloTecnicos, ctrl.resumen);
