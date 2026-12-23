import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { EjercicioWeb } from '../../core/contenido/modelos';
import { Pistas } from '../pistas/pistas';
import { pistasTrasFallo, ResultadoEjercicio } from '../resultado';
import { CompiladorTs } from './compilador';
import { corregirWeb } from './correccion';
import { ErrorDeSintaxis } from './documento';
import { LaboratorioWeb } from './laboratorio-web';

/**
 * Ejercicio de HTML, CSS, JavaScript o TypeScript. "Comprobar" abre la página fuera de la vista y prueba
 * lo que hace (no el texto): vale cualquier solución que llegue al mismo resultado.
 */
@Component({
  selector: 'app-ejercicio-web',
  imports: [LaboratorioWeb, Pistas],
  template: `
    <app-laboratorio-web [(archivos)]="archivos" [soloLectura]="ejercicio().soloLectura ?? []" />

    @if (!completo()) {
      <div class="fila-acciones">
        <button type="button" class="boton boton-principal" (click)="comprobar()" [disabled]="corrigiendo()">
          {{ corrigiendo() ? 'Comprobando…' : 'Comprobar' }}
        </button>
      </div>
    }

    <div class="veredicto" aria-live="polite">
      @if (completo()) {
        <span class="ok">Bien. Funciona como tenía que funcionar.</span>
      } @else if (fallas().length) {
        <span class="mal">Todavía no:</span>
        <ul class="fallas">
          @for (f of fallas(); track f) {
            <li>{{ f }}</li>
          }
        </ul>
      }
    </div>

    <app-pistas
      [pistas]="ejercicio().pistas"
      [(reveladas)]="reveladas"
      [resuelto]="completo()"
      (verSolucion)="mostrarSolucion()"
    />
  `,
  styleUrl: '../ejercicio.css',
  styles: `
    .fallas {
      margin: 6px 0 0;
      padding-left: 20px;
      font-weight: 500;
      overflow-wrap: anywhere;
    }
  `,
})
export class EjercicioWebComponente {
  readonly ejercicio = input.required<EjercicioWeb>();
  readonly resuelto = output<ResultadoEjercicio>();

  private readonly compilador = inject(CompiladorTs);
  protected readonly archivos = linkedSignal(() => this.ejercicio().archivos);
  protected readonly fallas = signal<string[]>([]);
  protected readonly corrigiendo = signal(false);
  protected readonly completo = signal(false);
  protected readonly reveladas = signal(0);
  private fallos = 0;
  private usoAyuda = false;

  protected async comprobar(): Promise<void> {
    const ej = this.ejercicio();
    this.corrigiendo.set(true);
    const base = new URL('contenido/archivos/', document.baseURI).href;
    try {
      const mal = await corregirWeb(ej, this.archivos(), base, this.compilador.compilar);
      this.fallas.set(mal);
      if (!mal.length) this.terminar();
      else this.reveladas.set(pistasTrasFallo(this.reveladas(), ++this.fallos, ej.pistas.length));
    } catch (e) {
      this.fallas.set([
        e instanceof ErrorDeSintaxis ? e.message : 'No se pudo comprobar. Revisá la conexión y probá de nuevo.',
      ]);
    } finally {
      this.corrigiendo.set(false);
    }
  }

  protected mostrarSolucion(): void {
    this.usoAyuda = true;
    this.archivos.update((a) => ({ ...a, ...this.ejercicio().solucion }));
    this.fallas.set([]);
    this.terminar();
  }

  private terminar(): void {
    if (this.completo()) return;
    this.completo.set(true);
    this.resuelto.emit({ sinAyuda: !this.usoAyuda && this.reveladas() === 0 });
  }
}
