// Corrige un ejercicio de Git comparando cómo quedó el repositorio con cómo queda con la solución.
// No mira los comandos ni los mensajes de los commits: vale cualquier camino que llegue a lo mismo.
import { Arbol, Commit } from './objetos';
import { antepasados, arbolDe, comparar, DatosGit, idActual, ramaActual, Remoto, sinSeguimiento } from './repositorio';
import { carpetaDe, ejecutar, ejecutarTodo, lineasDe, Mundo, mundoNuevo } from './terminal';

export interface DatosCorreccion {
  preparacion?: string;
  solucion: string;
}

export function preparar(preparacion = ''): Mundo {
  const m = mundoNuevo();
  ejecutarTodo(m, preparacion);
  return m;
}

/** Los comandos de la solución que fallan (sirve para validar el contenido). */
export function fallasDe(guion: string, preparacion = ''): { linea: string; salida: string }[] {
  const m = preparar(preparacion);
  return lineasDe(guion).flatMap((linea) => {
    const r = ejecutar(m, linea);
    return r.error ? [{ linea, salida: r.salida }] : [];
  });
}

/** Devuelve lo que falta, en palabras. Lista vacía: está resuelto. */
export function corregirGit(m: Mundo, { preparacion, solucion }: DatosCorreccion): string[] {
  const meta = preparar(preparacion);
  ejecutarTodo(meta, solucion);
  const [suya, esperada] = [carpetaDe(m), carpetaDe(meta)];
  if (!esperada.git) return distintos(suya.archivos, esperada.archivos).map((r) => `El archivo ${r} no quedó como se pedía.`);
  const g = suya.git;
  if (!g) return [m.equipos['ana'].donde === meta.equipos['ana'].donde ? 'Esta carpeta todavía no es un repositorio de Git.' : 'Estás en otra carpeta: entrá al repositorio con cd.'];
  const e = esperada.git;

  if (g.enCurso && !e.enCurso) {
    const quedan = Object.keys(g.conflictos);
    return [
      quedan.length
        ? `Hay un ${g.enCurso.tipo} a medias, con conflictos sin resolver en ${quedan.join(', ')}.`
        : `Resolviste los conflictos, pero falta terminar el ${g.enCurso.tipo}.`,
    ];
  }
  const fallas: string[] = [];
  const marcas = Object.values(suya.archivos).some((t) => /^(<{7} |>{7} )/m.test(t));
  if (marcas) fallas.push('Quedaron marcas de conflicto (<<<<<<< o >>>>>>>) en un archivo.');
  fallas.push(...compararRamas(g, e, 'La rama', ''));
  if (ramaActual(g) !== ramaActual(e)) {
    fallas.push(ramaActual(e) ? `Tenés que terminar en la rama ${ramaActual(e)}.` : 'Tenés que terminar en un commit, sin rama (detached HEAD).');
  }
  fallas.push(...compararTags(g, e, ''));
  if (g.guardados.length !== e.guardados.length) {
    fallas.push(
      g.guardados.length > e.guardados.length ? 'Quedaron cambios guardados en el stash.' : 'Falta guardar cambios en el stash.',
    );
  }
  for (const [url, r] of Object.entries(meta.remotos)) {
    fallas.push(...compararRamas(m.remotos[url], r, 'En GitHub, la rama', ' en GitHub'));
    fallas.push(...compararTags(m.remotos[url], r, ' en GitHub'));
  }
  if (Object.keys(e.remotos).some((n) => g.remotos[n] !== e.remotos[n])) fallas.push('Falta conectar el repositorio con GitHub (git remote add origin …).');
  if (fallas.length) return fallas;

  // Con el historial bien, se mira lo que no está en ningún commit.
  const indice = (d: DatosGit) => comparar(arbolDe(d, idActual(d)), d.indice).map((c) => c.ruta);
  const [listosG, listosE] = [indice(g), indice(e)];
  for (const r of listosG) if (!listosE.includes(r)) fallas.push(`${r} quedó en el índice, sin commitear.`);
  for (const r of listosE) if (!listosG.includes(r)) fallas.push(`Falta agregar ${r} al índice.`);
  const sueltos = distintos(suya.archivos, esperada.archivos);
  for (const r of sueltos) fallas.push(`En tu carpeta, ${r} no quedó como se pedía.`);
  if (!sueltos.length) {
    const nuevosE = sinSeguimiento(esperada);
    for (const r of sinSeguimiento(suya)) if (!nuevosE.includes(r) && !listosE.includes(r)) fallas.push(`${r} todavía no está en ningún commit.`);
  }
  return fallas;
}

