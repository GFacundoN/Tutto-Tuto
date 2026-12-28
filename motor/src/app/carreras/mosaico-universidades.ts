import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rutaDeUniversidad } from '../core/contenido/carreras';
import { DatosCarreras } from './datos-carreras';

/** Todas las universidades con carreras cargadas: cada logo lleva a su página. */
@Component({
  selector: 'app-mosaico-universidades',
  imports: [RouterLink],
  template: `
    <ul>
      @for (u of universidades(); track u.sigla) {
        <li>
          <a [routerLink]="['/carreras', u.ruta]" [class.claro]="u.logoClaro" [style.--uni]="u.color">
            <img [src]="'contenido/' + u.logo" alt="" loading="lazy" />
            <span><strong>{{ u.sigla }}</strong> {{ u.cuantas }} {{ u.cuantas === 1 ? 'carrera' : 'carreras' }}</span>
          </a>
        </li>
      }
    </ul>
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
        cuantas: this.datos.carreras().filter((c) => c.sigla === sigla).length + (u.otras ?? 0),
      }))
      .sort((a, b) => a.sigla.localeCompare(b.sigla, 'es', { sensitivity: 'base' })),
  );
}
