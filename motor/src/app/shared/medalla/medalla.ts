import { Component, computed, input } from '@angular/core';
import { Logro } from '../../core/progreso/avance';

/** La medalla de un logro. Sin ganar se ve apagada y, si se pasa el valor, cuánto falta. */
@Component({
  selector: 'app-medalla',
  template: `
    <span class="disco" aria-hidden="true">
      <svg viewBox="0 0 32 32">
        @switch (logro().mide) {
          @case ('lecciones') {
            <path d="M25 6C14 6 8 12 8 24M8 24l-1.5 3M25 6c1 8-4 15-15 15M14 15h7M11.5 19H18" />
          }
          @case ('racha') {
            <path d="M16 4c1 4.5 7 6.5 7 13.5a7 7 0 0 1-14 0c0-3 1.5-5 3-6.5.2 2 1.2 3.3 2.5 4C15 11.5 14.5 7.5 16 4z" />
          }
          @case ('empezados') {
            <circle cx="16" cy="16" r="11" /><path d="m20.5 11.5-3 6-6 3 3-6z" />
          }
          @case ('terminados') {
            <path d="M9 28V5h14l-3 5 3 5H9" />
          }
          @case ('programas') {
            <path d="M16 7 29 13l-13 6L3 13zM8.5 16v6c4 3 11 3 15 0v-6M29 13v7" />
          }
          @case ('xp') {
            <path d="m16 4.5 3.5 7.5 8 1-6 5.5 1.6 8L16 22.5l-7.1 4 1.6-8-6-5.5 8-1z" />
          }
        }
      </svg>
    </span>
    <span class="datos">
      <strong>{{ logro().titulo }}</strong>
      <span class="como">{{ logro().como }}</span>
      @if (falta(); as f) {
        <progress [value]="f.van" [max]="logro().meta" [attr.aria-label]="'Avance de ' + logro().titulo"></progress>
        <span class="van">{{ f.van }} de {{ logro().meta }}</span>
      }
    </span>
  `,
  host: { '[class.ganada]': '!falta()' },
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 16px;
      text-align: left;
    }
    .disco {
      display: grid;
      place-items: center;
      flex-shrink: 0;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      border: 2px dashed var(--borde-control);
      color: var(--tinta-suave);
    }
    .disco svg {
      width: 32px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    :host(.ganada) .disco {
      position: relative;
      overflow: hidden;
      border: 0;
      color: #fff;
      background: radial-gradient(circle at 30% 20%, #8b8ff9, #4f46e5 65%);
      box-shadow: inset 0 0 0 3px rgb(255 255 255 / 0.25);
    }
    /* Un brillo que cruza la medalla al aparecer y al pasar el mouse. */
    :host(.ganada) .disco::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(110deg, transparent 35%, rgb(255 255 255 / 0.55) 50%, transparent 65%);
      transform: translateX(-110%);
      animation: brillo 900ms 500ms ease-out;
    }
    :host(.ganada:hover) .disco::after {
      animation: brillo-otra 900ms ease-out;
    }
    @keyframes brillo {
      to {
        transform: translateX(110%);
      }
    }
    @keyframes brillo-otra {
      to {
        transform: translateX(110%);
      }
    }
    .datos {
      display: grid;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }
    .como,
    .van {
      font-size: 0.92rem;
      color: var(--tinta-suave);
    }
    progress {
      width: 100%;
      margin-top: 6px;
    }
  `,
})
export class Medalla {
  readonly logro = input.required<Logro>();
  /** Cuánto se lleva. Sin este dato, la medalla se muestra ganada. */
  readonly valor = input<number>();

  protected readonly falta = computed(() => {
    const van = this.valor();
    return van !== undefined && van < this.logro().meta ? { van } : null;
  });
}
