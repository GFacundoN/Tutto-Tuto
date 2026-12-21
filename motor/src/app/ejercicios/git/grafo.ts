// De un repositorio a un dibujo: en qué fila y en qué columna va cada commit, y qué líneas los unen.
import { Commit } from './objetos';
import { antepasados, asunto, corto, DatosGit, idActual, ordenar, ramaActual, Remoto } from './repositorio';

export interface Etiqueta {
  texto: string;
  tipo: 'head' | 'rama' | 'remota' | 'tag';
  /** La rama en la que está HEAD. */
  actual?: boolean;
}

export interface Nodo {
  id: string;
  corto: string;
  mensaje: string;
  autor: string;
  fila: number;
  carril: number;
  etiquetas: Etiqueta[];
  esMerge: boolean;
  /** Ninguna rama ni tag llega hasta acá: solo lo recuerda el reflog. */
  suelto: boolean;
}

export interface Linea {
  id: string;
  /** Carril que le da el color. */
  carril: number;
  camino: string;
  suelto: boolean;
}

export interface Grafo {
  nodos: Nodo[];
  lineas: Linea[];
  carriles: number;
}

export const ALTO_FILA = 34;
export const ANCHO_CARRIL = 18;
const x = (carril: number) => 14 + carril * ANCHO_CARRIL;
const y = (fila: number) => ALTO_FILA / 2 + fila * ALTO_FILA;

interface Fuente {
  objetos: Map<string, Commit>;
  /** De la más importante a la menos: la primera se lleva el carril 0. */
  puntas: string[];
  sueltas: string[];
  etiquetas: Map<string, Etiqueta[]>;
}

export function grafoDe(g: DatosGit, conSueltos = true): Grafo {
  const etiquetas = new Map<string, Etiqueta[]>();
  const poner = (id: string, e: Etiqueta) => etiquetas.set(id, [...(etiquetas.get(id) ?? []), e]);
  const rama = ramaActual(g);
  const actual = idActual(g);
  if (actual && !rama) poner(actual, { texto: 'HEAD', tipo: 'head', actual: true });
  if (rama && actual) poner(actual, { texto: rama, tipo: 'rama', actual: true });
  for (const [r, id] of Object.entries(g.ramas)) if (r !== rama) poner(id, { texto: r, tipo: 'rama' });
  for (const [r, id] of Object.entries(g.remotas)) poner(id, { texto: r, tipo: 'remota' });
  for (const [t, { commit }] of Object.entries(g.tags)) poner(commit, { texto: t, tipo: 'tag' });
  const principal = g.ramas['main'] ?? g.ramas['master'] ?? g.remotas['origin/main'];
  const puntas = [
    principal,
    actual,
    ...Object.values(g.ramas),
    ...Object.values(g.remotas),
    ...Object.values(g.tags).map((t) => t.commit),
  ];
  return dibujar({
    objetos: g.objetos,
    puntas: puntas.filter((p) => p !== undefined),
    sueltas: conSueltos ? g.reflog.map((r) => r.id) : [],
    etiquetas,
  });
}

export function grafoRemoto(r: Remoto): Grafo {
  const etiquetas = new Map<string, Etiqueta[]>();
  const poner = (id: string, e: Etiqueta) => etiquetas.set(id, [...(etiquetas.get(id) ?? []), e]);
  for (const [b, id] of Object.entries(r.ramas)) poner(id, { texto: b, tipo: 'rama' });
  for (const [t, { commit }] of Object.entries(r.tags)) poner(commit, { texto: t, tipo: 'tag' });
  const puntas = [r.ramas['main'], ...Object.values(r.ramas), ...Object.values(r.tags).map((t) => t.commit)];
  return dibujar({ objetos: r.objetos, puntas: puntas.filter((p) => p !== undefined), sueltas: [], etiquetas });
}

function dibujar({ objetos, puntas, sueltas, etiquetas }: Fuente): Grafo {
  const conRama = new Set(puntas.flatMap((p) => [...antepasados(objetos, p)]));
  const todas = [...new Set([...puntas, ...sueltas.filter((s) => objetos.has(s))])];
  const orden = ordenar(objetos, todas, false);
  const fila = new Map(orden.map((id, i) => [id, i]));
  const carril = new Map<string, number>();
  const ocupado: [number, number][][] = [];

  // Cada punta baja por su primer padre hasta encontrarse con una línea ya ubicada, y toma el primer
  // carril libre en ese tramo. Los segundos padres de los merges son, a su vez, puntas.
  const cola = [...todas];
  while (cola.length) {
    const punta = cola.shift()!;
    if (carril.has(punta)) continue;
    const tramo: string[] = [];
    let id: string | undefined = punta;
    while (id && !carril.has(id)) {
      tramo.push(id);
      const padres: string[] = objetos.get(id)!.padres;
      cola.unshift(...padres.slice(1));
      id = padres[0];
    }
    const desde = fila.get(punta)!;
    const hasta = id ? fila.get(id)! : fila.get(tramo.at(-1)!)!;
    let c = 0;
    while (ocupado[c]?.some(([a, b]) => desde <= b && a <= hasta)) c++;
    (ocupado[c] ??= []).push([desde, hasta]);
    tramo.forEach((t) => carril.set(t, c));
  }

  const nodos = orden.map((id): Nodo => {
    const c = objetos.get(id)!;
    return {
      id,
      corto: corto(id),
      mensaje: asunto(c.mensaje),
      autor: c.autor.nombre,
      fila: fila.get(id)!,
      carril: carril.get(id)!,
      etiquetas: etiquetas.get(id) ?? [],
      esMerge: c.padres.length > 1,
      suelto: !conRama.has(id),
    };
  });
  const lineas = nodos.flatMap((n) =>
    objetos.get(n.id)!.padres.map((p, i): Linea => {
      const [cp, fp] = [carril.get(p)!, fila.get(p)!];
      return {
        id: `${n.id}-${p}`,
        carril: i === 0 ? n.carril : cp,
        camino: curva(n.carril, n.fila, cp, fp, i > 0),
        suelto: n.suelto,
      };
    }),
  );
  return { nodos, lineas, carriles: Math.max(1, ocupado.length) };
}

/** Un primer padre baja por el carril del hijo y dobla al llegar; un merge dobla al salir. */
function curva(c1: number, f1: number, c2: number, f2: number, esMerge: boolean): string {
  if (c1 === c2) return `M${x(c1)} ${y(f1)}V${y(f2)}`;
  const medio = ALTO_FILA / 2;
  if (esMerge) {
    const fin = y(f1) + ALTO_FILA;
    return `M${x(c1)} ${y(f1)}C${x(c1)} ${fin - medio} ${x(c2)} ${fin - medio} ${x(c2)} ${fin}V${y(f2)}`;
  }
  const inicio = y(f2) - ALTO_FILA;
  return `M${x(c1)} ${y(f1)}V${inicio}C${x(c1)} ${inicio + medio} ${x(c2)} ${inicio + medio} ${x(c2)} ${y(f2)}`;
}
