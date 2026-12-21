import { Component } from '@angular/core';

/**
 * La marca: las dos T de Tutto-Tuto separadas por una barra "/", como en una ruta o un cierre de etiqueta.
 * El mismo dibujo está en public/favicon.svg.
 */
@Component({
  selector: 'app-logo',
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        class="una"
        d="M3.7 4h15.6l-4.6 7.4v15a1.7 1.7 0 0 1-1.7 1.7H9.1a1.7 1.7 0 0 1-1.7-1.7v-15H3.7A1.7 1.7 0 0 1 2 9.7V5.7A1.7 1.7 0 0 1 3.7 4z"
      />
      <path
        class="otra"
        d="M21.9 4h6.4A1.7 1.7 0 0 1 30 5.7v4a1.7 1.7 0 0 1-1.7 1.7h-3.7v15a1.7 1.7 0 0 1-1.7 1.7H19a1.7 1.7 0 0 1-1.7-1.7v-15z"
      />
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
    .una {
      fill: var(--marca-1);
    }
    .otra {
      fill: var(--marca-2);
    }
  `,
})
export class Logo {}
