import { Component, input } from '@angular/core';

/** El dibujo de cada roadmap. Toma el color del texto; uno que no esté acá se ve como una brújula. */
@Component({
  selector: 'app-icono-roadmap',
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      @switch (id()) {
        @case ('frontend') {
          <rect x="3.5" y="5.5" width="25" height="21" rx="3" /><path d="M3.5 11.5h25M9 17h7M9 21h4M20 16.5h4v5h-4z" />
        }
        @case ('backend') {
          <rect x="4.5" y="5" width="23" height="9" rx="2.5" /><rect x="4.5" y="18" width="23" height="9" rx="2.5" /><path d="M9 9.5h.01M9 22.5h.01M14 9.5h9M14 22.5h9" />
        }
        @case ('full-stack') {
          <path d="M16 4 28 10 16 16 4 10zM4 16l12 6 12-6M4 22l12 6 12-6" />
        }
        @case ('mobile') {
          <rect x="9" y="3.5" width="14" height="25" rx="3.5" /><path d="M14 24.5h4M13 11l3 3 3-3" />
        }
        @case ('qa') {
          <circle cx="14" cy="14" r="9.5" /><path d="m21 21 7.5 7.5M10 14l3 3 5.5-6" />
        }
        @case ('datos') {
          <path d="M4 27.5h24M7.5 23v-6M14 23V11M20.5 23v-8M27 23V6" />
        }
        @case ('ia') {
          <circle cx="7" cy="9" r="3" /><circle cx="7" cy="23" r="3" /><circle cx="17" cy="16" r="3" /><circle cx="27" cy="16" r="1.5" /><path d="m9.5 10.7 5 3.6M9.5 21.3l5-3.6M20 16h5.5" />
        }
        @case ('devops') {
          <path d="M9.5 24a6 6 0 0 1-.8-11.9 8 8 0 0 1 15.3 1.7A5.2 5.2 0 0 1 23.5 24M16 28V17m-4 4 4-4 4 4" />
        }
        @case ('ciberseguridad') {
          <path d="M16 3.5 27 8v7.5c0 6.5-4.5 11-11 13-6.5-2-11-6.5-11-13V8zM12.5 15.5v-2a3.5 3.5 0 0 1 7 0v2M11.5 15.5h9v6h-9z" />
        }
        @case ('videojuegos') {
          <path d="M10 9h12a7 7 0 0 1 7 7.5c-.2 4-1.5 7.5-4 7.5-2.3 0-3-4-5-4h-8c-2 0-2.7 4-5 4-2.5 0-3.8-3.5-4-7.5A7 7 0 0 1 10 9zM10 12.5v5M7.5 15h5M20 13h.01M23.5 16.5h.01" />
        }
        @default {
          <circle cx="16" cy="16" r="12" /><path d="m20.5 11.5-3 6-6 3 3-6z" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
      width: 32px;
    }
    svg {
      display: block;
      width: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class IconoRoadmap {
  readonly id = input.required<string>();
}
