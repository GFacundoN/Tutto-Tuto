import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { masAfines, nivelDe } from '../core/contenido/carreras';
import { Roadmap } from '../core/contenido/modelos';
import { DatosCarreras } from './datos-carreras';
import { TarjetaCarrera } from './tarjeta-carrera';

/** Las tres carreras que más se parecen a un roadmap, al pie de su página. */
@Component({
  selector: 'app-carreras-afines',
  imports: [RouterLink, TarjetaCarrera],
  template: `
    @if (primeras().length) {
      <section aria-labelledby="titulo-afines">
        <h2 id="titulo-afines">Si querés un título</h2>
        <p class="tinta-suave">
          Para trabajar de esto no siempre lo piden, pero suma. Estas son las carreras que más se parecen a este
          camino. Solo sirve para Argentina: las universidades son todas de acá.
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

  /** Sin posgrados: a esta página llega gente que recién elige qué estudiar, y para esos hace falta un título previo. */
  protected readonly primeras = computed(() => {
    const paraEmpezar = this.datos.carreras().filter((c) => nivelDe(c.tipo).id !== 'posgrado' && !c.ciclo);
    return masAfines(paraEmpezar, this.roadmap().temas, this.datos.lugar()).slice(0, 3);
  });
}
