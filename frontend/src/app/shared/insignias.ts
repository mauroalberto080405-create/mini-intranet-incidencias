import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { Estado, ETIQUETA_ESTADO, ETIQUETA_PRIORIDAD, Prioridad } from '../core/models';

// Etiquetas de color para estado y prioridad. Los colores están en styles.scss.

@Component({
  selector: 'app-estado',
  template: `<span class="insignia" [class]="'insignia insignia--' + estado()">{{ etiquetas[estado()] }}</span>`,
})
export class EstadoInsignia {
  readonly estado = input.required<Estado>();
  protected readonly etiquetas = ETIQUETA_ESTADO;
}

const ICONO_PRIORIDAD: Record<Prioridad, string> = {
  alta: 'keyboard_double_arrow_up',
  media: 'drag_handle',
  baja: 'keyboard_arrow_down',
};

@Component({
  selector: 'app-prioridad',
  imports: [MatIcon],
  template: `
    <span class="prioridad" [class]="'prioridad prioridad--' + prioridad()">
      <mat-icon>{{ iconos[prioridad()] }}</mat-icon>{{ etiquetas[prioridad()] }}
    </span>
  `,
})
export class PrioridadInsignia {
  readonly prioridad = input.required<Prioridad>();
  protected readonly etiquetas = ETIQUETA_PRIORIDAD;
  protected readonly iconos = ICONO_PRIORIDAD;
}
