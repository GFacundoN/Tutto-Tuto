import { httpResource } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';
import { borrar, claveDe, guardar, leer } from '../core/almacenamiento';
import { Carrera, Lugar } from '../core/contenido/modelos';

/** contenido/carreras.json y desde dónde estás buscando (se guarda solo en este navegador). */
@Injectable({ providedIn: 'root' })
export class DatosCarreras {
  private readonly recurso = httpResource<{ revisado: string; lugares: Lugar[]; carreras: Carrera[] }>(
    () => 'contenido/carreras.json',
  );
  readonly error = this.recurso.error;
  readonly carreras = computed(() => (this.recurso.hasValue() ? this.recurso.value().carreras : []));
  readonly lugares = computed(() => (this.recurso.hasValue() ? this.recurso.value().lugares : []));
  readonly revisado = computed(() => {
    if (!this.recurso.hasValue()) return '';
    return new Date(this.recurso.value().revisado + 'T12:00').toLocaleDateString('es-AR', { dateStyle: 'long' });
  });

  private readonly nombreLugar = signal(leer<string>(claveDe('lugar'), ''));
  readonly lugar = computed(() => this.lugares().find((l) => l.nombre === this.nombreLugar()));

  elegirLugar(nombre: string): void {
    this.nombreLugar.set(nombre);
    if (nombre) guardar(claveDe('lugar'), nombre);
    else borrar(claveDe('lugar'));
  }
}
