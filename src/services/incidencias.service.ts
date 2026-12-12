// Service: reglas de negocio. No sabe nada de HTTP (req/res) ni de SQL.
// Igual que un Service en ASP.NET Core inyectado en el Controller.
import * as repo from "../repositories/incidencias.repo";
import type { CrearIncidenciaDto, EditarIncidenciaDto, FiltrosIncidencias } from "../schemas/incidencia.schema";
import { AppError } from "../utils/AppError";
import type {
  Comentario,
  Estado,
  Incidencia,
  IncidenciaConComentarios,
  Paginado,
  ResumenIncidencias,
} from "../types/incidencia.types";

async function asegurarUsuario(id: number, campo: string): Promise<void> {
  if (!(await repo.existeUsuario(id))) {
    throw AppError.badRequest(`El usuario indicado en '${campo}' no existe (id ${id})`);
  }
}

export async function listar(filtros: FiltrosIncidencias): Promise<Paginado<Incidencia>> {
  return repo.listar(filtros);
}

export async function obtenerDetalle(id: number): Promise<IncidenciaConComentarios> {
  const incidencia = await repo.obtenerPorId(id);
  if (!incidencia) throw AppError.notFound(`No existe la incidencia ${id}`);
  const comentarios = await repo.obtenerComentarios(id);
  return { ...incidencia, comentarios };
}

export async function crear(dto: CrearIncidenciaDto): Promise<Incidencia> {
  await asegurarUsuario(dto.reportadoPorId, "reportadoPorId");
  if (dto.asignadoAId != null) await asegurarUsuario(dto.asignadoAId, "asignadoAId");
  return repo.crear(dto);
}

export async function editar(id: number, dto: EditarIncidenciaDto): Promise<Incidencia> {
  if (dto.asignadoAId != null) await asegurarUsuario(dto.asignadoAId, "asignadoAId");
  const actualizada = await repo.actualizar(id, dto);
  if (!actualizada) throw AppError.notFound(`No existe la incidencia ${id}`);
  return actualizada;
}

export async function cambiarEstado(id: number, estado: Estado, usuarioId: number): Promise<Incidencia> {
  await asegurarUsuario(usuarioId, "usuarioId");
  const actualizada = await repo.cambiarEstado(id, estado, usuarioId);
  if (!actualizada) throw AppError.notFound(`No existe la incidencia ${id}`);
  return actualizada;
}

export async function eliminar(id: number): Promise<void> {
  const eliminada = await repo.eliminar(id);
  if (!eliminada) throw AppError.notFound(`No existe la incidencia ${id}`);
}

export async function agregarComentario(id: number, autorId: number, texto: string): Promise<Comentario> {
  if (!(await repo.obtenerPorId(id))) throw AppError.notFound(`No existe la incidencia ${id}`);
  await asegurarUsuario(autorId, "autorId");
  return repo.agregarComentario(id, autorId, texto);
}

export async function resumen(): Promise<ResumenIncidencias> {
  return repo.resumen();
}
