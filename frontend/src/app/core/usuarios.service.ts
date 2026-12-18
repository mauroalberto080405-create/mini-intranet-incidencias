import { httpResource } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { AuthService } from './auth.service';
import { Usuario } from './models';

// Lista de usuarios, cargada una vez por sesión, para mostrar nombres en lugar de ids.
@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly auth = inject(AuthService);

  // Si no hay sesión, la URL es undefined y httpResource no hace la petición.
  private readonly recurso = httpResource<Usuario[]>(() =>
    this.auth.autenticado() ? '/api/usuarios' : undefined,
  );

  // value() lanza un error si la petición falló: por eso se pregunta antes con hasValue()
  readonly todos = computed(() => (this.recurso.hasValue() ? this.recurso.value() : []));
  readonly tecnicos = computed(() => this.todos().filter((u) => u.esTecnico));
  private readonly porId = computed(() => new Map(this.todos().map((u) => [u.id, u])));

  buscar(id: number | null): Usuario | undefined {
    return id === null ? undefined : this.porId().get(id);
  }
}
