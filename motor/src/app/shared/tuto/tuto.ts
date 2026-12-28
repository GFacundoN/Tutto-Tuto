import { Component, input } from '@angular/core';

/** Lo que está haciendo Tuto. "tranquilo" solo respira y parpadea. */
export type Animo = 'tranquilo' | 'saluda' | 'festeja' | 'piensa';

/**
 * Tuto, el tucán del logo, de cuerpo entero: mismo dibujo y mismos colores, con ala, cola y patas.
 * Es decorativo: lo que pasa se cuenta siempre con texto al lado.
 * Se mueve solo con transform (lo resuelve la GPU) y queda quieto con "reducir movimiento".
 */
@Component({
  selector: 'app-tuto',
  template: `
    <svg viewBox="-16 -14 84 86" aria-hidden="true" [attr.data-animo]="animo()">
      <ellipse class="piso" cx="16" cy="69" rx="18" ry="2.4" />
      <g class="todo">
        <path class="patas" d="M11 56v10m-4 1.5 4-2.5 4 2.5M20 55v11m-4 1.5 4-2.5 4 2.5" />
        <path class="cola" d="M5 45-12 58c-1.6 1.3-.8 4 1.4 4.2L10 57z" />
        <path class="cuerpo" d="M3 25C3 14.5 10 8 19 8c5 0 8.5 1.5 10.5 4v24C29.5 49 21 57 9 57H6a3 3 0 0 1-3-3z" />
        <path class="ala" d="M5 34c0-2.6 2.6-3.6 5.2-2.8C18 33.6 22.5 40 21.5 49 12.5 50 5 44 5 34z" />
        <g class="pico-entero">
          <path class="pico" d="M33 11.5C36 9.2 39.5 8 43.5 8 55.5 8 62 18 61.5 35c-.1 2.6-3 3.6-4.6 1.6C53 31.5 45 30 33 30z" />
          <path class="punta" d="M61.19 27.21c.29 2.4.39 5 .31 7.79-.1 2.6-3 3.6-4.6 1.6-.6-.78-1.29-1.48-2.09-2.1z" />
        </g>
        <g class="mirada">
          <circle class="ojo" cx="18.5" cy="22" r="6.5" />
          <circle class="iris" cx="20" cy="22" r="3.2" />
        </g>
        @if (gorro()) {
          <g class="gorro">
            <path class="gorro-base" d="M8 5v6.5c5 2.5 13 2.5 18 0V5z" />
            <path class="gorro-tapa" d="M17-6 37 3 17 12-3 3z" />
            <path class="borla" d="M17 3l14 3v8" />
          </g>
        }
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
      width: 120px;
    }
    svg {
      display: block;
      width: 100%;
      overflow: visible;
    }
    g,
    path,
    ellipse {
      transform-box: fill-box;
    }
    .piso {
      fill: var(--tinta);
      opacity: 0.1;
      transform-origin: center;
    }
    .cuerpo,
    .punta {
      fill: var(--marca-cuerpo);
    }
    .cola,
    .ala {
      fill: color-mix(in oklab, var(--marca-cuerpo) 74%, #0b0d1f);
    }
    .pico {
      fill: var(--marca-pico);
    }
    .patas {
      fill: none;
      stroke: var(--marca-pico);
      stroke-width: 2.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ojo {
      fill: var(--marca-ojo);
    }
    .iris {
      fill: var(--marca-iris);
    }
    .gorro-base {
      fill: #0b0d1f;
    }
    .gorro-tapa {
      fill: #1f2340;
      stroke: #5a62a8;
      stroke-width: 0.8;
    }
    .borla {
      fill: none;
      stroke: #f5b400;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .todo {
      transform-origin: 40% 100%;
      animation: respirar 3.6s ease-in-out infinite;
    }
    .mirada {
      transform-origin: center;
      animation: parpadear 5.2s linear infinite;
    }
    .ala {
      transform-origin: 20% 5%;
    }
    .pico-entero {
      transform-origin: 0% 60%;
    }
    @keyframes respirar {
      50% {
        transform: scale(1.012, 0.985);
      }
    }
    @keyframes parpadear {
      0%,
      94%,
      100% {
        transform: scaleY(1);
      }
      97% {
        transform: scaleY(0.08);
      }
    }

    /* Saluda: levanta el ala dos veces y vuelve a quedarse quieto. */
    [data-animo='saluda'] .ala {
      animation: aletear 420ms 500ms ease-in-out 4 alternate;
    }
    [data-animo='saluda'] .pico-entero {
      animation: hablar 260ms 500ms ease-in-out 4 alternate;
    }
    /* Festeja: tres saltos con las alas abiertas. */
    [data-animo='festeja'] .todo {
      animation:
        saltar 560ms 120ms cubic-bezier(0.3, 0, 0.4, 1) 3,
        respirar 3.6s 1.8s ease-in-out infinite;
    }
    [data-animo='festeja'] .piso {
      animation: sombra 560ms 120ms cubic-bezier(0.3, 0, 0.4, 1) 3;
    }
    [data-animo='festeja'] .ala {
      animation: aletear 140ms 120ms ease-in-out 12 alternate;
    }
    [data-animo='festeja'] .pico-entero {
      animation: hablar 280ms 120ms ease-in-out 6 alternate;
    }
    /* Piensa: inclina la cabeza y mira para arriba. */
    [data-animo='piensa'] .todo {
      animation: inclinar 3.2s ease-in-out infinite alternate;
    }
    [data-animo='piensa'] .iris {
      transform: translate(1.4px, -1.8px);
    }
    @keyframes aletear {
      to {
        transform: rotate(58deg);
      }
    }
    @keyframes hablar {
      to {
        transform: rotate(-7deg);
      }
    }
    @keyframes saltar {
      0%,
      100% {
        transform: translateY(0) scale(1.04, 0.95);
      }
      45% {
        transform: translateY(-13px) scale(0.98, 1.03);
      }
    }
    @keyframes sombra {
      45% {
        transform: scale(0.6);
      }
    }
    @keyframes inclinar {
      to {
        transform: rotate(-5deg);
      }
    }
  `,
})
export class Tuto {
  readonly animo = input<Animo>('tranquilo');
  /** Con birrete, para cuando se termina un curso o un programa. */
  readonly gorro = input(false);
}
