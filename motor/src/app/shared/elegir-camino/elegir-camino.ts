import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Roadmaps } from '../../core/contenido/roadmaps';
import { IconoRoadmap } from '../icono-roadmap/icono-roadmap';

/**
 * El momento de elegir: terminaste la base y hay varios caminos que siguen desde ahí.
 * Muestra uno por vez, con cómo es un día de trabajo, y guarda el que elegís (se puede cambiar).
 */
@Component({
  selector: 'app-elegir-camino',
  imports: [RouterLink, IconoRoadmap],
  template: `
    @if (visto(); as r) {
      <div class="opciones" role="group" aria-label="Caminos para seguir">
        @for (o of opciones(); track o.id) {
          <button type="button" [attr.aria-pressed]="o.id === r.id" [style.--luz]="o.color" (click)="mirando.set(o.id)">
            <app-icono-roadmap [id]="o.id" />
            <span>{{ o.titulo }}</span>
          </button>
        }
      </div>

      <!-- track por id: al cambiar de camino la ficha se crea de nuevo y vuelve a entrar. -->
      @for (ficha of [r]; track ficha.id) {
        <article [style.--luz]="ficha.color" animate.enter="entrar">
          <div>
            <h3>{{ ficha.gancho }}</h3>
            <p>{{ ficha.descripcion }}</p>
            <p class="puestos"><strong>Podés llegar a ser</strong> {{ ficha.puestos.join(', ') }}.</p>
            @if (sigue(); as s) {
              <p class="tinta-suave">Lo próximo sería {{ s.titulo }}.</p>
            }
            <div class="botones">
              <button type="button" class="boton boton-principal" (click)="elegir(ficha.id)">
                {{ roadmaps.elegido()?.id === ficha.id ? 'Seguir en este camino' : 'Elegir ' + ficha.titulo }}
              </button>
              <a class="boton boton-secundario" [routerLink]="['/roadmaps', ficha.id]">Ver el camino completo</a>
            </div>
          </div>
          <div>
            <h4>Un día cualquiera</h4>
            <ol>
              @for (momento of ficha.dia; track $index) {
                <li [style.--i]="$index">{{ momento }}</li>
              }
            </ol>
          </div>
        </article>
      }
      <p class="tinta-suave pie">
        No es para siempre: podés cambiar cuando quieras.
        <a routerLink="/roadmaps">Ver todos los caminos</a>
      </p>
    }
  `,
  styleUrl: './elegir-camino.css',
})
export class ElegirCamino {
  readonly programa = input.required<string>();
  protected readonly roadmaps = inject(Roadmaps);
  private readonly router = inject(Router);

  protected readonly mirando = signal<string | null>(null);
  protected readonly opciones = computed(() => this.roadmaps.despuesDe(this.programa()));
  protected readonly visto = computed(() => {
    const id = this.mirando() ?? this.roadmaps.elegido()?.id;
    return this.opciones().find((o) => o.id === id) ?? this.opciones()[0];
  });
  protected readonly sigue = computed(() => {
    const r = this.visto();
    return r && this.roadmaps.camino(r).siguiente;
  });

  protected elegir(id: string): void {
    this.roadmaps.elegir(id);
    void this.router.navigate(['/roadmaps', id]);
  }
}
