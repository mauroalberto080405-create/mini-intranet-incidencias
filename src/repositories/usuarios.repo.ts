import sql from "mssql";
import { getPool } from "../db/pool";
import type { Usuario } from "../types/incidencia.types";

interface FilaUsuario {
  Id: number;
  Nombre: string;
  Correo: string;
  Area: string;
  EsTecnico: boolean;
  PasswordHash: string;
}

// El hash va aparte del usuario para que sea difícil enviarlo al cliente por descuido.
export async function buscarPorCorreo(
  correo: string,
): Promise<{ usuario: Usuario; passwordHash: string } | null> {
  const { recordset } = await (await getPool())
    .request()
    .input("correo", sql.NVarChar(150), correo)
    .query<FilaUsuario>(`
      SELECT Id, Nombre, Correo, Area, EsTecnico, PasswordHash
      FROM dbo.Usuarios
      WHERE Correo = @correo
    `);
  const f = recordset[0];
  if (!f) return null;
  return {
    usuario: { id: f.Id, nombre: f.Nombre, correo: f.Correo, area: f.Area, esTecnico: f.EsTecnico },
    passwordHash: f.PasswordHash,
  };
}

// Todos los usuarios, sin el hash: la consulta ni siquiera lo pide.
export async function listar(): Promise<Usuario[]> {
  const { recordset } = await (await getPool())
    .request()
    .query<Omit<FilaUsuario, "PasswordHash">>(
      "SELECT Id, Nombre, Correo, Area, EsTecnico FROM dbo.Usuarios ORDER BY Nombre",
    );
  return recordset.map((f) => ({ id: f.Id, nombre: f.Nombre, correo: f.Correo, area: f.Area, esTecnico: f.EsTecnico }));
}
