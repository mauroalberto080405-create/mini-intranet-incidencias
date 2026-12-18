import { Component, computed, input } from '@angular/core';

// Círculo con las iniciales del usuario. El color sale del nombre, así cada persona
// tiene siempre el mismo.
const COLORES = ['#1a73e8', '#188038', '#a142f4', '#e37400', '#d93025', '#007b83', '#5f6368'];

@Component({
  selector: 'app-avatar',
  template: `<span class="avatar" [style.background]="color()" [style.--tam.px]="tamano()" aria-hidden="true">{{ iniciales() }}</span>`,
  styles: `
    .avatar {
      display: inline-grid;
      place-items: center;
      width: var(--tam);
      height: var(--tam);
      border-radius: 50%;
      color: #fff;
      font-size: calc(var(--tam) * 0.4);
      font-weight: 600;
      letter-spacing: 0.02em;
      flex-shrink: 0;
    }
  `,
})
export class Avatar {
  readonly nombre = input.required<string>();
  readonly tamano = input(32);

  protected readonly iniciales = computed(() =>
    this.nombre()
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0].toUpperCase())
      .join(''),
  );

  protected readonly color = computed(() => {
    const suma = [...this.nombre()].reduce((total, letra) => total + letra.charCodeAt(0), 0);
    return COLORES[suma % COLORES.length];
  });
}
