import { Component, computed, input } from '@angular/core';
import { ALTO_FILA, ANCHO_CARRIL, Grafo } from './grafo';

/**
 * El historial dibujado: las líneas en SVG y, al lado, una lista con el mensaje de cada commit (que es
 * lo que lee un lector de pantalla). Cada commit conserva su elemento: al hacer merge o rebase se ve
 * cómo se mueven los que ya estaban y aparecen los nuevos.
 */
@Component({
  selector: 'app-dibujo-grafo',
  template: `
    <div class="grafo" [style.height.px]="alto()">
      <svg [attr.width]="ancho()" [attr.height]="alto()" aria-hidden="true">
        @for (l of grafo().lineas; track l.id) {
          <path
            [attr.d]="l.camino"
            [style.d]="'path(\\'' + l.camino + '\\')'"
            [style.stroke]="color(l.carril)"
            [class.suelto]="l.suelto"
          />
        }
        @for (n of grafo().nodos; track n.id) {
          <g
            [style.transform]="'translate(' + (14 + n.carril * carril) + 'px,' + (fila / 2 + n.fila * fila) + 'px)'"
            [class.suelto]="n.suelto"
          >
            <circle
              class="punto"
              r="6"
              [style.stroke]="color(n.carril)"
              [style.fill]="n.esMerge || n.suelto ? 'var(--codigo-fondo)' : color(n.carril)"
            />
          </g>
        }
      </svg>
      <ol>
        @for (n of grafo().nodos; track n.id) {
          <li [style.transform]="'translateY(' + n.fila * fila + 'px)'" [style.padding-left.px]="ancho()" [class.suelto]="n.suelto">
            @for (e of n.etiquetas; track e.tipo + e.texto) {
              <span class="etiqueta" [attr.data-tipo]="e.tipo" [class.actual]="e.actual">{{ e.texto }}</span>
            }
            <span class="mensaje" [title]="n.mensaje + ' (' + n.autor + ')'">{{ n.mensaje }}</span>
            <code>{{ n.corto }}</code>
            @if (n.suelto) {
              <span class="solo-lectores">(sin rama)</span>
            }
          </li>
        }
      </ol>
    </div>
  `,
  styles: `
    .grafo {
      position: relative;
      transition: height 300ms var(--ease-salida);
    }
    svg {
      position: absolute;
      inset: 0 auto auto 0;
      overflow: visible;
    }
    path {
      fill: none;
      stroke-width: 2.5;
      transition: d 400ms var(--ease-salida);
      animation: aparecer 300ms var(--ease-salida);
    }
    g {
      transition: transform 400ms var(--ease-salida);
    }
    .punto {
      stroke-width: 2.5;
      animation: brotar 400ms var(--ease-salida);
    }
    path.suelto,
    g.suelto {
      opacity: 0.5;
      stroke-dasharray: 3 3;
    }
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      position: absolute;
      inset: 0 0 auto 0;
      display: flex;
      align-items: center;
      gap: 6px;
      height: 34px;
      margin: 0;
      font-size: 0.83rem;
      white-space: nowrap;
      transition: transform 400ms var(--ease-salida);
      animation: aparecer 300ms var(--ease-salida);
    }
    li.suelto .mensaje {
      color: color-mix(in oklab, var(--codigo-tinta) 65%, transparent);
    }
    .mensaje {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    code {
      border: 0;
      padding: 0;
      background: none;
      color: color-mix(in oklab, var(--codigo-tinta) 65%, transparent);
      font: 0.75rem var(--fuente-codigo);
    }
    .etiqueta {
      flex-shrink: 0;
      max-width: 9rem;
      overflow: hidden;
      text-overflow: ellipsis;
      padding: 1px 8px;
      border-radius: 999px;
      border: 1px solid #a5b4fc;
      color: #c7d2fe;
      font: 500 0.75rem/1.5 var(--fuente-codigo);
    }
    .etiqueta.actual {
      background: #c7d2fe;
      color: #0b0d1f;
      font-weight: 700;
    }
    .etiqueta[data-tipo='remota'] {
      border-style: dashed;
    }
    .etiqueta[data-tipo='tag'] {
      border-radius: 4px;
      border-color: #fcd34d;
      color: #fcd34d;
    }
    @keyframes brotar {
      from {
        r: 0;
      }
    }
    @keyframes aparecer {
      from {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        transition: none !important;
        animation: none !important;
      }
    }
  `,
})
export class DibujoGrafo {
  readonly grafo = input.required<Grafo>();
  protected readonly fila = ALTO_FILA;
  protected readonly carril = ANCHO_CARRIL;
  protected readonly alto = computed(() => this.grafo().nodos.length * ALTO_FILA);
  protected readonly ancho = computed(() => 18 + this.grafo().carriles * ANCHO_CARRIL);

  private readonly colores = ['#818cf8', '#34d399', '#fb923c', '#f472b6', '#38bdf8', '#facc15'];
  protected color(carril: number): string {
    return this.colores[carril % this.colores.length];
  }
}
