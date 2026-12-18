import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// Los guards solo mejoran la experiencia (no mostrar pantallas que darían error).
// Quien de verdad protege los datos es la API, que comprueba el token y el rol.

export const authGuard: CanActivateFn = () =>
  inject(AuthService).autenticado() || inject(Router).createUrlTree(['/login']);

export const invitadoGuard: CanActivateFn = () =>
  !inject(AuthService).autenticado() || inject(Router).createUrlTree(['/incidencias']);

export const tecnicoGuard: CanActivateFn = () =>
  inject(AuthService).esTecnico() || inject(Router).createUrlTree(['/incidencias']);
