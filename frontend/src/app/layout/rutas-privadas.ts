import { MatPaginatorIntl } from '@angular/material/paginator';
import { Routes } from '@angular/router';
import { tecnicoGuard } from '../core/guards';
import { camposCompactos } from '../core/material-config';
import { PaginadorEnEspanol } from '../core/paginador-es';
import { Shell } from './shell';

// Rutas que necesitan sesión. Se cargan con loadChildren desde app.routes,
// así este archivo (y la configuración de Material) no pesa en la pantalla de login.
export const RUTAS_PRIVADAS: Routes = [
  {
    path: '',
    component: Shell,
    providers: [camposCompactos, { provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'incidencias' },
      {
        path: 'incidencias',
        title: 'Incidencias',
        loadComponent: () => import('../features/incidencias/lista').then((m) => m.ListaIncidenciasPage),
      },
      {
        path: 'incidencias/nueva', // antes de :id, si no "nueva" se tomaría como un id
        title: 'Nueva incidencia',
        loadComponent: () => import('../features/incidencias/nueva').then((m) => m.NuevaIncidenciaPage),
      },
      {
        path: 'incidencias/:id',
        title: 'Detalle de incidencia',
        loadComponent: () => import('../features/incidencias/detalle').then((m) => m.DetalleIncidenciaPage),
      },
      {
        path: 'panel',
        title: 'Panel',
        canActivate: [tecnicoGuard],
        loadComponent: () => import('../features/panel/panel').then((m) => m.PanelPage),
      },
    ],
  },
];
