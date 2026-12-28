import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CursoActual } from '../core/curso-actual';
import { LOGROS } from '../core/progreso/avance';
import { AvanceGeneral } from '../core/progreso/avance-general';
import { Medalla } from '../shared/medalla/medalla';
import { Tuto } from '../shared/tuto/tuto';

/** Todos los logros: los ganados primero y, en el resto, cuánto falta. */
@Component({
  selector: 'app-logros-page',
  imports: [RouterLink, Medalla, Tuto],
  template: `
    <div class="contenedor">
      <header>
        <app-tuto [animo]="ganados().length ? 'saluda' : 'tranquilo'" />
        <div>
          <h1>Tus logros</h1>
          <p class="tinta-suave">
            @if (!avance.listo()) {
              Contando tus lecciones…
            } @else if (ganados().length === todos.length) {
              Los tenés todos. Tuto no sabe qué más inventar.
            } @else if (ganados().length) {
              Ganaste {{ ganados().length }} de {{ todos.length }}. Salen solos mientras aprendés.
            } @else {
              Todavía no hay ninguno. El primero sale con una lección de diez minutos.
            }
          </p>
          @if (avance.listo() && !ganados().length) {
            <a class="boton boton-principal" routerLink="/roadmaps">Elegir por dónde empezar</a>
          }
        </div>
      </header>

      @if (avance.listo()) {
        @if (ganados().length) {
          <h2>Ganados</h2>
          <ul>
            @for (l of ganados(); track l.id) {
              <li><app-medalla [logro]="l" /></li>
            }
          </ul>
        }
        @if (pendientes().length) {
          <h2>Por ganar</h2>
          <ul>
            @for (l of pendientes(); track l.id) {
              <li><app-medalla [logro]="l" [valor]="avance.medidas()[l.mide]" /></li>
            }
          </ul>
        }
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 48px;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px 32px;
      margin-bottom: 40px;
    }
    header > div {
      flex: 1 1 280px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: clamp(2.2rem, 6vw, 3.2rem);
      letter-spacing: -0.035em;
    }
    h2 {
      margin: 0 0 20px;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: 28px 40px;
      margin: 0 0 56px;
      padding: 0;
      list-style: none;
    }
  `,
})
export class LogrosPage {
  protected readonly avance = inject(AvanceGeneral);
  protected readonly todos = LOGROS;
  protected readonly ganados = computed(() => LOGROS.filter((l) => this.avance.medidas()[l.mide] >= l.meta));
  protected readonly pendientes = computed(() => LOGROS.filter((l) => this.avance.medidas()[l.mide] < l.meta));

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }
}
