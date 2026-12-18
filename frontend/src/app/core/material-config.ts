import { Provider } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';

// Campos con borde y sin hueco reservado para mensajes.
// Está en su propio archivo y solo lo importan pantallas lazy (login y rutas privadas):
// si lo importara app.config, Material entraría entero en la carga inicial.
export const camposCompactos: Provider = {
  provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
  useValue: { appearance: 'outline', subscriptSizing: 'dynamic' },
};
