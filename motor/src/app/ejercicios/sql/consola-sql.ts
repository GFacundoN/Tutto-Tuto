import { Component, inject, input, model, OnInit, signal } from '@angular/core';
import { BaseDeDatos } from './base-de-datos';
import { ResultadoSentencia } from './sql';

/**
 * Editor de SQL con botón "Ejecutar": corre el código en PostgreSQL (en el navegador) y muestra lo
 * que devolvió cada sentencia, como una consola. Lo usan los ejemplos ejecutables y los ejercicios.
 */
@Component({
  selector: 'app-consola-sql',
  templateUrl: './consola-sql.html',
  styleUrl: './consola-sql.css',
})
export class ConsolaSql implements OnInit {
  /** model(): el padre lo pasa y además ve lo que se escribe ([(codigo)]="…"). */
  readonly codigo = model.required<string>();
  /** Lo que corre antes, sin mostrarse (los ejemplos anteriores de la lección). */
  readonly previos = input<string[]>([]);
  readonly titulo = input('consulta.sql');

  private readonly base = inject(BaseDeDatos);
  // El código con el que arrancó, para poder volver atrás después de editarlo.
  protected readonly original = signal('');
  protected readonly resultados = signal<ResultadoSentencia[] | null>(null);
  protected readonly ejecutando = signal(false);
  protected readonly falloCarga = signal(false);

  // ngOnInit: corre una vez, cuando los inputs ya tienen su valor.
  ngOnInit(): void {
    this.original.set(this.codigo());
  }

  protected async ejecutar(): Promise<void> {
    this.ejecutando.set(true);
    this.falloCarga.set(false);
    try {
      this.resultados.set(await this.base.ejecutar(this.codigo(), this.previos()));
    } catch {
      this.falloCarga.set(true);
    } finally {
      this.ejecutando.set(false);
    }
  }

  protected restaurar(): void {
    this.codigo.set(this.original());
    this.resultados.set(null);
  }

  /** Tab inserta dos espacios en vez de salir del editor (Shift+Tab, o Esc y después Tab, sí sale). */
  protected alTeclear(evento: KeyboardEvent): void {
    const area = evento.target as HTMLTextAreaElement;
    if (evento.key === 'Escape') {
      area.dataset['salir'] = '1';
      return;
    }
    if (evento.key === 'Enter' && (evento.ctrlKey || evento.metaKey)) {
      evento.preventDefault();
      this.ejecutar();
      return;
    }
    if (evento.key !== 'Tab' || evento.shiftKey || area.dataset['salir']) {
      delete area.dataset['salir'];
      return;
    }
    evento.preventDefault();
    const { selectionStart: a, selectionEnd: b, value } = area;
    area.value = value.slice(0, a) + '  ' + value.slice(b);
    area.selectionStart = area.selectionEnd = a + 2;
    this.codigo.set(area.value);
  }

  protected lineas(texto: string): number {
    return Math.min(22, Math.max(3, texto.split('\n').length + 1));
  }
}
