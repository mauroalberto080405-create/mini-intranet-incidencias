import { Component, inject } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  constructor() {
    // Iconos "Material Symbols", instalados con npm (no se descargan de Google al abrir la página)
    inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-outlined');
  }
}
