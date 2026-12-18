import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { authGuard, invitadoGuard, tecnicoGuard } from './guards';
import { Usuario } from './models';

// Pruebas de la sesión en el navegador: servicio, interceptor y guards.
// La API no se llama de verdad: HttpTestingController responde lo que cada prueba necesita.

const ANA: Usuario = { id: 1, nombre: 'Ana Torres', correo: 'ana.torres@empresa.test', area: 'TI', esTecnico: true };
const CARLA: Usuario = { id: 3, nombre: 'Carla Díaz', correo: 'carla.diaz@empresa.test', area: 'Ventas', esTecnico: false };
const CLAVE = 'incidencias.sesion';
const TOKEN = 'token-de-prueba';

/** Simula una sesión guardada de una visita anterior */
function guardarSesion(usuario: Usuario, expiraEn = Date.now() + 60_000): void {
  sessionStorage.setItem(CLAVE, JSON.stringify({ token: TOKEN, usuario, expiraEn }));
}

function configurar() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const router = TestBed.inject(Router);
  const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  return { router, navegar, http: TestBed.inject(HttpTestingController) };
}

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  TestBed.inject(HttpTestingController).verify(); // ninguna petición sin responder
  vi.useRealTimers();
});

describe('AuthService', () => {
  it('sin sesión guardada empieza sin usuario', () => {
    configurar();
    const auth = TestBed.inject(AuthService);
    expect(auth.autenticado()).toBe(false);
    expect(auth.usuario()).toBeNull();
    expect(auth.esTecnico()).toBe(false);
  });

  it('login guarda el token y el usuario', () => {
    const { http } = configurar();
    const auth = TestBed.inject(AuthService);
    let recibido: Usuario | undefined;

    auth.login(ANA.correo, 'Demo_1234').subscribe((u) => (recibido = u));
    const peticion = http.expectOne('/api/auth/login');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ correo: ANA.correo, password: 'Demo_1234' });
    peticion.flush({ token: TOKEN, usuario: ANA, expiraEnSegundos: 3600 });

    expect(recibido).toEqual(ANA);
    expect(auth.autenticado()).toBe(true);
    expect(auth.esTecnico()).toBe(true);
    expect(auth.token()).toBe(TOKEN);
    expect(JSON.parse(sessionStorage.getItem(CLAVE)!).usuario).toEqual(ANA);
  });

  it('recupera la sesión guardada al recargar la página', () => {
    guardarSesion(CARLA);
    configurar();
    const auth = TestBed.inject(AuthService);
    expect(auth.usuario()).toEqual(CARLA);
    expect(auth.esTecnico()).toBe(false);
  });

  it('descarta una sesión caducada o corrupta', () => {
    guardarSesion(ANA, Date.now() - 1000);
    configurar();
    expect(TestBed.inject(AuthService).autenticado()).toBe(false);
    expect(sessionStorage.getItem(CLAVE)).toBeNull();

    TestBed.resetTestingModule();
    sessionStorage.setItem(CLAVE, '{esto no es json');
    configurar();
    expect(TestBed.inject(AuthService).autenticado()).toBe(false);
  });

  it('cerrarSesion borra la sesión y vuelve al login con el motivo', () => {
    guardarSesion(ANA);
    const { navegar } = configurar();
    const auth = TestBed.inject(AuthService);

    auth.cerrarSesion('expirada');

    expect(auth.autenticado()).toBe(false);
    expect(sessionStorage.getItem(CLAVE)).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'expirada' } });
  });

  it('cierra la sesión sola cuando caduca el token', () => {
    vi.useFakeTimers();
    guardarSesion(ANA, Date.now() + 60_000);
    const { navegar } = configurar();
    const auth = TestBed.inject(AuthService);

    vi.advanceTimersByTime(59_000);
    expect(auth.autenticado()).toBe(true);
    vi.advanceTimersByTime(1_000);
    expect(auth.autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'expirada' } });
  });
});

describe('authInterceptor', () => {
  it('añade el token solo a las peticiones a /api/', () => {
    guardarSesion(ANA);
    const { http } = configurar();
    const cliente = TestBed.inject(HttpClient);

    cliente.get('/api/incidencias').subscribe();
    cliente.get('https://otro-sitio.test/datos').subscribe();

    expect(http.expectOne('/api/incidencias').request.headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
    expect(http.expectOne('https://otro-sitio.test/datos').request.headers.has('Authorization')).toBe(false);
  });

  it('sin sesión no añade cabecera', () => {
    const { http } = configurar();
    TestBed.inject(HttpClient).get('/api/incidencias').subscribe({ error: () => undefined });
    expect(http.expectOne('/api/incidencias').request.headers.has('Authorization')).toBe(false);
  });

  it('un 401 con token cierra la sesión como caducada', () => {
    guardarSesion(ANA);
    const { http, navegar } = configurar();
    let estado = 0;

    TestBed.inject(HttpClient)
      .get('/api/incidencias')
      .subscribe({ error: (e: { status: number }) => (estado = e.status) });
    http.expectOne('/api/incidencias').flush({ message: 'Token no válido' }, { status: 401, statusText: 'Unauthorized' });

    expect(estado).toBe(401); // el error sigue llegando a quien hizo la petición
    expect(TestBed.inject(AuthService).autenticado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'expirada' } });
  });

  it('un 401 sin token (contraseña incorrecta) no navega', () => {
    const { http, navegar } = configurar();
    TestBed.inject(AuthService).login(ANA.correo, 'mala').subscribe({ error: () => undefined });
    http.expectOne('/api/auth/login').flush({ message: 'Correo o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
    expect(navegar).not.toHaveBeenCalled();
  });
});

describe('guards', () => {
  const ejecutar = (guard: typeof authGuard) =>
    TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  const destino = (resultado: unknown) => (resultado instanceof UrlTree ? resultado.toString() : resultado);

  it('sin sesión: manda al login y deja ver el login', () => {
    configurar();
    expect(destino(ejecutar(authGuard))).toBe('/login');
    expect(ejecutar(invitadoGuard)).toBe(true);
    expect(destino(ejecutar(tecnicoGuard))).toBe('/incidencias');
  });

  it('empleada: entra a la app pero no al panel de técnicos', () => {
    guardarSesion(CARLA);
    configurar();
    expect(ejecutar(authGuard)).toBe(true);
    expect(destino(ejecutar(invitadoGuard))).toBe('/incidencias');
    expect(destino(ejecutar(tecnicoGuard))).toBe('/incidencias');
  });

  it('técnica: entra también al panel', () => {
    guardarSesion(ANA);
    configurar();
    expect(ejecutar(tecnicoGuard)).toBe(true);
  });
});
