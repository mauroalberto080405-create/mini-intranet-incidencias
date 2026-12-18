import * as usuariosRepo from "../repositories/usuarios.repo";
import type { Usuario } from "../types/incidencia.types";

// Lista de usuarios para mostrar nombres y elegir responsables en el frontend.
export async function listar(): Promise<Usuario[]> {
  return usuariosRepo.listar();
}
