import { Component } from '@angular/core';

/**
 * La marca: Tuto, el tucán. De día el cuerpo es índigo y de noche casi blanco; el pico y el ojo no cambian.
 * El mismo dibujo está en public/favicon.svg.
 */
@Component({
  selector: 'app-logo',
  template: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path class="cuerpo" d="M3 25C3 14.5 10 8 19 8c5 0 8.5 1.5 10.5 4v24C29.5 49 21 57 9 57H6a3 3 0 0 1-3-3z" />
      <path class="pico" d="M33 11.5C36 9.2 39.5 8 43.5 8 55.5 8 62 18 61.5 35c-.1 2.6-3 3.6-4.6 1.6C53 31.5 45 30 33 30z" />
      <path class="cuerpo" d="M61.19 27.21c.29 2.4.39 5 .31 7.79-.1 2.6-3 3.6-4.6 1.6-.6-.78-1.29-1.48-2.09-2.1z" />
      <circle class="ojo" cx="18.5" cy="22" r="6.5" />
      <circle class="iris" cx="20" cy="22" r="3.2" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
      width: 30px;
      height: 30px;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .cuerpo {
      fill: var(--marca-cuerpo);
    }
    .pico {
      fill: var(--marca-pico);
    }
    .ojo {
      fill: var(--marca-ojo);
    }
    .iris {
      fill: var(--marca-iris);
    }
  `,
})
export class Logo {}
