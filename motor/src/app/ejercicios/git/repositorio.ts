// El estado de un repositorio y las operaciones de base: buscar commits, comparar versiones y
// mezclarlas. Los comandos (comandos.ts) se apoyan en esto.
import { juntar } from './diferencias';
import { Arbol, Commit, crearCommit, Firma } from './objetos';

export interface EntradaReflog {
  id: string;
  mensaje: string;
}

export interface Guardado {
  id: string;
  padre: string;
  trabajo: Arbol;
  sinSeguimiento: Arbol;
  mensaje: string;
}

/** Una operación que quedó a mitad de camino por un conflicto. */
export type EnCurso =
  | { tipo: 'merge'; otro: string; mensaje: string }
  | { tipo: 'cherry-pick' | 'revert'; commit: string; mensaje: string }
  | {
      tipo: 'rebase';
      /** Cómo se lo llama en el reflog. */
      nombre: 'rebase' | 'pull --rebase';
      rama: string;
      /** Dónde estaba la rama antes de empezar (para --abort). */
      original: string;
      sobre: string;
      commit: string;
      faltan: string[];
      hechos: string[];
    };

export interface Tag {
  commit: string;
  /** El del tag anotado; en un tag simple, el del commit. */
  id: string;
  anotado?: { mensaje: string; quien: Firma };
}

export interface DatosGit {
  objetos: Map<string, Commit>;
  ramas: Record<string, string>;
  remotas: Record<string, string>;
  tags: Record<string, Tag>;
  head: { rama: string } | { suelta: string };
  indice: Arbol;
  /** Archivos con conflictos sin resolver, con las tres versiones. */
  conflictos: Record<string, { base?: string; nuestro?: string; suyo?: string }>;
  enCurso?: EnCurso;
  /** Mensaje preparado por merge --squash. */
  mensajeListo?: string;
  reflog: EntradaReflog[];
  guardados: Guardado[];
  config: Record<string, string>;
  /** rama local -> rama remota que sigue ("origin/main"). */
  sigue: Record<string, string>;
  remotos: Record<string, string>;
  /** La rama principal del remoto (origin/HEAD), si se clonó. */
  principalRemota?: string;
}

export interface Carpeta {
  archivos: Arbol;
  git?: DatosGit;
}

/** El repositorio compartido (GitHub): solo objetos, ramas y tags. */
export interface Remoto {
  objetos: Map<string, Commit>;
  ramas: Record<string, string>;
  tags: Record<string, Tag>;
}

export class ErrorGit extends Error {}
export const fallar = (texto: string): never => {
  throw new ErrorGit(texto);
};

export const corto = (id: string) => id.slice(0, 7);
export const asunto = (mensaje: string) => mensaje.split('\n')[0];

export function gitNuevo(config: Record<string, string>): DatosGit {
  return {
    objetos: new Map(),
    ramas: {},
    remotas: {},
    tags: {},
    head: { rama: 'main' },
    indice: {},
    conflictos: {},
    reflog: [],
    guardados: [],
    config: { ...config },
    sigue: {},
    remotos: {},
  };
}

export const necesitaGit = (c: Carpeta): DatosGit =>
  c.git ?? fallar('fatal: not a git repository (or any of the parent directories): .git');

export const ramaActual = (g: DatosGit) => ('rama' in g.head ? g.head.rama : undefined);
export const idActual = (g: DatosGit): string | undefined =>
  'rama' in g.head ? g.ramas[g.head.rama] : g.head.suelta;
export const arbolDe = (g: DatosGit, id: string | undefined): Arbol => (id ? g.objetos.get(id)!.arbol : {});

/** Mueve HEAD (y la rama en la que está) y lo anota en el reflog. */
export function mover(g: DatosGit, id: string, mensaje: string): void {
  if ('rama' in g.head) g.ramas[g.head.rama] = id;
  else g.head = { suelta: id };
  g.reflog.unshift({ id, mensaje });
}

/** Resuelve HEAD, ramas, tags, hashes cortos y los sufijos ~n, ^ y @{n}. */
export function resolver(g: DatosGit, texto: string): string | undefined {
  const partes = texto.match(/^(.+?)((?:~\d*|\^\d?|@\{\d+\})*)$/);
  if (!partes) return undefined;
  let nombre = partes[1];
  let sufijos = partes[2];
  if (texto.startsWith('@{')) [nombre, sufijos] = ['HEAD', texto];
  if (nombre === '@') nombre = 'HEAD';
  let id: string | undefined;
  if (nombre === 'HEAD') id = idActual(g);
  else if (nombre === 'ORIG_HEAD') id = g.reflog[1]?.id;
  else if (Object.hasOwn(g.tags, nombre)) id = g.tags[nombre].commit;
  else if (Object.hasOwn(g.ramas, nombre)) id = g.ramas[nombre];
  else if (Object.hasOwn(g.remotas, nombre)) id = g.remotas[nombre];
  else if (/^[0-9a-f]{4,40}$/.test(nombre)) {
    const posibles = [...g.objetos.keys()].filter((x) => x.startsWith(nombre));
    if (posibles.length === 1) id = posibles[0];
  }
  for (const s of sufijos.match(/~\d*|\^\d?|@\{\d+\}/g) ?? []) {
    if (s.startsWith('@{')) {
      if (nombre !== 'HEAD') return undefined;
      id = g.reflog[Number(s.slice(2, -1))]?.id;
    } else if (s[0] === '~') {
      for (let n = s === '~' ? 1 : Number(s.slice(1)); n > 0 && id; n--) id = g.objetos.get(id)!.padres[0];
    } else if (s !== '^0') id = id && g.objetos.get(id)!.padres[s === '^' ? 0 : Number(s[1]) - 1];
    if (!id) return undefined;
  }
  return id;
}

