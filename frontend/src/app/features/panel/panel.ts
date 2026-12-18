import { httpResource } from '@angular/common/http';
import { Component, computed } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { mensajeDeError } from '../../core/errores';
import { ESTADOS, ETIQUETA_ESTADO, ETIQUETA_PRIORIDAD, PRIORIDADES, Resumen } from '../../core/models';

const ICONO_ESTADO = { abierta: 'radio_button_unchecked', en_proceso: 'pending', resuelta: 'task_alt', cerrada: 'lock' };

// Panel para técnicos: totales de GET /api/reportes/resumen (procedimiento almacenado).
// Cada tarjeta abre la lista ya filtrada.
@Component({
  selector: 'app-panel',
  imports: [RouterLink, MatIcon, MatButton, MatProgressBar],
  template: `
    <header class="cabecera">
      <h1>Panel</h1>
      <p>Cómo están las incidencias de la empresa ahora mismo.</p>
    </header>

    @if (error(); as mensaje) {
      <section class="tarjeta vacio" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <p>{{ mensaje }}</p>
        <button mat-stroked-button type="button" (click)="resumen.reload()">Reintentar</button>
      </section>
    } @else if (datos(); as r) {
      <section class="estados" aria-label="Incidencias por estado">
        <a class="tarjeta total" routerLink="/incidencias">
          <span class="etiqueta">Total</span>
          <strong>{{ r.total }}</strong>
          <span class="pie">Ver todas <mat-icon>arrow_forward</mat-icon></span>
        </a>
        @for (e of estados; track e) {
          <a [class]="'tarjeta estado estado--' + e" routerLink="/incidencias" [queryParams]="{ estado: e }">
            <span class="etiqueta"><mat-icon>{{ iconos[e] }}</mat-icon>{{ etiquetaEstado[e] }}</span>
            <strong>{{ r.porEstado[e] }}</strong>
            <span class="pie">{{ porcentaje(r.porEstado[e]) }} % del total</span>
          </a>
        }
      </section>

      <section class="tarjeta prioridades" aria-labelledby="titulo-prioridad">
        <h2 id="titulo-prioridad">Por prioridad</h2>
        @for (p of prioridades; track p) {
          <a class="fila" routerLink="/incidencias" [queryParams]="{ prioridad: p }">
            <span [class]="'nombre prioridad--' + p">{{ etiquetaPrioridad[p] }}</span>
            <span class="barra" role="presentation">
              <span [class]="'relleno relleno--' + p" [style.width.%]="porcentaje(r.porPrioridad[p])"></span>
            </span>
            <span class="numero">{{ r.porPrioridad[p] }}</span>
          </a>
        }
      </section>
    } @else {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando resumen" />
    }
  `,
  styles: `
    .cabecera h1 { margin: 0 0 6px; font-size: 28px; font-weight: 600; }
    .cabecera p { margin: 0 0 24px; color: var(--mat-sys-on-surface-variant); }

    .tarjeta {
      padding: 20px 22px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px;
      background: var(--mat-sys-surface);
      color: inherit;
      text-decoration: none;
    }

    a.tarjeta { transition: border-color 0.15s, box-shadow 0.15s; }
    a.tarjeta:hover, a.tarjeta:focus-visible {
      border-color: var(--mat-sys-primary);
      box-shadow: 0 2px 10px rgb(11 87 208 / 10%);
    }

    .estados {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .estado, .total {
      display: flex;
      flex-direction: column;
      gap: 6px;

      strong { font-size: 36px; font-weight: 600; line-height: 1.1; }
    }

    .etiqueta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 600;
      .mat-icon { width: 18px; height: 18px; font-size: 18px; }
    }

    .pie {
      display: flex;
      align-items: center;
      gap: 4px;
      color: var(--mat-sys-on-surface-variant);
      font-size: 13px;
      .mat-icon { width: 16px; height: 16px; font-size: 16px; }
    }

    .total {
      color: #fff;
      border-color: transparent;
      background: linear-gradient(150deg, #0b57d0, #062e6f);
      .pie { color: rgb(255 255 255 / 80%); }
    }

    .estado--abierta .etiqueta { color: #0b57d0; }
    .estado--en_proceso .etiqueta { color: #8a4b00; }
    .estado--resuelta .etiqueta { color: #146c2e; }
    .estado--cerrada .etiqueta { color: #4a4f55; }

    .prioridades {
      max-width: 640px;
      h2 { margin: 0 0 12px; font-size: 16px; font-weight: 600; }
    }

    .fila {
      display: grid;
      grid-template-columns: 80px 1fr 36px;
      align-items: center;
      gap: 16px;
      padding: 10px 8px;
      border-radius: 10px;
      color: inherit;
      text-decoration: none;

      &:hover { background: var(--mat-sys-surface-container-low); }
    }

    .nombre { font-weight: 600; }
    .prioridad--alta { color: #b3261e; }
    .prioridad--media { color: #8a4b00; }
    .prioridad--baja { color: #5f6368; }
    .numero { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }

    .barra {
      height: 10px;
      overflow: hidden;
      border-radius: 999px;
      background: var(--mat-sys-surface-container-high);
    }

    .relleno { display: block; height: 100%; border-radius: inherit; }
    .relleno--alta { background: #d93025; }
    .relleno--media { background: #e8a33d; }
    .relleno--baja { background: #9aa0a6; }

    .vacio {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 48px;
      text-align: center;
      .mat-icon { width: 40px; height: 40px; font-size: 40px; color: var(--mat-sys-outline); }
    }

    @media (max-width: 1000px) { .estados { grid-template-columns: repeat(3, 1fr); } }
    @media (max-width: 640px) { .estados { grid-template-columns: repeat(2, 1fr); } }
  `,
})
export class PanelPage {
  protected readonly resumen = httpResource<Resumen>(() => '/api/reportes/resumen');
  protected readonly datos = computed(() => (this.resumen.hasValue() ? this.resumen.value() : null));
  protected readonly error = computed(() => {
    const error = this.resumen.error();
    return error ? mensajeDeError(error) : null;
  });

  protected readonly estados = ESTADOS;
  protected readonly prioridades = PRIORIDADES;
  protected readonly etiquetaEstado = ETIQUETA_ESTADO;
  protected readonly etiquetaPrioridad = ETIQUETA_PRIORIDAD;
  protected readonly iconos = ICONO_ESTADO;

  protected porcentaje(cantidad: number): number {
    const total = this.datos()?.total ?? 0;
    return total === 0 ? 0 : Math.round((cantidad / total) * 100);
  }
}
