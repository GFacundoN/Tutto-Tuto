import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { recomendar } from '../../core/contenido/camino';
import { Roadmaps } from '../../core/contenido/roadmaps';
import { IconoRoadmap } from '../../shared/icono-roadmap/icono-roadmap';
import { Tuto } from '../../shared/tuto/tuto';

/** Tres preguntas para quien no sabe por dónde empezar. No guarda las respuestas. */
@Component({
  selector: 'app-test-camino',
  imports: [RouterLink, IconoRoadmap, Tuto],
  templateUrl: './test-camino.html',
  styleUrl: './test-camino.css',
})
export class TestCamino {
  protected readonly roadmaps = inject(Roadmaps);
  protected readonly empezado = signal(false);
  private readonly respuestas = signal<string[][]>([]);

  protected readonly numero = computed(() => this.respuestas().length);
  protected readonly pregunta = computed(() => this.roadmaps.preguntas()[this.numero()]);
  protected readonly resultado = computed(() => {
    const lista = this.roadmaps.lista();
    return recomendar(lista.map((r) => r.id), this.respuestas()).flatMap((id) => lista.find((r) => r.id === id) ?? []);
  });

  protected empezar(): void {
    this.respuestas.set([]);
    this.empezado.set(true);
    this.enfocar();
  }

  protected responder(suma: string[]): void {
    this.respuestas.update((r) => [...r, suma]);
    this.enfocar();
  }

  protected volver(): void {
    this.respuestas.update((r) => r.slice(0, -1));
    this.enfocar();
  }

  /** El foco sigue a la pregunta, para quien usa teclado o lector de pantalla. */
  private enfocar(): void {
    setTimeout(() => document.getElementById('titulo-test')?.focus({ preventScroll: true }));
  }
}
