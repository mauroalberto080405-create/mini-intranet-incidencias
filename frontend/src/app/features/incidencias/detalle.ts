import { DatePipe } from '@angular/common';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { mensajeDeError } from '../../core/errores';
import { CambiosIncidencia, IncidenciasService } from '../../core/incidencias.service';
import { Comentario, Estado, ESTADOS, ETIQUETA_ESTADO, IncidenciaDetalle } from '../../core/models';
import { UsuariosService } from '../../core/usuarios.service';
import { Avatar } from '../../shared/avatar';
import { ConfirmarDialogo, DatosConfirmacion } from '../../shared/confirmar-dialogo';
import { EstadoInsignia, PrioridadInsignia } from '../../shared/insignias';
import { EditarDialogo } from './editar-dialogo';

// Texto del comentario automático que crea sp_CambiarEstadoIncidencia
const PREFIJO_AUTOMATICO = 'Estado cambiado a ';

@Component({
  selector: 'app-detalle-incidencia',
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    MatButton,
    MatIcon,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
    MatProgressBar,
    Avatar,
    EstadoInsignia,
    PrioridadInsignia,
  ],
  templateUrl: './detalle.html',
  styleUrl: './detalle.scss',
})
export class DetalleIncidenciaPage {
  protected readonly auth = inject(AuthService);
  protected readonly usuarios = inject(UsuariosService);
  private readonly servicio = inject(IncidenciasService);
  private readonly dialogo = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly router = inject(Router);

  /** :id de la URL */
  readonly id = input.required<string>();

  protected readonly detalle = httpResource<IncidenciaDetalle>(() => `/api/incidencias/${this.id()}`);
  protected readonly incidencia = computed(() => (this.detalle.hasValue() ? this.detalle.value() : null));
  protected readonly errorCarga = computed(() => {
    const error = this.detalle.error();
    if (!error) return null;
    // 404 también cuando la incidencia es de otra persona: la API no revela que existe
    if (error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400)) return 'no-existe';
    return mensajeDeError(error);
  });

  protected readonly estados = ESTADOS;
  protected readonly etiquetaEstado = ETIQUETA_ESTADO;
  protected readonly guardando = signal(false);
  protected readonly comentario = new FormControl('', {
    nonNullable: true,
    // Sin required: el botón ya se desactiva vacío y así no sale en rojo tras publicar
    validators: [Validators.maxLength(1000)],
  });
  // El FormGroup hace que Angular gestione el envío; sin él, el navegador
  // haría un submit nativo y recargaría la página.
  protected readonly formComentario = new FormGroup({ texto: this.comentario });

  protected esAutomatico(c: Comentario): boolean {
    return c.texto.startsWith(PREFIJO_AUTOMATICO);
  }

  /** "Estado cambiado a en_proceso" → "En proceso" */
  protected estadoDelComentario(c: Comentario): string {
    const estado = c.texto.slice(PREFIJO_AUTOMATICO.length) as Estado;
    return ETIQUETA_ESTADO[estado] ?? estado;
  }

  // ---------- Acciones ----------

  protected comentar(): void {
    const texto = this.comentario.value.trim();
    const inc = this.incidencia();
    if (!inc || !texto) return;
    this.ejecutar(this.servicio.comentar(inc.id, texto), 'Comentario publicado', () => this.comentario.reset());
  }

  protected cambiarEstado(estado: Estado): void {
    const inc = this.incidencia();
    if (!inc || estado === inc.estado) return;
    this.ejecutar(this.servicio.cambiarEstado(inc.id, estado), `Estado cambiado a «${ETIQUETA_ESTADO[estado]}»`);
  }

  protected asignar(asignadoAId: number | null): void {
    const inc = this.incidencia();
    if (!inc || asignadoAId === inc.asignadoAId) return;
    const nombre = this.usuarios.buscar(asignadoAId)?.nombre;
    this.ejecutar(
      this.servicio.editar(inc.id, { asignadoAId }),
      nombre ? `Asignada a ${nombre}` : 'Ahora no tiene responsable',
    );
  }

  protected editar(): void {
    const inc = this.incidencia();
    if (!inc) return;
    this.dialogo
      .open<EditarDialogo, IncidenciaDetalle, CambiosIncidencia>(EditarDialogo, { data: inc, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((cambios) => {
        if (cambios) this.ejecutar(this.servicio.editar(inc.id, cambios), 'Cambios guardados');
      });
  }

  protected eliminar(): void {
    const inc = this.incidencia();
    if (!inc) return;
    this.dialogo
      .open<ConfirmarDialogo, DatosConfirmacion, boolean>(ConfirmarDialogo, {
        data: {
          titulo: `¿Eliminar la incidencia #${inc.id}?`,
          mensaje: 'Se borrarán también sus comentarios. Esta acción no se puede deshacer.',
          accion: 'Eliminar',
        },
      })
      .afterClosed()
      .subscribe((confirmado) => {
        if (!confirmado) return;
        this.guardando.set(true);
        this.servicio.eliminar(inc.id).subscribe({
          next: () => {
            this.aviso.open(`Incidencia #${inc.id} eliminada`, 'Cerrar', { duration: 4000 });
            void this.router.navigate(['/incidencias']);
          },
          error: (err: unknown) => this.fallo(err),
        });
      });
  }

  /** Lanza una operación, avisa del resultado y recarga el detalle */
  private ejecutar(operacion: Observable<unknown>, exito: string, despues?: () => void): void {
    this.guardando.set(true);
    operacion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.aviso.open(exito, 'Cerrar', { duration: 3000 });
        despues?.();
        this.detalle.reload();
      },
      error: (err: unknown) => this.fallo(err),
    });
  }

  private fallo(err: unknown): void {
    this.guardando.set(false);
    this.aviso.open(mensajeDeError(err), 'Cerrar', { duration: 6000 });
    this.detalle.reload(); // vuelve a mostrar el valor real si un desplegable quedó cambiado
  }
}
