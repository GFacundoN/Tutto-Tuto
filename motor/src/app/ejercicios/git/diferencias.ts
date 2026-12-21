// Comparar y juntar textos línea por línea: lo que usan git diff y git merge.

/** Un cambio: las líneas a[a0..a1) se reemplazan por b[b0..b1). */
export interface Cambio {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

/** Líneas con su salto incluido, así se distingue un archivo que no termina en salto de línea. */
export const lineas = (texto: string): string[] => texto.match(/[^\n]*\n|[^\n]+$/g) ?? [];

/** Cambios mínimos entre dos listas de líneas (subsecuencia común más larga). */
export function cambios(a: string[], b: string[]): Cambio[] {
  const comun: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      comun[i][j] = a[i] === b[j] ? comun[i + 1][j + 1] + 1 : Math.max(comun[i + 1][j], comun[i][j + 1]);
    }
  }
  const salida: Cambio[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    const c: Cambio = { a0: i, a1: i, b0: j, b1: j };
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) break;
      if (i < a.length && (j >= b.length || comun[i + 1][j] >= comun[i][j + 1])) i++;
      else j++;
    }
    c.a1 = i;
    c.b1 = j;
    salida.push(c);
  }
  return salida;
}

/** El cuerpo de un diff unificado ("@@ -1,2 +1,3 @@" y las líneas), con 3 líneas de contexto. */
export function diffUnificado(antes: string, despues: string): string[] {
  const a = lineas(antes);
  const b = lineas(despues);
  const lista = cambios(a, b);
  const salida: string[] = [];
  const poner = (signo: string, l: string) => {
    salida.push(signo + l.replace(/\n$/, ''));
    if (!l.endsWith('\n')) salida.push('\\ No newline at end of file');
  };
  for (let i = 0; i < lista.length; ) {
    let fin = i;
    while (fin + 1 < lista.length && lista[fin + 1].a0 - lista[fin].a1 <= 6) fin++;
    const a0 = Math.max(0, lista[i].a0 - 3);
    const a1 = Math.min(a.length, lista[fin].a1 + 3);
    const b0 = lista[i].b0 - (lista[i].a0 - a0);
    const b1 = lista[fin].b1 + (a1 - lista[fin].a1);
    const tramo = (desde: number, cuantas: number) =>
      `${cuantas ? desde + 1 : desde}${cuantas === 1 ? '' : ',' + cuantas}`;
    // Como Git, el encabezado recuerda la última línea que parece un título antes del tramo.
    const titulo = a.slice(0, a0).filter((l) => /^[A-Za-z_$]/.test(l)).at(-1);
    const final = titulo ? ' ' + titulo.trimEnd().slice(0, 80) : '';
    salida.push(`@@ -${tramo(a0, a1 - a0)} +${tramo(b0, b1 - b0)} @@${final}`);
    let p = a0;
    for (const c of lista.slice(i, fin + 1)) {
      while (p < c.a0) poner(' ', a[p++]);
      while (p < c.a1) poner('-', a[p++]);
      for (let q = c.b0; q < c.b1; q++) poner('+', b[q]);
    }
    while (p < a1) poner(' ', a[p++]);
    i = fin + 1;
  }
  return salida;
}

export function contarCambios(antes: string, despues: string): { mas: number; menos: number } {
  return cambios(lineas(antes), lineas(despues)).reduce(
    (t, c) => ({ mas: t.mas + c.b1 - c.b0, menos: t.menos + c.a1 - c.a0 }),
    { mas: 0, menos: 0 },
  );
}

/** Junta dos versiones que salieron de la misma base. Donde las dos tocaron lo mismo, deja las marcas. */
export function juntar(
  base: string,
  nuestro: string,
  suyo: string,
  nombres: { nuestro: string; suyo: string },
): { texto: string; conflicto: boolean } {
  const o = lineas(base);
  const a = lineas(nuestro);
  const b = lineas(suyo);
  const ca = cambios(o, a);
  const cb = cambios(o, b);
  // Tramos ya resueltos (solo a) o en conflicto (las dos versiones).
  type Tramo = { a: string[]; b?: string[] };
  const tramos: Tramo[] = [];
  const poner = (ls: string[]) => {
    const ultimo = tramos.at(-1);
    if (ultimo && !ultimo.b) ultimo.a.push(...ls);
    else if (ls.length) tramos.push({ a: [...ls] });
  };
  let pos = 0; // en la base
  let ia = 0;
  let ib = 0;
  let da = 0; // cuánto se corrió cada lado respecto de la base
  let db = 0;
  while (ia < ca.length || ib < cb.length) {
    const inicio = Math.min(ca[ia]?.a0 ?? Infinity, cb[ib]?.a0 ?? Infinity);
    let fin = inicio;
    const desdeA = ia;
    const desdeB = ib;
    // Los cambios que se tocan forman un solo grupo.
    for (let sigue = true; sigue; ) {
      sigue = false;
      if (ia < ca.length && ca[ia].a0 <= fin) {
        fin = Math.max(fin, ca[ia++].a1);
        sigue = true;
      }
      if (ib < cb.length && cb[ib].a0 <= fin) {
        fin = Math.max(fin, cb[ib++].a1);
        sigue = true;
      }
    }
    poner(o.slice(pos, inicio));
    const corrido = (lista: Cambio[], desde: number, hasta: number) =>
      lista.slice(desde, hasta).reduce((t, c) => t + (c.b1 - c.b0) - (c.a1 - c.a0), 0);
    const finDa = da + corrido(ca, desdeA, ia);
    const finDb = db + corrido(cb, desdeB, ib);
    const ladoA = a.slice(inicio + da, fin + finDa);
    const ladoB = b.slice(inicio + db, fin + finDb);
    da = finDa;
    db = finDb;
    pos = fin;
    if (ib === desdeB) poner(ladoA);
    else if (ia === desdeA) poner(ladoB);
    else {
      // Lo que las dos escribieron igual, al principio o al final, no es conflicto.
      const antes: string[] = [];
      const despues: string[] = [];
      while (ladoA.length && ladoB.length && ladoA[0] === ladoB[0]) {
        antes.push(ladoA.shift()!);
        ladoB.shift();
      }
      while (ladoA.length && ladoB.length && ladoA.at(-1) === ladoB.at(-1)) {
        despues.unshift(ladoA.pop()!);
        ladoB.pop();
      }
      poner(antes);
      if (ladoA.length || ladoB.length) tramos.push({ a: ladoA, b: ladoB });
      poner(despues);
    }
  }
  poner(o.slice(pos));

  // Como Git: dos conflictos separados por 3 líneas o menos se muestran como uno solo.
  for (let i = 0; i + 2 < tramos.length; ) {
    const [x, medio, y] = tramos.slice(i, i + 3);
    if (x.b && y.b && !medio.b && medio.a.length <= 3) {
      tramos.splice(i, 3, { a: [...x.a, ...medio.a, ...y.a], b: [...x.b, ...medio.a, ...y.b] });
    } else i++;
  }
  const cerrar = (ls: string[]) => ls.map((l) => (l.endsWith('\n') ? l : l + '\n'));
  const salida = tramos.flatMap((t) =>
    t.b
      ? [`<<<<<<< ${nombres.nuestro}\n`, ...cerrar(t.a), '=======\n', ...cerrar(t.b), `>>>>>>> ${nombres.suyo}\n`]
      : t.a,
  );
  return { texto: salida.join(''), conflicto: tramos.some((t) => t.b) };
}
