import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { authInterceptor } from '../../core/auth.interceptor';
import { Incidencia, Usuario } from '../../core/models';
import { ListaIncidenciasPage } from './lista';

// Prueba la lista como la usa el navegador: ruta con query params, petición a la API y HTML resultante.

registerLocaleData(localeEs);

const ANA: Usuario = { id: 1, nombre: 'Ana Torres', correo: 'ana.torres@empresa.test', area: 'TI', esTecnico: true };
const CARLA: Usuario = { id: 3, nombre: 'Carla Díaz', correo: 'carla.diaz@empresa.test', area: 'Ventas', esTecnico: false };

const INCIDENCIA: Incidencia = {
  id: 12,
  titulo: 'Laptop se apaga sola',
  descripcion: 'Se apaga a los diez minutos.',
  prioridad: 'alta',
  estado: 'resuelta',
  reportadoPorId: 3,
  asignadoAId: 2,
  fechaCreacion: '2026-12-08T12:40:00Z',
  fechaActualizacion: null,
};

async function abrir(usuario: Usuario, url: string) {
  sessionStorage.setItem(
    'incidencias.sesion',
    JSON.stringify({ token: 'token-de-prueba', usuario, expiraEn: Date.now() + 60_000 }),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'incidencias', component: ListaIncidenciasPage }], withComponentInputBinding()),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: LOCALE_ID, useValue: 'es' },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick(); // lanza las peticiones de los httpResource
  http.match('/api/usuarios').forEach((p) => p.flush([ANA, CARLA, { ...ANA, id: 2, nombre: 'Luis Ramos' }]));
  return { harness, http, html: () => harness.routeNativeElement!.textContent ?? '' };
}

/** Responde a la petición de la lista y espera a que se pinte */
async function responder(ctx: Awaited<ReturnType<typeof abrir>>, cuerpo: object, status = 200) {
  const peticion = ctx.http.expectOne((r) => r.url === '/api/incidencias');
  peticion.flush(cuerpo, { status, statusText: status === 200 ? 'OK' : 'Error' });
  await ctx.harness.fixture.whenStable();
  return peticion.request;
}

beforeEach(() => sessionStorage.clear());
afterEach(() => TestBed.inject(HttpTestingController).verify());

describe('ListaIncidenciasPage', () => {
  it('pasa los filtros de la URL a la API y pinta las filas', async () => {
    const ctx = await abrir(ANA, '/incidencias?estado=resuelta&page=2');
    const peticion = await responder(ctx, { data: [INCIDENCIA], page: 2, pageSize: 10, total: 11 });

    expect(peticion.params.get('estado')).toBe('resuelta');
    expect(peticion.params.get('page')).toBe('2');
    expect(peticion.params.get('pageSize')).toBe('10');
    expect(peticion.params.has('prioridad')).toBe(false);
    expect(peticion.headers.get('Authorization')).toBe('Bearer token-de-prueba');

    const texto = ctx.html();
    expect(texto).toContain('Laptop se apaga sola');
    expect(texto).toContain('Carla Díaz'); // id de quien reporta → nombre
    expect(texto).toContain('Luis Ramos'); // id del responsable → nombre
    expect(texto).toContain('Reportada por'); // columna solo para técnicos
  });

  it('un número de página inválido en la URL se convierte en la página 1', async () => {
    const ctx = await abrir(ANA, '/incidencias?page=abc');
    const peticion = await responder(ctx, { data: [], page: 1, pageSize: 10, total: 0 });
    expect(peticion.params.get('page')).toBe('1');
  });

  it('una empleada ve "Mis incidencias" sin la columna de quién reporta', async () => {
    const ctx = await abrir(CARLA, '/incidencias');
    await responder(ctx, { data: [INCIDENCIA], page: 1, pageSize: 10, total: 1 });

    const texto = ctx.html();
    expect(texto).toContain('Mis incidencias');
    expect(texto).not.toContain('Reportada por');
  });

  it('si la API falla muestra el mensaje y no se rompe', async () => {
    const ctx = await abrir(ANA, '/incidencias?estado=inventado');
    await responder(ctx, { error: { code: 'VALIDATION_ERROR', message: 'Los datos enviados no son válidos' } }, 400);

    const alerta = ctx.harness.routeNativeElement!.querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('Los datos enviados no son válidos');
  });
});