export function resolverOFallar(g: DatosGit, texto: string): string {
  return (
    resolver(g, texto) ??
    fallar(
      `fatal: ambiguous argument '${texto}': unknown revision or path not in the working tree.\n` +
        "Use '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'",
    )
  );
}

/** Un commit y todos sus antepasados. */
export function antepasados(objetos: Map<string, Commit>, id: string | undefined): Set<string> {
  const vistos = new Set<string>();
  const cola = id ? [id] : [];
  while (cola.length) {
    const x = cola.pop()!;
    if (vistos.has(x)) continue;
    vistos.add(x);
    cola.push(...(objetos.get(x)?.padres ?? []));
  }
  return vistos;
}

export const esAntepasado = (g: DatosGit, viejo: string, nuevo: string) =>
  antepasados(g.objetos, nuevo).has(viejo);

/** Commits alcanzables desde "hasta" y no desde "sin", del más nuevo al más viejo. */
export function commitsEntre(g: DatosGit, sin: string | undefined, hasta: string | undefined): string[] {
  const fuera = antepasados(g.objetos, sin);
  return ordenar(g.objetos, hasta ? [hasta] : [], false).filter((x) => !fuera.has(x));
}

/** El orden en que git log muestra los commits: por fecha, o (con --graph) cada rama junta. */
export function ordenar(objetos: Map<string, Commit>, puntas: string[], porRamas: boolean): string[] {
  const fecha = (id: string) => objetos.get(id)!.comiteo.fecha;
  const cola: string[] = [];
  const vistos = new Set<string>();
  const encolar = (id: string) => {
    if (vistos.has(id)) return;
    vistos.add(id);
    const i = cola.findIndex((x) => fecha(x) < fecha(id));
    cola.splice(i < 0 ? cola.length : i, 0, id);
  };
  puntas.forEach(encolar);
  const lista: string[] = [];
  while (cola.length) {
    const id = cola.shift()!;
    lista.push(id);
    objetos.get(id)!.padres.forEach(encolar);
  }
  if (!porRamas) return lista;
  const hijos = new Map(lista.map((id) => [id, 0]));
  for (const id of lista) for (const p of objetos.get(id)!.padres) hijos.set(p, hijos.get(p)! + 1);
  const pila = lista.filter((id) => !hijos.get(id)).reverse();
  const salida: string[] = [];
  while (pila.length) {
    const id = pila.pop()!;
    salida.push(id);
    for (const p of objetos.get(id)!.padres) {
      hijos.set(p, hijos.get(p)! - 1);
      if (!hijos.get(p)) pila.push(p);
    }
  }
  return salida;
}

/** El antepasado común más cercano: la base de un merge. */
export function baseComun(g: DatosGit, a: string, b: string): string | undefined {
  const deB = antepasados(g.objetos, b);
  const comunes = [...antepasados(g.objetos, a)].filter((x) => deB.has(x));
  return comunes.find((x) => !comunes.some((y) => y !== x && esAntepasado(g, x, y)));
}

export type Estado = 'A' | 'M' | 'D';

export function comparar(antes: Arbol, despues: Arbol): { ruta: string; estado: Estado }[] {
  return [...new Set([...Object.keys(antes), ...Object.keys(despues)])]
    .sort()
    .filter((r) => antes[r] !== despues[r])
    .map((ruta) => ({ ruta, estado: !(ruta in antes) ? 'A' : !(ruta in despues) ? 'D' : 'M' }));
}

/** ¿Lo ignora el .gitignore? Alcanza con nombres, carpetas/, *.ext y !excepciones. */
export function ignorado(archivos: Arbol, ruta: string): boolean {
  let si = false;
  for (const linea of (archivos['.gitignore'] ?? '').split('\n')) {
    let p = linea.trim();
    if (!p || p.startsWith('#')) continue;
    const niega = p.startsWith('!');
    if (niega) p = p.slice(1);
    const soloCarpeta = p.endsWith('/');
    if (soloCarpeta) p = p.slice(0, -1);
    const anclado = p.includes('/');
    const patron = p
      .replace(/^\//, '')
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '\0')
      .replace(/\*/g, '[^/]*')
      .replace(/\0/g, '.*')
      .replace(/\?/g, '[^/]');
    if (new RegExp(`${anclado ? '^' : '(^|/)'}${patron}${soloCarpeta ? '/' : '(/|$)'}`).test(ruta)) si = !niega;
  }
  return si;
}

