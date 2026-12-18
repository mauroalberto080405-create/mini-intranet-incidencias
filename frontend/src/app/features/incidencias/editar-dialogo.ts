import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { CambiosIncidencia } from '../../core/incidencias.service';
import { ETIQUETA_PRIORIDAD, Incidencia, PRIORIDADES } from '../../core/models';

// Edita título, descripción y prioridad. Devuelve solo los campos que cambiaron.
@Component({
  selector: 'app-editar-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatLabel,
    MatError,
    MatHint,
    MatInput,
  ],
  template: `
    <h2 mat-dialog-title>Editar incidencia #{{ incidencia.id }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <mat-form-field appearance="outline">
          <mat-label>Título</mat-label>
          <input matInput formControlName="titulo" maxlength="150" />
          <mat-hint align="end">{{ form.controls.titulo.value.length }}/150</mat-hint>
          <mat-error>El título es obligatorio</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Descripción</mat-label>
          <textarea matInput formControlName="descripcion" rows="5" maxlength="4000"></textarea>
          <mat-error>La descripción es obligatoria</mat-error>
        </mat-form-field>

        <div class="grupo">
          <span id="editar-prioridad">Prioridad</span>
          <mat-button-toggle-group formControlName="prioridad" aria-labelledby="editar-prioridad">
            @for (p of prioridades; track p) {
              <mat-button-toggle [value]="p">{{ etiquetas[p] }}</mat-button-toggle>
            }
          </mat-button-toggle-group>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || form.pristine">Guardar cambios</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: min(520px, 80vw);
      padding-top: 8px !important;
    }

    .grupo {
      display: flex;
      flex-direction: column;
      gap: 8px;

      span { font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    }
  `,
})
export class EditarDialogo {
  protected readonly incidencia = inject<Incidencia>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<EditarDialogo, CambiosIncidencia>);
  protected readonly prioridades = PRIORIDADES;
  protected readonly etiquetas = ETIQUETA_PRIORIDAD;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    titulo: [this.incidencia.titulo, [Validators.required, Validators.maxLength(150)]],
    descripcion: [this.incidencia.descripcion, [Validators.required, Validators.maxLength(4000)]],
    prioridad: [this.incidencia.prioridad],
  });

  protected guardar(): void {
    if (this.form.invalid) return;
    const valores = this.form.getRawValue();
    const cambios: CambiosIncidencia = {};
    if (valores.titulo.trim() !== this.incidencia.titulo) cambios.titulo = valores.titulo.trim();
    if (valores.descripcion.trim() !== this.incidencia.descripcion) cambios.descripcion = valores.descripcion.trim();
    if (valores.prioridad !== this.incidencia.prioridad) cambios.prioridad = valores.prioridad;
    this.ref.close(Object.keys(cambios).length > 0 ? cambios : undefined);
  }
}
