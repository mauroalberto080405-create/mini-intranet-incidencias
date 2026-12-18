import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Comentario, Estado, Incidencia, Prioridad } from './models';

export interface NuevaIncidencia {
  titulo: string;
  descripcion: string;
  prioridad: Prioridad;
  asignadoAId?: number | null; // solo técnicos
}

export type CambiosIncidencia = Partial<Pick<Incidencia, 'titulo' | 'descripcion' | 'prioridad' | 'asignadoAId'>>;

// Operaciones que modifican incidencias. Las lecturas se hacen con httpResource en cada pantalla.
// Quién reporta, comenta o cambia el estado no se envía: la API lo saca del token.
@Injectable({ providedIn: 'root' })
export class IncidenciasService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/incidencias';

  crear(datos: NuevaIncidencia): Observable<Incidencia> {
    return this.http.post<Incidencia>(this.url, datos);
  }

  editar(id: number, cambios: CambiosIncidencia): Observable<Incidencia> {
    return this.http.put<Incidencia>(`${this.url}/${id}`, cambios);
  }

  cambiarEstado(id: number, estado: Estado): Observable<Incidencia> {
    return this.http.patch<Incidencia>(`${this.url}/${id}/estado`, { estado });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  comentar(id: number, texto: string): Observable<Comentario> {
    return this.http.post<Comentario>(`${this.url}/${id}/comentarios`, { texto });
  }
}
