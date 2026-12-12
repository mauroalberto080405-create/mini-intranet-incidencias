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
  UsuarioSesion,
} from "../types/incidencia.types";

async function asegurarUsuario(id: number, campo: string): Promise<void> {
  if (!(await repo.existeUsuario(id))) {
    throw AppError.badRequest(`El usuario indicado en '${campo}' no existe (id ${id})`);
  }
}

// Un técnico ve todas las incidencias; un empleado, solo las que reportó.
// Si no es suya se responde 404 y no 403, para no confirmar que existe.
async function obtenerVisible(id: number, usuario: UsuarioSesion): Promise<Incidencia> {
  const incidencia = await repo.obtenerPorId(id);
  if (!incidencia || (!usuario.esTecnico && incidencia.reportadoPorId !== usuario.id)) {
    throw AppError.notFound(`No existe la incidencia ${id}`);
  }
  return incidencia;
}

export async function listar(filtros: FiltrosIncidencias, usuario: UsuarioSesion): Promise<Paginado<Incidencia>> {
  return repo.listar(filtros, usuario.esTecnico ? undefined : usuario.id);
}

export async function obtenerDetalle(id: number, usuario: UsuarioSesion): Promise<IncidenciaConComentarios> {
  const incidencia = await obtenerVisible(id, usuario);
  const comentarios = await repo.obtenerComentarios(id);
  return { ...incidencia, comentarios };
}

export async function crear(dto: CrearIncidenciaDto, usuario: UsuarioSesion): Promise<Incidencia> {
  if (dto.asignadoAId != null) {
    if (!usuario.esTecnico) throw AppError.forbidden("Solo el personal técnico puede asignar responsables");
    await asegurarUsuario(dto.asignadoAId, "asignadoAId");
  }
  return repo.crear(dto, usuario.id);
}

export async function editar(id: number, dto: EditarIncidenciaDto): Promise<Incidencia> {
  if (dto.asignadoAId != null) await asegurarUsuario(dto.asignadoAId, "asignadoAId");
  const actualizada = await repo.actualizar(id, dto);
  if (!actualizada) throw AppError.notFound(`No existe la incidencia ${id}`);
  return actualizada;
}

export async function cambiarEstado(id: number, estado: Estado, usuario: UsuarioSesion): Promise<Incidencia> {
  const actualizada = await repo.cambiarEstado(id, estado, usuario.id);
  if (!actualizada) throw AppError.notFound(`No existe la incidencia ${id}`);
  return actualizada;
}

export async function eliminar(id: number): Promise<void> {
  const eliminada = await repo.eliminar(id);
  if (!eliminada) throw AppError.notFound(`No existe la incidencia ${id}`);
}

export async function agregarComentario(id: number, texto: string, usuario: UsuarioSesion): Promise<Comentario> {
  await obtenerVisible(id, usuario);
  return repo.agregarComentario(id, usuario.id, texto);
}

export async function resumen(): Promise<ResumenIncidencias> {
  return repo.resumen();
}
