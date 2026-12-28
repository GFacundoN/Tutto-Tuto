import { avanceCurso, logrosNuevos, medir, mejorRacha } from './avance';
import { armarCamino, recomendar } from '../contenido/camino';
import { Roadmap } from '../contenido/modelos';
import { EstadoProgreso, PROGRESO_VACIO } from './progreso';

const estado = (ids: string[], dias: string[] = []): EstadoProgreso => ({
  ...PROGRESO_VACIO,
  completadas: Object.fromEntries(ids.map((id) => [id, '2026-12-01'])),
  diasActivos: dias,
});

describe('avanceCurso', () => {
  // El recorrido corto no tiene la lección "extra" del largo.
  const recorridos = [['a', 'b'], ['a', 'b', 'extra']];

  it('alcanza con terminar un recorrido', () => {
    expect(avanceCurso(recorridos, estado(['a', 'b']))).toEqual({ hechas: 2, total: 2, terminado: true });
  });
  it('sin progreso no está terminado', () => {
    expect(avanceCurso(recorridos)).toEqual({ hechas: 0, total: 2, terminado: false });
  });
  it('un curso sin lecciones no cuenta como terminado', () => {
    expect(avanceCurso([], estado([])).terminado).toBe(false);
  });
});

describe('mejorRacha', () => {
  it('recuerda la más larga aunque se haya cortado', () => {
    expect(mejorRacha(['2026-10-31', '2026-11-01', '2026-11-02', '2026-11-10'])).toBe(3);
  });
  it('un día repetido en dos cursos cuenta una vez', () => {
    expect(mejorRacha(['2026-11-01', '2026-11-01'])).toBe(1);
  });
});

describe('logros', () => {
  const cursos = { html: [['a']], css: [['b']] };
  const pack = [['html', 'css']];

  it('el programa se completa sin importar qué curso se termina último', () => {
    const conHtml = medir({ html: estado(['a']) }, cursos, pack);
    const conCss = medir({ css: estado(['b']) }, cursos, pack);
    const todo = medir({ html: estado(['a']), css: estado(['b']) }, cursos, pack);
    expect(logrosNuevos(conHtml, todo).map((l) => l.id)).toContain('programa');
    expect(logrosNuevos(conCss, todo).map((l) => l.id)).toContain('programa');
  });
  it('repetir algo ya hecho no vuelve a dar el logro', () => {
    const m = medir({ html: estado(['a']) }, cursos, pack);
    expect(logrosNuevos(m, m)).toEqual([]);
  });
});

describe('armarCamino', () => {
  const roadmap = {
    etapas: [{ titulo: 'E', pasos: [{ id: 'sql', porque: '' }, { id: 'futuro', titulo: 'Futuro', porque: '' }] }],
  } as unknown as Roadmap;
  const cursos = new Map([['sql', { id: 'sql', titulo: 'SQL', descripcion: '', color: '' }]]);

  it('un paso sin curso queda como pronto y no cuenta en el porcentaje', () => {
    const c = armarCamino(roadmap, undefined, cursos, () => ({ hechas: 2, total: 2, terminado: true }));
    expect(c.etapas[0].pasos.map((p) => p.estado)).toEqual(['terminado', 'pronto']);
    expect(c).toMatchObject({ porcentaje: 100, cursos: 1, terminados: 1, pronto: 1, siguiente: undefined });
  });
});

describe('recomendar', () => {
  it('ordena por puntos y deja afuera los que no sumaron', () => {
    expect(recomendar(['a', 'b', 'c'], [['b'], ['b', 'c']])).toEqual(['b', 'c']);
  });
});
