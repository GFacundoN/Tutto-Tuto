import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rutaDeUniversidad } from '../core/contenido/carreras';
import { DatosCarreras } from './datos-carreras';

/** Cuántos logos se ven de entrada: con todos, el buscador quedaría muy abajo. */
const PRIMERAS = 24;

/** Todas las universidades con carreras cargadas: cada logo lleva a su página. */
@Component({
  selector: 'app-mosaico-universidades',
  imports: [RouterLink],
  template: `
    <ul>
      @for (u of visibles(); track u.sigla) {
        <li>
          <a [routerLink]="['/carreras', u.ruta]" [class.claro]="u.logoClaro" [style.--uni]="u.color">
            @if (u.logo) {
              <img [src]="'contenido/' + u.logo" alt="" loading="lazy" />
            } @else {
              <b aria-hidden="true">{{ u.sigla }}</b>
            }
            <span><strong>{{ u.sigla }}</strong> {{ u.cuantas }} {{ u.cuantas === 1 ? 'carrera' : 'carreras' }}</span>
          </a>
        </li>
      }
    </ul>
    @if (visibles().length < universidades().length) {
      <button type="button" class="boton boton-secundario" (click)="todas.set(true)">Ver las {{ universidades().length }} universidades</button>
    }
  `,
  styleUrl: './mosaico-universidades.css',
})
export class MosaicoUniversidades {
  /** La sigla de la que ya estás viendo, para no ofrecerla de nuevo. */
  readonly menos = input<string>();
  private readonly datos = inject(DatosCarreras);

  protected readonly universidades = computed(() =>
    Object.entries(this.datos.universidades())
      .filter(([sigla]) => sigla !== this.menos())
      .map(([sigla, u]) => ({
        ...u,
        sigla,
        ruta: rutaDeUniversidad(sigla),
        cuantas: this.datos.carreras().filter((c) => c.sigla === sigla).length,
      }))
      .sort((a, b) => b.cuantas - a.cuantas || a.sigla.localeCompare(b.sigla, 'es', { sensitivity: 'base' })),
  );
  protected readonly todas = signal(false);
  protected readonly visibles = computed(() => (this.todas() ? this.universidades() : this.universidades().slice(0, PRIMERAS)));
}
