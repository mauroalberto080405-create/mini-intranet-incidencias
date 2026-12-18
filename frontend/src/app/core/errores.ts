import { HttpErrorResponse } from '@angular/common/http';

// Convierte un error de la API ({ error: { code, message } }) en un texto para el usuario.
export function mensajeDeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo conectar con el servidor. Revisa que la API esté en marcha.';
    const mensaje = (error.error as { error?: { message?: string } } | null)?.error?.message;
    if (mensaje) return mensaje;
  }
  return 'Ha ocurrido un error inesperado. Inténtalo de nuevo.';
}
