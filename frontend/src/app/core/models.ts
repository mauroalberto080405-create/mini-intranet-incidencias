// Tipos de la API. Son los mismos que src/types/incidencia.types.ts del backend
// (y los que describe /api/docs.json).

export const ESTADOS = ['abierta', 'en_proceso', 'resuelta', 'cerrada'] as const;
export const PRIORIDADES = ['alta', 'media', 'baja'] as const;

export type Estado = (typeof ESTADOS)[number];
export type Prioridad = (typeof PRIORIDADES)[number];

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  abierta: 'Abierta',
  en_proceso: 'En proceso',
  resuelta: 'Resuelta',
  cerrada: 'Cerrada',
};

export const ETIQUETA_PRIORIDAD: Record<Prioridad, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  area: string;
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
  fechaCreacion: string; // ISO 8601, UTC
  fechaActualizacion: string | null;
}

export interface Comentario {
  id: number;
  incidenciaId: number;
  autorId: number;
  texto: string;
  fecha: string;
}

export interface IncidenciaDetalle extends Incidencia {
  comentarios: Comentario[];
}

export interface Paginado<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Resumen {
  porEstado: Record<Estado, number>;
  porPrioridad: Record<Prioridad, number>;
  total: number;
}

export interface LoginRespuesta {
  token: string;
  expiraEnSegundos: number;
  usuario: Usuario;
}
