import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable } from 'rxjs';
import { LoginRespuesta, Usuario } from './models';

interface Sesion {
  token: string;
  usuario: Usuario;
  expiraEn: number; // milisegundos desde 1970, como Date.now()
}

const CLAVE = 'incidencias.sesion';

// sessionStorage: la sesión sobrevive a una recarga, pero se borra al cerrar la pestaña.
// Lo que guarde aquí lo puede leer cualquier script de la página, por eso el token dura poco
// y la API vuelve a comprobarlo en cada petición.
function leerSesionGuardada(): Sesion | null {
  try {
    const sesion = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Sesion | null;
    if (sesion && sesion.expiraEn > Date.now()) return sesion;
  } catch {
    // contenido corrupto: se trata como si no hubiera sesión
  }
  sessionStorage.removeItem(CLAVE);
  return null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sesion = signal<Sesion | null>(leerSesionGuardada());
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly token = computed(() => this.sesion()?.token ?? null);
  readonly autenticado = computed(() => this.sesion() !== null);
  readonly esTecnico = computed(() => this.usuario()?.esTecnico ?? false);

  constructor() {
    const sesion = this.sesion();
    if (sesion) this.programarCaducidad(sesion.expiraEn);
  }

  login(correo: string, password: string): Observable<Usuario> {
    return this.http.post<LoginRespuesta>('/api/auth/login', { correo, password }).pipe(
      map(({ token, usuario, expiraEnSegundos }) => {
        const sesion: Sesion = { token, usuario, expiraEn: Date.now() + expiraEnSegundos * 1000 };
        sessionStorage.setItem(CLAVE, JSON.stringify(sesion));
        this.sesion.set(sesion);
        this.programarCaducidad(sesion.expiraEn);
        return usuario;
      }),
    );
  }

  cerrarSesion(motivo?: 'expirada'): void {
    clearTimeout(this.temporizador);
    sessionStorage.removeItem(CLAVE);
    this.sesion.set(null);
    void this.router.navigate(['/login'], { queryParams: motivo ? { motivo } : {} });
  }

  // Cuando el token caduca, se cierra la sesión sin esperar a que falle una petición.
  private programarCaducidad(expiraEn: number): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.cerrarSesion('expirada'), expiraEn - Date.now());
  }
}
