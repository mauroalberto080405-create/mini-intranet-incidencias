import { Routes } from '@angular/router';
import { authGuard, invitadoGuard } from './core/guards';

// Todo se carga solo cuando se visita (lazy loading): la carga inicial
// solo lleva Angular, el router, la sesión y los guards.
export const routes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión · Incidencias',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./features/login/login').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadChildren: () => import('./layout/rutas-privadas').then((m) => m.RUTAS_PRIVADAS),
  },
  { path: '**', redirectTo: '' },
];
