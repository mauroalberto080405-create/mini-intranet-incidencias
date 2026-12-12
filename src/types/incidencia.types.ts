// Tipos del dominio. Equivalen a las entidades/DTOs de C#.
// Los nombres coinciden con las columnas de SQL Server (en camelCase).

export const ESTADOS = ["abierta", "en_proceso", "resuelta", "cerrada"] as const;
export const PRIORIDADES = ["baja", "media", "alta"] as const;

export type Estado = (typeof ESTADOS)[number];
export type Prioridad = (typeof PRIORIDADES)[number];

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  area: string;
  esTecnico: boolean;
}

// Quién hace la petición. Sale del token, nunca del body.
export interface UsuarioSesion {
  id: number;
  esTecnico: boolean;
}

export interface Incidencia {
  id: number;
  titulo: string;
  descripcion: string;
  prioridad: Prioridad;
  estado: Estado;
  reportadoPorId: number;
  asignadoAId: number | null;
  fechaCreacion: string; // ISO 8601
  fechaActualizacion: string | null;
}

export interface Comentario {
  id: number;
  incidenciaId: number;
  autorId: number;
  texto: string;
  fecha: string; // ISO 8601
}

export interface IncidenciaConComentarios extends Incidencia {
  comentarios: Comentario[];
}

export interface Paginado<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ResumenIncidencias {
  porEstado: Record<Estado, number>;
  porPrioridad: Record<Prioridad, number>;
  total: number;
}
