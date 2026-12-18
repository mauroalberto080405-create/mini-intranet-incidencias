import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { mensajeDeError } from '../../core/errores';
import {
  ESTADOS,
  ETIQUETA_ESTADO,
  ETIQUETA_PRIORIDAD,
  Incidencia,
  Paginado,
  PRIORIDADES,
} from '../../core/models';
import { UsuariosService } from '../../core/usuarios.service';
import { Avatar } from '../../shared/avatar';
import { EstadoInsignia, PrioridadInsignia } from '../../shared/insignias';

// Los parámetros de la URL llegan como texto (o undefined si no están).
const enteroPositivo = (porDefecto: number) => (valor: string | undefined) => {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : porDefecto;
};

@Component({
  selector: 'app-lista-incidencias',
  imports: [
    DatePipe,
    RouterLink,
    MatTableModule,
    MatPaginator,
    MatProgressBar,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    MatButton,
    MatIcon,
    Avatar,
    EstadoInsignia,
    PrioridadInsignia,
  ],
  templateUrl: './lista.html',
  styleUrl: './lista.scss',
})
export class ListaIncidenciasPage {
  protected readonly auth = inject(AuthService);
  protected readonly usuarios = inject(UsuariosService);
  private readonly router = inject(Router);

  // Filtros: vienen de la URL (?estado=abierta&page=2) gracias a withComponentInputBinding
  readonly estado = input<string>();
  readonly prioridad = input<string>();
  readonly asignadoA = input<string>();
  readonly page = input(1, { transform: enteroPositivo(1) });
  readonly pageSize = input(10, { transform: enteroPositivo(10) });

  protected readonly estados = ESTADOS;
  protected readonly prioridades = PRIORIDADES;
  protected readonly etiquetaEstado = ETIQUETA_ESTADO;
  protected readonly etiquetaPrioridad = ETIQUETA_PRIORIDAD;

  // httpResource vuelve a pedir la lista cada vez que cambia un filtro
  protected readonly resultado = httpResource<Paginado<Incidencia>>(() => {
    const params: Record<string, string | number> = { page: this.page(), pageSize: this.pageSize() };
    if (this.estado()) params['estado'] = this.estado()!;
    if (this.prioridad()) params['prioridad'] = this.prioridad()!;
    if (this.asignadoA()) params['asignadoA'] = this.asignadoA()!;
    return { url: '/api/incidencias', params };
  });

  // value() lanza un error si la petición falló: por eso se pregunta antes con hasValue()
  private readonly pagina = computed(() => (this.resultado.hasValue() ? this.resultado.value() : null));
  protected readonly filas = computed(() => this.pagina()?.data ?? []);
  protected readonly total = computed(() => this.pagina()?.total ?? 0);
  protected readonly error = computed(() => {
    const error = this.resultado.error();
    return error ? mensajeDeError(error) : null;
  });
  protected readonly hayFiltros = computed(() => !!(this.estado() || this.prioridad() || this.asignadoA()));

  protected readonly columnas = computed(() =>
    this.auth.esTecnico()
      ? ['id', 'titulo', 'estado', 'prioridad', 'reportadoPor', 'asignadoA', 'fecha']
      : ['id', 'titulo', 'estado', 'prioridad', 'asignadoA', 'fecha'],
  );

  /** Cambia filtros en la URL; al filtrar se vuelve a la primera página */
  protected filtrar(cambios: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      queryParams: { page: null, ...cambios },
      queryParamsHandling: 'merge',
    });
  }

  protected limpiarFiltros(): void {
    this.filtrar({ estado: null, prioridad: null, asignadoA: null });
  }

  protected cambiarPagina({ pageIndex, pageSize }: PageEvent): void {
    this.filtrar({ page: pageIndex + 1, pageSize });
  }

  protected abrir(incidencia: Incidencia): void {
    void this.router.navigate(['/incidencias', incidencia.id]);
  }
}
