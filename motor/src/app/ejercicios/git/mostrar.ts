// Cómo muestra Git los cambios y el historial: diff, estadísticas, log y su dibujo con --graph.
import { contarCambios, diffUnificado } from './diferencias';
import { Arbol, idArchivo } from './objetos';
import { asunto, comparar, corto, DatosGit, idActual, ramaActual } from './repositorio';

export const plural = (n: number, palabra: string) => `${n} ${palabra}${n === 1 ? '' : 's'}`;

const DIAS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mon Dec 21 10:00:00 2026 -0300" */
export function fechaGit(segundos: number): string {
  const d = new Date((segundos - 3 * 3600) * 1000);
  return `${DIAS[d.getUTCDay()]} ${MESES[d.getUTCMonth()]} ${d.getUTCDate()} ${d.toISOString().slice(11, 19)} ${d.getUTCFullYear()} -0300`;
}

/** ¿La ruta entra en lo que se escribió? Acepta ".", carpetas y comodines (*.css). */
export function coincide(patron: string, ruta: string): boolean {
  const p = patron.replace(/^\.\//, '').replace(/\/$/, '');
  if (p === '.' || p === '') return true;
  if (p.includes('*')) {
    const regla = p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${regla}$`).test(ruta);
  }
  return ruta === p || ruta.startsWith(p + '/');
}

export function diffDe(antes: Arbol, despues: Arbol, rutas?: string[]): string[] {
  return comparar(antes, despues)
    .filter(({ ruta }) => !rutas?.length || rutas.some((r) => coincide(r, ruta)))
    .flatMap(({ ruta, estado }) => {
      const id = (a: Arbol) => (ruta in a ? corto(idArchivo(a[ruta])) : '0000000');
      const cuerpo = diffUnificado(antes[ruta] ?? '', despues[ruta] ?? '');
      const modo = { A: ['new file mode 100644'], D: ['deleted file mode 100644'], M: [] }[estado];
      return [
        `diff --git a/${ruta} b/${ruta}`,
        ...modo,
        `index ${id(antes)}..${id(despues)}${estado === 'M' ? ' 100644' : ''}`,
        ...(cuerpo.length
          ? [
              `--- ${estado === 'A' ? '/dev/null' : 'a/' + ruta}`,
              `+++ ${estado === 'D' ? '/dev/null' : 'b/' + ruta}`,
              ...cuerpo,
            ]
          : []),
      ];
    });
}

/** " 2 files changed, 3 insertions(+)" */
export function resumen(antes: Arbol, despues: Arbol): string {
  const cs = comparar(antes, despues);
  let mas = 0;
  let menos = 0;
  for (const { ruta } of cs) {
    const t = contarCambios(antes[ruta] ?? '', despues[ruta] ?? '');
    mas += t.mas;
    menos += t.menos;
  }
  let s = ` ${plural(cs.length, 'file')} changed`;
  if (mas || !menos) s += `, ${plural(mas, 'insertion')}(+)`;
  if (menos || !mas) s += `, ${plural(menos, 'deletion')}(-)`;
  return s;
}

export function estadistica(antes: Arbol, despues: Arbol): string[] {
  const cs = comparar(antes, despues).map((c) => ({
    ruta: c.ruta,
    ...contarCambios(antes[c.ruta] ?? '', despues[c.ruta] ?? ''),
  }));
  if (!cs.length) return [];
  const nombre = Math.max(...cs.map((c) => c.ruta.length));
  const numero = Math.max(...cs.map((c) => String(c.mas + c.menos).length));
  const fila = (c: (typeof cs)[number]) => {
    const signos = '+'.repeat(Math.min(c.mas, 40)) + '-'.repeat(Math.min(c.menos, 40));
    return ` ${c.ruta.padEnd(nombre)} | ${String(c.mas + c.menos).padStart(numero)} ${signos}`.trimEnd();
  };
  return [...cs.map(fila), resumen(antes, despues)];
}

/** " create mode 100644 archivo" */
export const modos = (antes: Arbol, despues: Arbol): string[] =>
  comparar(antes, despues)
    .filter((c) => c.estado !== 'M')
    .map((c) => ` ${c.estado === 'A' ? 'create' : 'delete'} mode 100644 ${c.ruta}`);

/** Lo que va entre paréntesis al lado de un commit: HEAD, tags y ramas. */
export function adornos(g: DatosGit): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  const poner = (id: string, texto: string) => mapa.set(id, [...(mapa.get(id) ?? []), texto]);
  const actual = idActual(g);
  const rama = ramaActual(g);
  const alReves = (o: Record<string, unknown>) => Object.keys(o).sort().reverse();
  if (actual) poner(actual, rama ? `HEAD -> ${rama}` : 'HEAD');
  for (const t of alReves(g.tags)) poner(g.tags[t].commit, `tag: ${t}`);
  for (const r of alReves(g.remotas)) poner(g.remotas[r], r);
  if (g.principalRemota && g.remotas[g.principalRemota]) poner(g.remotas[g.principalRemota], 'origin/HEAD');
  for (const r of alReves(g.ramas)) if (r !== rama) poner(g.ramas[r], r);
  return mapa;
}

export const sangrar = (mensaje: string) => mensaje.split('\n').map((l) => (l ? `    ${l}` : ''));

export function textoCommit(g: DatosGit, id: string, unaLinea: boolean, ads: Map<string, string[]>): string[] {
  const c = g.objetos.get(id)!;
  const ad = ads.has(id) ? ` (${ads.get(id)!.join(', ')})` : '';
  if (unaLinea) return [`${corto(id)}${ad} ${asunto(c.mensaje)}`];
  return [
    `commit ${id}${ad}`,
    ...(c.padres.length > 1 ? [`Merge: ${c.padres.map(corto).join(' ')}`] : []),
    `Author: ${c.autor.nombre} <${c.autor.correo}>`,
    `Date:   ${fechaGit(c.autor.fecha)}`,
    '',
    ...sangrar(c.mensaje),
  ];
}

/** El dibujo de git log --graph: una columna por línea de historia. */
export function conDibujo(g: DatosGit, lista: string[], texto: (id: string) => string[]): string[] {
  const salida: string[] = [];
  const poner = (s: string) => salida.push(s.trimEnd());
  const dentro = new Set(lista);
  let columnas: string[] = [];
  lista.forEach((id, n) => {
    let i = columnas.indexOf(id);
    if (i < 0) i = columnas.push(id) - 1;
    const padres = g.objetos.get(id)!.padres.filter((p) => dentro.has(p));
    const esMerge = padres.length > 1;
    const antes = '| '.repeat(i);
    const despues = columnas.length - i - 1;
    const [primera, ...resto] = texto(id);
    const varias = resto.length > 0;
    poner(`${antes}* ${esMerge ? '  ' : ''}${'| '.repeat(despues)}${primera}`);
    // Las filas de dibujo que siguen: la que abre un merge y las que juntan columnas.
    const filas: string[] = esMerge ? [`${antes}|\\  ${'\\ '.repeat(despues)}`] : [];
    columnas.splice(i, 1, ...padres);
    const ancho = columnas.length * 2;
    // Dos columnas que llegan al mismo commit se juntan, de derecha a izquierda.
    for (let k = columnas.length - 1; k > 0; k--) {
      const j = columnas.indexOf(columnas[k]);
      if (j === k) continue;
      const salto = k - j;
      const izquierda = '| '.repeat(j);
      const fin = ' /'.repeat(columnas.length - k - 1);
      if (salto === 1) filas.push(`${izquierda}|/ ${fin}`);
      else {
        filas.push(`${izquierda}|${'_|'.repeat(salto - 1)}/${fin}`);
        filas.push(`${izquierda}|/${'| '.repeat(columnas.length - j - 2)}`);
      }
      columnas = columnas.filter((_, q) => q !== k);
    }
    const relleno = '| '.repeat(columnas.length);
    while (filas.length || resto.length) poner((filas.shift() ?? relleno).padEnd(ancho || 2) + (resto.shift() ?? ''));
    if (varias && n < lista.length - 1) poner(relleno);
  });
  return salida;
}
