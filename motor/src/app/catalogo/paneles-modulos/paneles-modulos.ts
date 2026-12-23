import { Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Programa } from '../../core/contenido/modelos';
import { TarjetaCurso } from '../../core/contenido/tarjeta-curso';

/** Lo que muestra un panel: un curso suelto o un programa entero. */
interface Panel {
  id: string;
  area?: string;
  titulo: string;
  meta: string;
  descripcion: string;
  usas: string[];
  logros: string[];
  enlace: string[] | null;
  empezado: boolean;
}

/**
 * Paneles expandibles (estilo "expanding panels"), uno por curso del índice. Los cursos que forman un
 * programa comparten un solo panel, para que en la fila entren todos:
 * - Desktop (≥1200px): fila de tarjetas con alturas escalonadas alineadas abajo. La activa
 *   (hover, foco o clic) se ensancha, crece al alto completo, se ilumina con el color del
 *   curso y recién entonces muestra su detalle.
 * - Celular/tablet: carrusel horizontal con flechas y puntos; todas las tarjetas completas.
 * Los datos vienen del home (cursos.json + lo calculado de cada curso.json): agregar un
 * curso al índice agrega su panel, sin tocar código.
 */
@Component({
  selector: 'app-paneles-modulos',
  imports: [RouterLink],
  templateUrl: './paneles-modulos.html',
  styleUrl: './paneles-modulos.css',
})
export class PanelesModulos {
  // input(): propiedad que recibe un valor del padre (<app-paneles-modulos [cursos]="...">). Es un signal.
  readonly cursos = input.required<TarjetaCurso[]>();
  readonly programas = input<Programa[]>([]);

  protected readonly paneles = computed(() => {
    const cursos = this.cursos();
    return cursos.flatMap((c) => {
      const programa = this.programas().find((p) => p.cursos.includes(c.resumen.id));
      if (!programa) return [deCurso(c)];
      // El programa ocupa el lugar de su primer curso; los demás no repiten panel.
      return programa.cursos[0] === c.resumen.id ? [dePrograma(programa, cursos)] : [];
    });
  });
  protected readonly activo = signal(0);

  private readonly pista = viewChild<ElementRef<HTMLElement>>('pista');

  protected activar(indice: number): void {
    this.activo.set(indice);
  }

  /** El hover solo abre tarjetas en desktop; en el carrusel el punto activo lo marca el scroll. */
  protected alPasar(indice: number): void {
    if (matchMedia('(min-width: 1200px)').matches) this.activo.set(indice);
  }

  /** Flechas y puntos: activan la tarjeta y, en el carrusel, la traen a la vista. */
  protected irA(indice: number): void {
    const destino = Math.max(0, Math.min(this.paneles().length - 1, indice));
    this.activo.set(destino);
    const pista = this.pista()?.nativeElement;
    const tarjeta = pista?.children[destino] as HTMLElement | undefined;
    if (pista && tarjeta && pista.scrollWidth > pista.clientWidth) {
      const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
      pista.scrollTo({ left: tarjeta.offsetLeft - pista.offsetLeft, behavior: reducir ? 'auto' : 'smooth' });
    }
  }

  /** En el carrusel, el punto activo sigue al scroll. requestAnimationFrame evita recalcular de más. */
  private esperando = false;
  protected alDesplazar(): void {
    if (this.esperando) return;
    this.esperando = true;
    requestAnimationFrame(() => {
      this.esperando = false;
      const pista = this.pista()?.nativeElement;
      if (!pista || pista.scrollWidth <= pista.clientWidth) return;
      const ancho = (pista.children[0] as HTMLElement | undefined)?.offsetWidth ?? 1;
      this.activo.set(Math.round(pista.scrollLeft / (ancho + 12)));
    });
  }
}


function deCurso(c: TarjetaCurso): Panel {
  const { id, area, titulo, descripcion, usas = [], logros = [] } = c.resumen;
  return {
    id,
    area,
    titulo,
    descripcion,
    usas,
    logros,
    meta: c.disponible ? `${c.lecciones} lecciones, ${c.modulos} módulos` : 'Próximamente',
    enlace: c.disponible ? ['/', id] : null,
    empezado: c.completadas > 0,
  };
}

function dePrograma(p: Programa, todos: TarjetaCurso[]): Panel {
  const cursos = todos.filter((c) => p.cursos.includes(c.resumen.id));
  const lecciones = cursos.reduce((t, c) => t + c.lecciones, 0);
  return {
    id: p.id,
    area: 'Programa',
    titulo: p.titulo,
    descripcion: p.descripcion,
    usas: cursos.map((c) => c.resumen.titulo),
    logros: p.logros,
    meta: `${cursos.length} cursos, ${lecciones} lecciones`,
    enlace: ['/programa', p.id],
    empezado: cursos.some((c) => c.completadas > 0),
  };
}
