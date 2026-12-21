import { httpResource } from '@angular/common/http';
import { Component, computed, ElementRef, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { buscar, LeccionBuscable } from './buscar';

/** Busca en todas las lecciones. Se abre con el botón del encabezado, con Ctrl+K o con "/". */
@Component({
  selector: 'app-buscador',
  imports: [RouterLink],
  templateUrl: './buscador.html',
  styleUrl: './buscador.css',
  host: { '(document:keydown)': 'atajo($event)' },
})
export class Buscador {
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  // El índice se pide recién al abrir el buscador por primera vez.
  private readonly pedido = signal(false);
  protected readonly indice = httpResource<LeccionBuscable[]>(() => (this.pedido() ? 'contenido/buscador.json' : undefined));
  protected readonly texto = signal('');
  protected readonly resultados = computed(() =>
    this.indice.hasValue() ? buscar(this.indice.value(), this.texto()) : [],
  );
  protected readonly ideas = ['git rebase', 'transacciones', 'signals', 'docker compose', 'selectores'];

  abrir(): void {
    this.pedido.set(true);
    this.dialogo().nativeElement.showModal();
  }

  protected cerrar(): void {
    this.dialogo().nativeElement.close();
  }

  protected atajo(e: KeyboardEvent): void {
    const escribiendo = (e.target as Element).closest?.('input, textarea, select, [contenteditable]');
    const esAtajo = ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !escribiendo);
    if (!esAtajo || this.dialogo().nativeElement.open) return;
    e.preventDefault();
    this.abrir();
  }

  /** Enter va al primero; las flechas recorren los resultados sin soltar el teclado. */
  protected mover(e: KeyboardEvent): void {
    const caja = this.dialogo().nativeElement;
    const enlaces = [...caja.querySelectorAll<HTMLElement>('a')];
    const i = enlaces.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Enter' && i < 0) enlaces[0]?.click();
    else if (e.key === 'ArrowDown') enlaces[Math.min(i + 1, enlaces.length - 1)]?.focus();
    else if (e.key === 'ArrowUp' && i > 0) enlaces[i - 1].focus();
    else if (e.key === 'ArrowUp' && i === 0) caja.querySelector('input')?.focus();
    else return;
    e.preventDefault();
  }
}
