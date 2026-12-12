// Esquemas zod: describen qué datos acepta cada endpoint.
// Los tipos (DTO) se sacan del esquema con z.infer, así la validación y el tipo nunca se contradicen.
import { z } from "../config/zod";
import { ESTADOS, PRIORIDADES } from "../types/incidencia.types";

const MAX_INT = 2_147_483_647; // máximo de INT en SQL Server

// En el body (JSON) un id debe ser un número de verdad.
const id = z.number().int().positive().max(MAX_INT);
// En la URL todo llega como texto ("5"), por eso ahí se convierte con coerce.
const idEnUrl = z.coerce.number().int().positive().max(MAX_INT);

const titulo = z.string().trim().min(1).max(150);
const descripcion = z.string().trim().min(1).max(4000);
const prioridad = z.enum(PRIORIDADES);
const estado = z.enum(ESTADOS);

export const idParamsSchema = z.object({ id: idEnUrl });

export const listarQuerySchema = z.object({
  estado: estado.optional(),
  prioridad: prioridad.optional(),
  asignadoA: idEnUrl.optional(),
  page: idEnUrl.default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

// Quién reporta, comenta o cambia el estado no se pide aquí: sale del token.
export const crearSchema = z.object({
  titulo,
  descripcion,
  prioridad,
  asignadoAId: id.nullable().optional(),
});

export const editarSchema = z
  .object({ titulo, descripcion, prioridad, asignadoAId: id.nullable() })
  .partial()
  .refine((dto) => Object.keys(dto).length > 0, {
    message: "Envía al menos un campo: titulo, descripcion, prioridad o asignadoAId",
  });

export const cambiarEstadoSchema = z.object({ estado });

export const comentarioSchema = z.object({
  texto: z.string().trim().min(1).max(1000),
});

export type IdParams = z.infer<typeof idParamsSchema>;
export type FiltrosIncidencias = z.infer<typeof listarQuerySchema>;
export type CrearIncidenciaDto = z.infer<typeof crearSchema>;
export type EditarIncidenciaDto = z.infer<typeof editarSchema>;
export type CambiarEstadoDto = z.infer<typeof cambiarEstadoSchema>;
export type ComentarioDto = z.infer<typeof comentarioSchema>;
