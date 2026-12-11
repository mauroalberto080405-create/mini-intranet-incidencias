// Controller: traduce HTTP <-> service. Lee req (params, query, body), llama al service
// y decide el status de la respuesta. Como un [ApiController] de ASP.NET Core.
// En Express 5 los handlers async que lanzan errores los envían solos al errorHandler
// (en Express 4 había que usar try/catch + next(err)).
//
// NOTA Fase 1: la validación es manual y básica. En la Fase 3 se reemplaza por zod + middleware validate.
import type { Request, Response } from "express";
import * as service from "../services/incidencias.service";
import { AppError } from "../utils/AppError";
import {
  ESTADOS,
  PRIORIDADES,
  type EditarIncidenciaDto,
  type Estado,
  type Prioridad,
} from "../types/incidencia.types";

// ---------- Ayudantes de validación (temporales hasta zod) ----------
const MAX_INT = 2_147_483_647; // máximo de INT en SQL Server: un número mayor daría error 500

function enteroPositivo(valor: unknown, campo: string): number {
  const n = Number(valor);
  if (valor === undefined || valor === null || valor === "" || !Number.isInteger(n) || n <= 0 || n > MAX_INT) {
    throw AppError.badRequest(`'${campo}' debe ser un entero positivo`);
  }
  return n;
}

function textoRequerido(valor: unknown, campo: string, max: number): string {
  if (typeof valor !== "string" || valor.trim() === "") {
    throw AppError.badRequest(`'${campo}' es obligatorio`);
  }
  if (valor.length > max) throw AppError.badRequest(`'${campo}' admite como máximo ${max} caracteres`);
  return valor.trim();
}

function unoDe<T extends string>(valor: unknown, opciones: readonly T[], campo: string): T {
  if (typeof valor !== "string" || !opciones.includes(valor as T)) {
    throw AppError.badRequest(`'${campo}' debe ser uno de: ${opciones.join(", ")}`);
  }
  return valor as T;
}

const idDeRuta = (req: Request) => enteroPositivo(req.params.id, "id");

// ---------- Handlers ----------
export async function listar(req: Request, res: Response) {
  const { estado, prioridad, asignadoA, page, pageSize } = req.query;

  const resultado = await service.listar({
    estado: estado !== undefined ? unoDe<Estado>(estado, ESTADOS, "estado") : undefined,
    prioridad: prioridad !== undefined ? unoDe<Prioridad>(prioridad, PRIORIDADES, "prioridad") : undefined,
    asignadoA: asignadoA !== undefined ? enteroPositivo(asignadoA, "asignadoA") : undefined,
    page: page !== undefined ? enteroPositivo(page, "page") : 1,
    pageSize: pageSize !== undefined ? Math.min(enteroPositivo(pageSize, "pageSize"), 100) : 10,
  });
  res.json(resultado);
}

export async function obtener(req: Request, res: Response) {
  res.json(await service.obtenerDetalle(idDeRuta(req)));
}

export async function crear(req: Request, res: Response) {
  const body = req.body ?? {};
  const creada = await service.crear({
    titulo: textoRequerido(body.titulo, "titulo", 150),
    descripcion: textoRequerido(body.descripcion, "descripcion", 4000),
    prioridad: unoDe<Prioridad>(body.prioridad, PRIORIDADES, "prioridad"),
    reportadoPorId: enteroPositivo(body.reportadoPorId, "reportadoPorId"),
    asignadoAId: body.asignadoAId == null ? null : enteroPositivo(body.asignadoAId, "asignadoAId"),
  });
  res.status(201).location(`/api/incidencias/${creada.id}`).json(creada);
}

export async function editar(req: Request, res: Response) {
  const id = idDeRuta(req);
  const body = req.body ?? {};
  const dto: EditarIncidenciaDto = {};

  if (body.titulo !== undefined) dto.titulo = textoRequerido(body.titulo, "titulo", 150);
  if (body.descripcion !== undefined) dto.descripcion = textoRequerido(body.descripcion, "descripcion", 4000);
  if (body.prioridad !== undefined) dto.prioridad = unoDe<Prioridad>(body.prioridad, PRIORIDADES, "prioridad");
  if (body.asignadoAId !== undefined) {
    dto.asignadoAId = body.asignadoAId === null ? null : enteroPositivo(body.asignadoAId, "asignadoAId");
  }
  if (Object.keys(dto).length === 0) {
    throw AppError.badRequest("Envía al menos un campo: titulo, descripcion, prioridad o asignadoAId");
  }

  res.json(await service.editar(id, dto));
}

export async function cambiarEstado(req: Request, res: Response) {
  const id = idDeRuta(req);
  const body = req.body ?? {};
  const actualizada = await service.cambiarEstado(
    id,
    unoDe<Estado>(body.estado, ESTADOS, "estado"),
    enteroPositivo(body.usuarioId, "usuarioId"),
  );
  res.json(actualizada);
}

export async function eliminar(req: Request, res: Response) {
  await service.eliminar(idDeRuta(req));
  res.status(204).end();
}

export async function agregarComentario(req: Request, res: Response) {
  const id = idDeRuta(req);
  const body = req.body ?? {};
  const comentario = await service.agregarComentario(
    id,
    enteroPositivo(body.autorId, "autorId"),
    textoRequerido(body.texto, "texto", 1000),
  );
  res.status(201).json(comentario);
}

export async function resumen(_req: Request, res: Response) {
  res.json(await service.resumen());
}
