import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { medirCarrera, ordenar } from '../core/contenido/carreras';
import { Roadmap } from '../core/contenido/modelos';
import { DatosCarreras } from './datos-carreras';
import { TarjetaCarrera } from './tarjeta-carrera';

/** Las tres carreras con más materias relacionadas con un roadmap, al pie de su página. */
@Component({
  selector: 'app-carreras-afines',
  imports: [RouterLink, TarjetaCarrera],
  template: `
    @if (primeras().length) {
      <section aria-labelledby="titulo-afines">
        <h2 id="titulo-afines">Si querés un título</h2>
        <p class="tinta-suave">
          Para trabajar de esto no siempre lo piden, pero suma. Estas son las carreras de nuestra lista con más materias
          relacionadas.
        </p>
        <ul>
          @for (m of primeras(); track m.carrera.id) {
            <li><app-tarjeta-carrera [medida]="m" [con]="roadmap().titulo" /></li>
          }
        </ul>
        <a class="boton boton-secundario" routerLink="/carreras" [queryParams]="{ roadmap: roadmap().id }">
          Comparar todas por precio y cercanía
        </a>
      </section>
    }
  `,
  styles: `
    section {
      margin: 96px 0 40px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: clamp(1.6rem, 3.4vw, 2.1rem);
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
      gap: 16px;
      margin: 28px 0;
      padding: 0;
      list-style: none;
    }
  `,
})
export class CarrerasAfines {
  readonly roadmap = input.required<Roadmap>();
  private readonly datos = inject(DatosCarreras);

  protected readonly primeras = computed(() =>
    ordenar(
      this.datos.carreras().map((c) => medirCarrera(c, this.roadmap().temas, this.datos.lugar())),
      'relacion',
    ).slice(0, 3),
  );
}
