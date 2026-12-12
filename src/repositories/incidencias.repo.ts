// Repositorio: la ÚNICA capa que sabe que los datos están en SQL Server.
// Equivale al DbContext / repositorio de EF Core, pero escribiendo el SQL a mano.
//
// REGLA: los valores van SIEMPRE con .input() (@parametro), nunca concatenados en el texto.
// Así SQL Server los trata como datos y no como código: es lo que evita la inyección SQL.
import sql from "mssql";
import { getPool } from "../db/pool";
import type { CrearIncidenciaDto, EditarIncidenciaDto, FiltrosIncidencias } from "../schemas/incidencia.schema";
import { AppError } from "../utils/AppError";
import {
  ESTADOS,
  PRIORIDADES,
  type Comentario,
  type Estado,
  type Incidencia,
  type Paginado,
  type Prioridad,
  type ResumenIncidencias,
} from "../types/incidencia.types";

// ---------- De fila de SQL Server a tipo del dominio ----------
interface FilaIncidencia {
  Id: number;
  Titulo: string;
  Descripcion: string;
  Prioridad: Prioridad;
  Estado: Estado;
  ReportadoPorId: number;
  AsignadoAId: number | null;
  FechaCreacion: Date;
  FechaActualizacion: Date | null;
}

interface FilaComentario {
  Id: number;
  IncidenciaId: number;
  AutorId: number;
  Texto: string;
  Fecha: Date;
}

const aIncidencia = (f: FilaIncidencia): Incidencia => ({
  id: f.Id,
  titulo: f.Titulo,
  descripcion: f.Descripcion,
  prioridad: f.Prioridad,
  estado: f.Estado,
  reportadoPorId: f.ReportadoPorId,
  asignadoAId: f.AsignadoAId,
  fechaCreacion: f.FechaCreacion.toISOString(),
  fechaActualizacion: f.FechaActualizacion?.toISOString() ?? null,
});

const aComentario = (f: FilaComentario): Comentario => ({
  id: f.Id,
  incidenciaId: f.IncidenciaId,
  autorId: f.AutorId,
  texto: f.Texto,
  fecha: f.Fecha.toISOString(),
});

const COLUMNAS = `Id, Titulo, Descripcion, Prioridad, Estado, ReportadoPorId, AsignadoAId,
  FechaCreacion, FechaActualizacion`;

// Errores que lanza sp_CambiarEstadoIncidencia con THROW
const SP_NO_EXISTE = 50404;
const SP_TRANSICION_INVALIDA = 50409;

const nuevaPeticion = async () => (await getPool()).request();

// ---------- Funciones del repositorio ----------
export async function existeUsuario(id: number): Promise<boolean> {
  const peticion = await nuevaPeticion();
  const { recordset } = await peticion
    .input("id", sql.Int, id)
    .query("SELECT 1 AS Existe FROM dbo.Usuarios WHERE Id = @id");
  return recordset.length > 0;
}

// reportadoPor limita la lista a las incidencias de un usuario (undefined = todas)
export async function listar(filtros: FiltrosIncidencias, reportadoPor?: number): Promise<Paginado<Incidencia>> {
  const peticion = await nuevaPeticion();

  // Los trozos de SQL son textos fijos nuestros; lo que envía el usuario va solo en .input()
  const condiciones: string[] = [];
  if (filtros.estado !== undefined) {
    condiciones.push("Estado = @estado");
    peticion.input("estado", sql.NVarChar(15), filtros.estado);
  }
  if (filtros.prioridad !== undefined) {
    condiciones.push("Prioridad = @prioridad");
    peticion.input("prioridad", sql.NVarChar(10), filtros.prioridad);
  }
  if (filtros.asignadoA !== undefined) {
    condiciones.push("AsignadoAId = @asignadoA");
    peticion.input("asignadoA", sql.Int, filtros.asignadoA);
  }
  if (reportadoPor !== undefined) {
    condiciones.push("ReportadoPorId = @reportadoPor");
    peticion.input("reportadoPor", sql.Int, reportadoPor);
  }
  const where = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

  // Dos consultas en un solo viaje: el total y la página (OFFSET/FETCH = Skip/Take de LINQ)
  const resultado = await peticion
    .input("salto", sql.BigInt, (filtros.page - 1) * filtros.pageSize)
    .input("cantidad", sql.Int, filtros.pageSize)
    .query(`
      SELECT COUNT(*) AS Total FROM dbo.Incidencias ${where};

      SELECT ${COLUMNAS} FROM dbo.Incidencias ${where}
      ORDER BY Id DESC
      OFFSET @salto ROWS FETCH NEXT @cantidad ROWS ONLY;
    `);

  const [totales, filas] = resultado.recordsets as unknown as [{ Total: number }[], FilaIncidencia[]];
  return {
    data: filas.map(aIncidencia),
    page: filtros.page,
    pageSize: filtros.pageSize,
    total: totales[0].Total,
  };
}

export async function obtenerPorId(id: number): Promise<Incidencia | null> {
  const peticion = await nuevaPeticion();
  const { recordset } = await peticion
    .input("id", sql.Int, id)
    .query<FilaIncidencia>(`SELECT ${COLUMNAS} FROM dbo.Incidencias WHERE Id = @id`);
  return recordset[0] ? aIncidencia(recordset[0]) : null;
}

export async function obtenerComentarios(incidenciaId: number): Promise<Comentario[]> {
  const peticion = await nuevaPeticion();
  const { recordset } = await peticion
    .input("incidenciaId", sql.Int, incidenciaId)
    .query<FilaComentario>(`
      SELECT Id, IncidenciaId, AutorId, Texto, Fecha
      FROM dbo.Comentarios
      WHERE IncidenciaId = @incidenciaId
      ORDER BY Fecha, Id
    `);
  return recordset.map(aComentario);
}

