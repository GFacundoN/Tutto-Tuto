import { httpResource } from '@angular/common/http';
import { computed, effect, inject, Injectable, linkedSignal, Signal, signal } from '@angular/core';
import { borrar, claveDe, guardar, leer } from '../core/almacenamiento';
import { Filtros, Orden, rutaDeUniversidad, SIN_FILTROS } from '../core/contenido/carreras';
import { Carrera, Lugar, Roadmap, Universidad } from '../core/contenido/modelos';

/** Cuántas carreras se muestran de entrada y cuántas suma cada "Ver más". */
export const TANDA = 24;

/**
 * contenido/carreras.json y lo que estás buscando. Vive en un servicio y no en las páginas para que, al volver
 * del detalle con "atrás", la lista siga con tus filtros y en el mismo lugar.
 */
@Injectable({ providedIn: 'root' })
export class DatosCarreras {
  private readonly recurso = httpResource<{
    revisado: string;
    universidades: Record<string, Universidad>;
    lugares: Lugar[];
    fotos: Record<string, Roadmap['foto']>;
    carreras: Carrera[];
  }>(() => 'contenido/carreras.json');
  readonly error = this.recurso.error;
  readonly carreras = computed(() => (this.recurso.hasValue() ? this.recurso.value().carreras : []));
  /** Logo y color de cada universidad, por sigla. */
  readonly universidades = computed(() => (this.recurso.hasValue() ? this.recurso.value().universidades : {}));
  readonly fotos = computed(() => (this.recurso.hasValue() ? this.recurso.value().fotos : {}));
  readonly lugares = computed(() => (this.recurso.hasValue() ? this.recurso.value().lugares : []));
  readonly revisado = computed(() => {
    if (!this.recurso.hasValue()) return '';
    return new Date(this.recurso.value().revisado + 'T12:00').toLocaleDateString('es-AR', { dateStyle: 'long' });
  });

  // El buscador de /carreras.
  readonly filtros = signal<Filtros>(SIN_FILTROS);
  readonly orden = signal<Orden>('relacion');
  readonly tope = signal(TANDA);

  /** La universidad que estás mirando, y la búsqueda adentro de su página: se vacía sola al pasar a otra. */
  readonly abierta = signal('');
  readonly texto = linkedSignal({ source: this.abierta, computation: () => '' });
  readonly nivel = linkedSignal({ source: this.abierta, computation: () => 'todos' });

  /** Las carreras que no son de tecnología están en otro archivo por universidad: el buscador no las usa. */
  readonly otras = httpResource<{ carreras: Carrera[] }>(() => {
    const uni = Object.entries(this.universidades()).find(([sigla]) => rutaDeUniversidad(sigla) === this.abierta());
    // Si la función devuelve undefined, httpResource no pide nada.
    return uni?.[1].otras ? `contenido/carreras/${this.abierta()}.json` : undefined;
  });

  /** Guardado solo en este navegador. */
  private readonly nombreLugar = signal(leer<string>(claveDe('lugar'), ''));
  readonly lugar = computed(() => this.lugares().find((l) => l.nombre === this.nombreLugar()));

  elegirLugar(nombre: string): void {
    this.nombreLugar.set(nombre);
    if (nombre) guardar(claveDe('lugar'), nombre);
    else borrar(claveDe('lugar'));
  }
}

/**
 * Una universidad con toda su oferta, según la dirección (/carreras/uade).
 * Hay que llamarla al crear el componente, porque usa inject() y effect().
 */
export function universidadCompleta(universidadId: Signal<string>) {
  const datos = inject(DatosCarreras);
  const ruta = computed(() => universidadId().toLowerCase());
  effect(() => datos.abierta.set(ruta()));
  const uni = computed(() => {
    const buscada = Object.entries(datos.universidades()).find(([sigla]) => rutaDeUniversidad(sigla) === ruta());
    return buscada && { sigla: buscada[0], ...buscada[1] };
  });
  const faltanOtras = computed(() => !!uni()?.otras && (datos.abierta() !== ruta() || datos.otras.isLoading()));
  return {
    uni,
    cargando: computed(() => (!datos.error() && !datos.carreras().length) || faltanOtras()),
    error: computed(() => datos.error() ?? datos.otras.error()),
    carreras: computed(() => [
      ...datos.carreras().filter((c) => c.sigla === uni()?.sigla),
      ...(uni()?.otras && datos.otras.hasValue() ? datos.otras.value().carreras : []),
    ]),
  };
}
