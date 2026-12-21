import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import { EjercicioGit } from '../../core/contenido/modelos';
import { Pistas } from '../pistas/pistas';
import { pistasTrasFallo, ResultadoEjercicio } from '../resultado';
import { corregirGit } from './correccion';
import { LaboratorioGit } from './laboratorio-git';

/**
 * Ejercicio de Git: se trabaja en el laboratorio y "Comprobar" compara cómo quedó el repositorio con
 * cómo queda con la solución (vale cualquier camino que llegue a lo mismo).
 */
@Component({
  selector: 'app-ejercicio-git',
  imports: [LaboratorioGit, Pistas],
  template: `
    <app-laboratorio-git titulo="Tu repositorio" [previos]="previos()" [guion]="guion()" />

    @if (!completo()) {
      <div class="fila-acciones">
        <button type="button" class="boton boton-principal" (click)="comprobar()">Comprobar</button>
      </div>
    }

    <div class="veredicto" aria-live="polite">
      @if (completo()) {
        @if (!guion()) {
          <span class="ok">Bien. El repositorio quedó como tenía que quedar.</span>
        } @else {
          <span>El laboratorio volvió al principio: corré la solución paso a paso y mirá qué cambia.</span>
        }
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
    }
  `,
})
export class EjercicioGitComponente {
  readonly ejercicio = input.required<EjercicioGit>();
  readonly resuelto = output<ResultadoEjercicio>();

  private readonly laboratorio = viewChild.required(LaboratorioGit);
  // Con la solución a la vista el array es nuevo, y eso hace que el laboratorio vuelva a empezar.
  protected readonly guion = signal('');
  protected readonly previos = computed(() => (this.guion(), [this.ejercicio().preparacion ?? '']));
  protected readonly fallas = signal<string[]>([]);
  protected readonly completo = signal(false);
  protected readonly reveladas = signal(0);
  private fallos = 0;
  private usoAyuda = false;

  protected comprobar(): void {
    const mal = corregirGit(this.laboratorio().mundo(), this.ejercicio());
    this.fallas.set(mal);
    if (!mal.length) return this.terminar();
    this.fallos++;
    this.reveladas.set(pistasTrasFallo(this.reveladas(), this.fallos, this.ejercicio().pistas.length));
  }

  protected mostrarSolucion(): void {
    this.usoAyuda = true;
    this.guion.set(this.ejercicio().solucion);
    this.terminar();
  }

  private terminar(): void {
    if (this.completo()) return;
    this.completo.set(true);
    this.resuelto.emit({ sinAyuda: !this.usoAyuda && this.reveladas() === 0 });
  }
}