export const sinSeguimiento = (c: Carpeta): string[] =>
  Object.keys(c.archivos)
    .filter((r) => !(r in c.git!.indice) && !(r in c.git!.conflictos) && !ignorado(c.archivos, r))
    .sort();

export const hayCambios = (c: Carpeta): boolean => {
  const g = c.git!;
  return (
    comparar(arbolDe(g, idActual(g)), g.indice).length > 0 ||
    Object.keys(g.indice).some((r) => c.archivos[r] !== g.indice[r])
  );
};

/** Pasa la carpeta de una versión a otra, conservando lo que no cambia entre las dos. */
export function cambiarA(c: Carpeta, destino: Arbol, accion: 'checkout' | 'merge'): void {
  const g = c.git!;
  const cambios = comparar(arbolDe(g, idActual(g)), destino);
  const pisados: string[] = [];
  const nuevos: string[] = [];
  for (const { ruta } of cambios) {
    const enIndice = g.indice[ruta];
    const enCarpeta = c.archivos[ruta];
    const limpio = enIndice === arbolDe(g, idActual(g))[ruta] && enCarpeta === enIndice;
    if (limpio || (enIndice === destino[ruta] && enCarpeta === destino[ruta])) continue;
    (enIndice === undefined ? nuevos : pisados).push(ruta);
  }
  const lista = (rs: string[]) => rs.map((r) => `\t${r}`).join('\n');
  const antes = accion === 'merge' ? 'merge' : 'switch branches';
  if (pisados.length) {
    fallar(
      `error: Your local changes to the following files would be overwritten by ${accion}:\n${lista(pisados)}\n` +
        `Please commit your changes or stash them before you ${antes}.\nAborting`,
    );
  }
  if (nuevos.length) {
    fallar(
      `error: The following untracked working tree files would be overwritten by ${accion}:\n${lista(nuevos)}\n` +
        `Please move or remove them before you ${antes}.\nAborting`,
    );
  }
  for (const { ruta, estado } of cambios) {
    if (estado === 'D') {
      delete g.indice[ruta];
      delete c.archivos[ruta];
    } else g.indice[ruta] = c.archivos[ruta] = destino[ruta];
  }
}

/** Deja la carpeta y el índice exactamente como esa versión (reset --hard). */
export function forzarA(c: Carpeta, destino: Arbol): void {
  const g = c.git!;
  for (const r of [...Object.keys(g.indice), ...Object.keys(g.conflictos)]) delete c.archivos[r];
  Object.assign(c.archivos, destino);
  g.indice = { ...destino };
  g.conflictos = {};
}

/** Mezcla de tres vías entre árboles. Devuelve lo que dice Git de cada archivo. */
export function mezclar(
  base: Arbol,
  nuestro: Arbol,
  suyo: Arbol,
  nombres: { nuestro: string; suyo: string },
): { arbol: Arbol; conflictos: DatosGit['conflictos']; trabajo: Arbol; avisos: string[] } {
  const arbol: Arbol = {};
  const trabajo: Arbol = {};
  const conflictos: DatosGit['conflictos'] = {};
  const avisos: string[] = [];
  const rutas = [...new Set([base, nuestro, suyo].flatMap((x) => Object.keys(x)))].sort();
  for (const r of rutas) {
    const [o, a, b] = [base[r], nuestro[r], suyo[r]];
    const queda = a === b || b === o ? a : a === o ? b : null;
    if (queda !== null) {
      if (queda !== undefined) arbol[r] = trabajo[r] = queda;
      continue;
    }
    if (a === undefined || b === undefined) {
      const [borro, cambio] = a === undefined ? [nombres.nuestro, nombres.suyo] : [nombres.suyo, nombres.nuestro];
      avisos.push(
        `CONFLICT (modify/delete): ${r} deleted in ${borro} and modified in ${cambio}.  Version ${cambio} of ${r} left in tree.`,
      );
      conflictos[r] = { base: o, nuestro: a, suyo: b };
      trabajo[r] = (a ?? b)!;
      continue;
    }
    const { texto, conflicto } = juntar(o ?? '', a, b, nombres);
    avisos.push(`Auto-merging ${r}`);
    trabajo[r] = texto;
    if (conflicto) {
      avisos.push(`CONFLICT (${o === undefined ? 'add/add' : 'content'}): Merge conflict in ${r}`);
      conflictos[r] = { base: o, nuestro: a, suyo: b };
    } else arbol[r] = texto;
  }
  return { arbol, conflictos, trabajo, avisos };
}

export function guardarCommit(g: DatosGit, datos: Omit<Commit, 'id'>): Commit {
  const c = crearCommit({ ...datos, arbol: { ...datos.arbol } });
  g.objetos.set(c.id, c);
  return c;
}

export const firmaDe = (g: DatosGit, fecha: number): Firma => ({
  nombre: g.config['user.name'],
  correo: g.config['user.email'],
  fecha,
});
