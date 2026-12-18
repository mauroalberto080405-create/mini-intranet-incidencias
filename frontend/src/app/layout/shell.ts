import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Avatar } from '../shared/avatar';

// Marco común de las pantallas con sesión: barra superior y contenido.
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButton, MatIcon, MatMenu, MatMenuItem, MatMenuTrigger, MatDivider, Avatar],
  template: `
    <header class="barra">
      <div class="contenido">
        <a class="marca" routerLink="/incidencias">
          <span class="logo"><mat-icon>support_agent</mat-icon></span>
          <span class="nombre">Incidencias</span>
        </a>

        <nav aria-label="Principal">
          <a routerLink="/incidencias" routerLinkActive="activo">Incidencias</a>
          @if (auth.esTecnico()) {
            <a routerLink="/panel" routerLinkActive="activo">Panel</a>
          }
        </nav>

        @if (auth.usuario(); as u) {
          <button mat-button class="usuario" [matMenuTriggerFor]="menu" aria-label="Menú de usuario">
            <app-avatar [nombre]="u.nombre" [tamano]="32" />
            <span class="datos">
              <strong>{{ u.nombre }}</strong>
              <small>{{ u.esTecnico ? 'Técnico' : 'Empleado' }} · {{ u.area }}</small>
            </span>
            <mat-icon iconPositionEnd>expand_more</mat-icon>
          </button>

          <mat-menu #menu="matMenu" xPosition="before">
            <div class="menu-cabecera">
              <strong>{{ u.nombre }}</strong>
              <span>{{ u.correo }}</span>
            </div>
            <mat-divider />
            <button mat-menu-item (click)="auth.cerrarSesion()">
              <mat-icon>logout</mat-icon>
              Cerrar sesión
            </button>
          </mat-menu>
        }
      </div>
    </header>

    <main class="contenido pagina">
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
      background: var(--mat-sys-surface-container-low);
    }

    .contenido {
      max-width: 1240px;
      margin: 0 auto;
      padding: 0 24px;
    }

    .barra {
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--mat-sys-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);

      .contenido {
        display: flex;
        align-items: center;
        gap: 32px;
        height: 64px;
      }
    }

    .marca {
      display: flex;
      align-items: center;
      gap: 10px;
      color: inherit;
      text-decoration: none;
      font-size: 17px;
      font-weight: 600;
    }

    .logo {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      color: #fff;
      background: linear-gradient(150deg, #0b57d0, #062e6f);

      .mat-icon { font-size: 20px; width: 20px; height: 20px; }
    }

    nav {
      display: flex;
      gap: 4px;
      flex: 1;

      a {
        padding: 8px 14px;
        border-radius: 999px;
        color: var(--mat-sys-on-surface-variant);
        text-decoration: none;
        font-weight: 500;
      }

      a:hover { background: var(--mat-sys-surface-container); }

      a.activo {
        color: var(--mat-sys-on-secondary-container);
        background: var(--mat-sys-secondary-container);
      }
    }

    .usuario {
      height: 48px;
      padding: 0 8px;

      ::ng-deep .mdc-button__label {
        display: flex;
        align-items: center;
        gap: 10px;
      }
    }

    .datos {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      line-height: 1.25;
      text-align: left;

      strong { color: var(--mat-sys-on-surface); font-size: 14px; }
      small { color: var(--mat-sys-on-surface-variant); font-size: 12px; font-weight: 400; }
    }

    .menu-cabecera {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px 16px;

      span { font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    }

    .pagina {
      padding-top: 32px;
      padding-bottom: 48px;
    }

    @media (max-width: 640px) {
      .datos { display: none; }
      .barra .contenido { gap: 12px; }
      .marca .nombre { display: none; }
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
}
