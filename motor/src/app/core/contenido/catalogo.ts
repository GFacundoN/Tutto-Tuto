import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { Curso, CursoResumen } from './modelos';
import { armarTarjeta, TarjetaCurso } from './tarjeta-curso';

/** Los cursos con sus datos y tu avance: lo usan el inicio y las páginas de programa. */
@Injectable({ providedIn: 'root' })
export class Catalogo {
  private readonly http = inject(HttpClient);

  /**
   * Lee el índice y después (switchMap) pide todos los curso.json en paralelo (forkJoin).
   * Si un curso falla, se muestra igual con lo que dice el índice.
   */
  tarjetas(soloIds?: string[]): Observable<TarjetaCurso[]> {
    return this.http.get<CursoResumen[]>('contenido/cursos.json').pipe(
      map((todos) => (soloIds ? soloIds.flatMap((id) => todos.find((c) => c.id === id) ?? []) : todos)),
      switchMap((resumenes) => (resumenes.length ? forkJoin(resumenes.map((r) => this.tarjeta(r))) : of([]))),
    );
  }

  /** El índice con el curso.json de cada uno (null si no está publicado o no se pudo leer). */
  cursos(): Observable<{ resumen: CursoResumen; curso: Curso | null }[]> {
    return this.http.get<CursoResumen[]>('contenido/cursos.json').pipe(
      switchMap((todos) =>
        forkJoin(
          todos.map((resumen) =>
            resumen.estado === 'proximamente'
              ? of({ resumen, curso: null })
              : this.http.get<Curso>(`contenido/${resumen.id}/curso.json`).pipe(
                  map((curso) => ({ resumen, curso })),
                  catchError(() => of({ resumen, curso: null })),
                ),
          ),
        ),
      ),
    );
  }

  private tarjeta(resumen: CursoResumen): Observable<TarjetaCurso> {
    if (resumen.estado === 'proximamente') return of(armarTarjeta(resumen, null));
    return this.http.get<Curso>(`contenido/${resumen.id}/curso.json`).pipe(
      map((curso) => armarTarjeta(resumen, curso)),
      catchError(() => of(armarTarjeta(resumen, null))),
    );
  }
}
