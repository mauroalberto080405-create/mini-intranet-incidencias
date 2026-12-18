import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { mensajeDeError } from '../../core/errores';
import { IncidenciasService, NuevaIncidencia } from '../../core/incidencias.service';
import { Prioridad } from '../../core/models';
import { UsuariosService } from '../../core/usuarios.service';

const OPCIONES_PRIORIDAD: { valor: Prioridad; titulo: string; ayuda: string; icono: string }[] = [
  { valor: 'baja', titulo: 'Baja', ayuda: 'Molesta, pero puedo seguir trabajando', icono: 'keyboard_arrow_down' },
  { valor: 'media', titulo: 'Media', ayuda: 'Me retrasa o afecta a parte de mi trabajo', icono: 'drag_handle' },
  { valor: 'alta', titulo: 'Alta', ayuda: 'No puedo trabajar o afecta a varias personas', icono: 'keyboard_double_arrow_up' },
];

@Component({
  selector: 'app-nueva-incidencia',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormField,
    MatLabel,
    MatError,
    MatHint,
    MatInput,
    MatSelect,
    MatOption,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatIcon,
  ],
  templateUrl: './nueva.html',
  styleUrl: './nueva.scss',
})
export class NuevaIncidenciaPage {
  protected readonly auth = inject(AuthService);
  protected readonly usuarios = inject(UsuariosService);
  private readonly servicio = inject(IncidenciasService);
  private readonly router = inject(Router);
  private readonly aviso = inject(MatSnackBar);

  protected readonly opciones = OPCIONES_PRIORIDAD;
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  // Mismas reglas que el esquema zod de la API (crearSchema)
  protected readonly form = inject(FormBuilder).group({
    titulo: ['', [Validators.required, Validators.maxLength(150)]],
    descripcion: ['', [Validators.required, Validators.maxLength(4000)]],
    prioridad: ['media' as Prioridad, Validators.required],
    asignadoAId: [null as number | null],
  });

  protected crear(): void {
    if (this.form.invalid || this.enviando()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos: NuevaIncidencia = {
      titulo: v.titulo!.trim(),
      descripcion: v.descripcion!.trim(),
      prioridad: v.prioridad!,
    };
    // Solo un técnico puede asignar; un empleado ni siquiera envía el campo
    if (this.auth.esTecnico() && v.asignadoAId !== null) datos.asignadoAId = v.asignadoAId;

    this.enviando.set(true);
    this.error.set(null);
    this.servicio.crear(datos).subscribe({
      next: (creada) => {
        this.aviso.open(`Incidencia #${creada.id} creada`, 'Cerrar', { duration: 4000 });
        void this.router.navigate(['/incidencias', creada.id]);
      },
      error: (err: unknown) => {
        this.error.set(mensajeDeError(err));
        this.enviando.set(false);
      },
    });
  }
}
