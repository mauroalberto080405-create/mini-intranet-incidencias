import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatFormField, MatLabel, MatError, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { camposCompactos } from '../../core/material-config';
import { mensajeDeError } from '../../core/errores';

const DEMO = [
  { nombre: 'Ana Torres', rol: 'Técnica', correo: 'ana.torres@empresa.test' },
  { nombre: 'Carla Díaz', rol: 'Empleada', correo: 'carla.diaz@empresa.test' },
];

@Component({
  selector: 'app-login',
  providers: [camposCompactos],
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatError,
    MatPrefix,
    MatSuffix,
    MatInput,
    MatIcon,
    MatButton,
    MatIconButton,
    MatProgressSpinner,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** ?motivo=expirada cuando la sesión caducó */
  readonly motivo = input<string>();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly verPassword = signal(false);
  protected readonly demo = DEMO;

  protected usarDemo(correo: string): void {
    this.form.setValue({ correo, password: 'Demo_1234' });
    this.error.set(null);
  }

  protected entrar(): void {
    if (this.form.invalid || this.enviando()) {
      this.form.markAllAsTouched();
      return;
    }
    const { correo, password } = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    this.auth.login(correo, password).subscribe({
      next: () => void this.router.navigate(['/incidencias']),
      error: (err: unknown) => {
        this.error.set(mensajeDeError(err));
        this.enviando.set(false);
      },
    });
  }
}
