import { buscar, LeccionBuscable } from './buscar';

const leccion = (id: string, titulo: string, objetivo = '', claves = '', nombreCurso = 'SQL'): LeccionBuscable => ({
  curso: 'c', nombreCurso, id, titulo, objetivo, minutos: 10, claves,
});
const TODAS = [
  leccion('a', 'Transacciones', 'guardar todo o nada', 'begin commit rollback'),
  leccion('b', 'Rescatar lo perdido', 'recuperar commits', 'git reflog', 'Git'),
  leccion('c', 'Tu primer commit', '', 'git add', 'Git'),
];
const ids = (q: string) => buscar(TODAS, q).map((l) => l.id);

describe('buscar', () => {
  it('no distingue tildes ni mayúsculas', () => expect(ids('PÉRDIDO')).toEqual(['b']));
  it('encuentra por el comienzo de una palabra', () => expect(ids('transacción'.slice(0, 9))).toEqual(['a']));
  it('pone primero lo que está en el título', () => expect(ids('commit')).toEqual(['c', 'b', 'a']));
  it('pide que estén todas las palabras', () => expect(ids('git reflog')).toEqual(['b']));
  it('sin texto no devuelve nada', () => expect(ids('  ')).toEqual([]));
});
