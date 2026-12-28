import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { claveDe, cursosGuardados, leer } from '../almacenamiento';
import { Catalogo } from '../contenido/catalogo';
import { CursoResumen } from '../contenido/modelos';
import { Programas } from '../contenido/programas';
import { CursoActual } from '../curso-actual';
import { avanceCurso, AvanceCurso, Foto, medir, Recorridos } from './avance';
import { Progreso, PROGRESO_VACIO } from './progreso';

/**
 * El avance en todos los cursos a la vez. Progreso solo conoce el curso abierto; acá se suma lo guardado
 * de los demás, para saber si terminaste un programa, cómo vas en un roadmap y qué logros tenés.
 */
@Injectable({ providedIn: 'root' })
export class AvanceGeneral {
  private readonly cursoActual = inject(CursoActual);
  private readonly progreso = inject(Progreso);
  private readonly programas = inject(Programas);

  private readonly catalogo = inject(Catalogo);
  private readonly indice = rxResource({ stream: () => this.catalogo.cursos() });
  readonly listo = computed(() => this.indice.hasValue());

  readonly resumenes = computed<Map<string, CursoResumen>>(
    () => new Map((this.indice.hasValue() ? this.indice.value() : []).filter((c) => c.curso).map((c) => [c.resumen.id, c.resumen])),
  );
  readonly recorridos = computed<Record<string, Recorridos>>(() =>
    Object.fromEntries(
      (this.indice.hasValue() ? this.indice.value() : []).map(({ resumen, curso }) => [
        resumen.id,
        curso?.versiones.map((v) => v.niveles.flatMap((n) => n.lecciones)) ?? [],
      ]),
    ),
  );

  /**
   * Lo de los otros cursos se lee de localStorage; lo del curso abierto, del signal en memoria, porque
   * se guarda un instante después de cambiar. Se vuelve a calcular al cambiar de curso o de avance.
   */
  readonly foto = computed<Foto>(() => {
    const actual = this.cursoActual.cursoId();
    const estado = this.progreso.estado();
    const foto: Foto = Object.fromEntries(
      cursosGuardados().map((id) => [id, { ...PROGRESO_VACIO, ...leer(claveDe(id, 'progreso'), {}) }]),
    );
    if (actual) foto[actual] = estado;
    return foto;
  });

  readonly medidas = computed(() => this.medir(this.foto()));

  medir(foto: Foto) {
    return medir(foto, this.recorridos(), this.programas.lista().map((p) => p.cursos));
  }

  curso(id: string, foto = this.foto()): AvanceCurso {
    return avanceCurso(this.recorridos()[id] ?? [], foto[id]);
  }

  programaTerminado(cursos: string[], foto = this.foto()): boolean {
    return cursos.length > 0 && cursos.every((id) => this.curso(id, foto).terminado);
  }
}
