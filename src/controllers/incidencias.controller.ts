// Controller: traduce HTTP <-> service. Toma los datos ya validados, llama al service
// y decide el status de la respuesta. Como un [ApiController] de ASP.NET Core.
// En Express 5 los handlers async que lanzan errores los envían solos al errorHandler
// (en Express 4 había que usar try/catch + next(err)).
//
// res.locals.params/query/body los rellena el middleware validate, y res.locals.usuario el
// middleware autenticar (ver routes/).
import type { Request, Response } from "express";
import * as service from "../services/incidencias.service";
import type {
  CambiarEstadoDto,
  ComentarioDto,
  CrearIncidenciaDto,
  EditarIncidenciaDto,
  FiltrosIncidencias,
  IdParams,
} from "../schemas/incidencia.schema";
import type { UsuarioSesion } from "../types/incidencia.types";

const sesion = (res: Response) => res.locals.usuario as UsuarioSesion;

export async function listar(_req: Request, res: Response) {
  const filtros = res.locals.query as FiltrosIncidencias;
  res.json(await service.listar(filtros, sesion(res)));
}

export async function obtener(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.json(await service.obtenerDetalle(id, sesion(res)));
}

export async function crear(_req: Request, res: Response) {
  const dto = res.locals.body as CrearIncidenciaDto;
  const creada = await service.crear(dto, sesion(res));
  res.status(201).location(`/api/incidencias/${creada.id}`).json(creada);
}

export async function editar(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  const dto = res.locals.body as EditarIncidenciaDto;
  res.json(await service.editar(id, dto));
}

export async function cambiarEstado(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  const { estado } = res.locals.body as CambiarEstadoDto;
  res.json(await service.cambiarEstado(id, estado, sesion(res)));
}

export async function eliminar(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  await service.eliminar(id);
  res.status(204).end();
}

export async function agregarComentario(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  const { texto } = res.locals.body as ComentarioDto;
  res.status(201).json(await service.agregarComentario(id, texto, sesion(res)));
}

export async function resumen(_req: Request, res: Response) {
  res.json(await service.resumen());
}