export async function crear(dto: CrearIncidenciaDto, reportadoPorId: number): Promise<Incidencia> {
  const peticion = await nuevaPeticion();
  // OUTPUT INSERTED devuelve la fila recién creada, con el Id y los DEFAULT ya puestos.
  const { recordset } = await peticion
    .input("titulo", sql.NVarChar(150), dto.titulo)
    .input("descripcion", sql.NVarChar(sql.MAX), dto.descripcion)
    .input("prioridad", sql.NVarChar(10), dto.prioridad)
    .input("reportadoPorId", sql.Int, reportadoPorId)
    .input("asignadoAId", sql.Int, dto.asignadoAId ?? null)
    .query<FilaIncidencia>(`
      INSERT INTO dbo.Incidencias (Titulo, Descripcion, Prioridad, ReportadoPorId, AsignadoAId)
      OUTPUT INSERTED.*
      VALUES (@titulo, @descripcion, @prioridad, @reportadoPorId, @asignadoAId)
    `);
  return aIncidencia(recordset[0]);
}

export async function actualizar(id: number, dto: EditarIncidenciaDto): Promise<Incidencia | null> {
  const peticion = await nuevaPeticion();

  // Solo se actualizan los campos que llegaron
  const cambios = ["FechaActualizacion = SYSUTCDATETIME()"];
  if (dto.titulo !== undefined) {
    cambios.push("Titulo = @titulo");
    peticion.input("titulo", sql.NVarChar(150), dto.titulo);
  }
  if (dto.descripcion !== undefined) {
    cambios.push("Descripcion = @descripcion");
    peticion.input("descripcion", sql.NVarChar(sql.MAX), dto.descripcion);
  }
  if (dto.prioridad !== undefined) {
    cambios.push("Prioridad = @prioridad");
    peticion.input("prioridad", sql.NVarChar(10), dto.prioridad);
  }
  if (dto.asignadoAId !== undefined) {
    cambios.push("AsignadoAId = @asignadoAId");
    peticion.input("asignadoAId", sql.Int, dto.asignadoAId);
  }

  const { recordset } = await peticion.input("id", sql.Int, id).query<FilaIncidencia>(`
    UPDATE dbo.Incidencias SET ${cambios.join(", ")}
    OUTPUT INSERTED.*
    WHERE Id = @id
  `);
  return recordset[0] ? aIncidencia(recordset[0]) : null;
}

// La regla de la transición, la fecha y el comentario automático están en el procedimiento almacenado.
export async function cambiarEstado(
  id: number,
  nuevoEstado: Estado,
  usuarioId: number,
): Promise<Incidencia | null> {
  const peticion = await nuevaPeticion();
  try {
    await peticion
      .input("Id", sql.Int, id)
      .input("NuevoEstado", sql.NVarChar(15), nuevoEstado)
      .input("UsuarioId", sql.Int, usuarioId)
      .execute("dbo.sp_CambiarEstadoIncidencia");
  } catch (err) {
    if (err instanceof sql.RequestError) {
      if (err.number === SP_NO_EXISTE) return null;
      if (err.number === SP_TRANSICION_INVALIDA) throw AppError.conflict(err.message);
    }
    throw err;
  }
  return obtenerPorId(id);
}

export async function eliminar(id: number): Promise<boolean> {
  const peticion = await nuevaPeticion();
  // Los comentarios se borran solos por el ON DELETE CASCADE
  const { rowsAffected } = await peticion
    .input("id", sql.Int, id)
    .query("DELETE FROM dbo.Incidencias WHERE Id = @id");
  return rowsAffected[0] > 0;
}

export async function agregarComentario(
  incidenciaId: number,
  autorId: number,
  texto: string,
): Promise<Comentario> {
  const peticion = await nuevaPeticion();
  const { recordset } = await peticion
    .input("incidenciaId", sql.Int, incidenciaId)
    .input("autorId", sql.Int, autorId)
    .input("texto", sql.NVarChar(1000), texto)
    .query<FilaComentario>(`
      INSERT INTO dbo.Comentarios (IncidenciaId, AutorId, Texto)
      OUTPUT INSERTED.*
      VALUES (@incidenciaId, @autorId, @texto)
    `);
  return aComentario(recordset[0]);
}

export async function resumen(): Promise<ResumenIncidencias> {
  const peticion = await nuevaPeticion();
  const resultado = await peticion.execute("dbo.sp_ResumenIncidenciasPorEstado");

  // El procedimiento devuelve dos tablas: por estado y por prioridad
  const [filasEstado, filasPrioridad] = resultado.recordsets as unknown as [
    { Estado: Estado; Cantidad: number }[],
    { Prioridad: Prioridad; Cantidad: number }[],
  ];

  const porEstado = Object.fromEntries(
    ESTADOS.map((e) => [e, filasEstado.find((f) => f.Estado === e)?.Cantidad ?? 0]),
  ) as Record<Estado, number>;
  const porPrioridad = Object.fromEntries(
    PRIORIDADES.map((p) => [p, filasPrioridad.find((f) => f.Prioridad === p)?.Cantidad ?? 0]),
  ) as Record<Prioridad, number>;

  return { porEstado, porPrioridad, total: Object.values(porEstado).reduce((a, b) => a + b, 0) };
}

// Para GET /api/health: si la base no responde, lanza un error
export async function comprobarConexion(): Promise<void> {
  await (await nuevaPeticion()).query("SELECT 1 AS Ok");
}
