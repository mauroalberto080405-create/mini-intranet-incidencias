import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

// Añade "Authorization: Bearer <token>" a las peticiones a la API.
// Si la API responde 401 con un token puesto, el token ya no vale: se cierra la sesión.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const conToken = token !== null && req.url.startsWith('/api/');
  const peticion = conToken ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(peticion).pipe(
    catchError((error: unknown) => {
      if (conToken && error instanceof HttpErrorResponse && error.status === 401) {
        auth.cerrarSesion('expirada');
      }
      return throwError(() => error);
    }),
  );
};