type ConRamas = { objetos: Map<string, Commit>; ramas: Record<string, string> };

function compararRamas(suyo: ConRamas, meta: ConRamas, sujeto: string, donde: string): string[] {
  const fallas: string[] = [];
  for (const rama of Object.keys(suyo.ramas)) if (!meta.ramas[rama]) fallas.push(`Sobra la rama ${rama}${donde}.`);
  for (const [rama, id] of Object.entries(meta.ramas)) {
    const mio = suyo.ramas[rama];
    if (!mio) {
      fallas.push(`Falta la rama ${rama}${donde}.`);
      continue;
    }
    if (forma(suyo.objetos, mio) === forma(meta.objetos, id)) continue;
    const [a, b] = [antepasados(suyo.objetos, mio).size, antepasados(meta.objetos, id).size];
    const merges = (o: ConRamas, x: string) => [...antepasados(o.objetos, x)].filter((y) => o.objetos.get(y)!.padres.length > 1).length;
    const [ma, mb] = [merges(suyo, mio), merges(meta, id)];
    const archivos = distintos(suyo.objetos.get(mio)!.arbol, meta.objetos.get(id)!.arbol);
    if (ma > mb) fallas.push(`${sujeto} ${rama} tiene un commit de merge que no tendría que estar.`);
    else if (ma < mb) fallas.push(`A ${sujeto.replace('La', 'la').replace('En GitHub, la', 'la')} ${rama}${donde} le falta un commit de merge.`);
    else if (a !== b) fallas.push(`${sujeto} ${rama} tiene ${a} ${a === 1 ? 'commit' : 'commits'} y tendría que tener ${b}.`);
    else if (archivos.length) fallas.push(`${sujeto} ${rama} no termina con lo que se pedía en ${archivos.join(', ')}.`);
    else fallas.push(`${sujeto} ${rama} termina bien, pero sus commits no guardan los cambios como pide la consigna.`);
  }
  return fallas;
}

function compararTags(suyo: Pick<Remoto, 'tags' | 'objetos'>, meta: Pick<Remoto, 'tags' | 'objetos'>, donde: string): string[] {
  const fallas: string[] = [];
  for (const [t, { commit, anotado }] of Object.entries(meta.tags)) {
    const mio = suyo.tags[t];
    if (!mio) fallas.push(`Falta el tag ${t}${donde}.`);
    else if (forma(suyo.objetos, mio.commit) !== forma(meta.objetos, commit)) fallas.push(`El tag ${t}${donde} está en otro commit.`);
    else if (anotado && !mio.anotado) fallas.push(`El tag ${t} tiene que ser anotado (-a, con mensaje).`);
  }
  return fallas;
}

const parejo = (texto: string | undefined) => texto?.replace(/[ \t]+$/gm, '').trimEnd();

const distintos = (a: Arbol, b: Arbol): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((r) => parejo(a[r]) !== parejo(b[r])).sort();

/** Una historia sin lo que cambia de una persona a otra (hashes, fechas, mensajes): contenido y padres. */
function forma(objetos: Map<string, Commit>, id: string, vistos = new Map<string, string>()): string {
  const ya = vistos.get(id);
  if (ya) return ya;
  const c = objetos.get(id)!;
  const archivos = Object.keys(c.arbol).sort().map((r) => [r, parejo(c.arbol[r])]);
  const texto = JSON.stringify([archivos, c.padres.map((p) => forma(objetos, p, vistos))]);
  // Se numera cada forma distinta para que el texto no crezca con cada commit.
  let numero = FORMAS.get(texto);
  if (numero === undefined) FORMAS.set(texto, (numero = String(FORMAS.size)));
  vistos.set(id, numero);
  return numero;
}
const FORMAS = new Map<string, string>();
