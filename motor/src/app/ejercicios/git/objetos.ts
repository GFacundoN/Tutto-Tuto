// Los objetos de Git (árboles, commits y tags) y su identificador, calculado igual que lo hace Git:
// el SHA-1 del contenido. Por eso los hashes del laboratorio son los mismos que daría el Git real.

/** Archivos de una versión: ruta -> contenido. */
export type Arbol = Record<string, string>;

export interface Firma {
  nombre: string;
  correo: string;
  /** Segundos desde 1970. */
  fecha: number;
}

export interface Commit {
  id: string;
  padres: string[];
  arbol: Arbol;
  autor: Firma;
  /** Quien lo creó en este repositorio (cambia con rebase o amend; el autor no). */
  comiteo: Firma;
  mensaje: string;
}

const utf8 = new TextEncoder();

export function sha1(datos: Uint8Array): string {
  const largo = datos.length;
  const total = ((largo + 8) >> 6) * 64 + 64;
  const bloque = new Uint8Array(total);
  bloque.set(datos);
  bloque[largo] = 0x80;
  const vista = new DataView(bloque.buffer);
  vista.setUint32(total - 8, Math.floor(largo / 0x20000000));
  vista.setUint32(total - 4, (largo << 3) >>> 0);
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Uint32Array(80);
  const girar = (x: number, n: number) => (x << n) | (x >>> (32 - n));
  for (let i = 0; i < total; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = vista.getUint32(i + t * 4);
    for (let t = 16; t < 80; t++) w[t] = girar(w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16], 1);
    let [a, b, c, d, e] = h;
    for (let t = 0; t < 80; t++) {
      const [f, k] =
        t < 20
          ? [(b & c) | (~b & d), 0x5a827999]
          : t < 40
            ? [b ^ c ^ d, 0x6ed9eba1]
            : t < 60
              ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
              : [b ^ c ^ d, 0xca62c1d6];
      const temp = (girar(a, 5) + f + e + k + w[t]) | 0;
      [e, d, c, b, a] = [d, c, girar(b, 30), a, temp];
    }
    [a, b, c, d, e].forEach((x, j) => (h[j] = (h[j] + x) | 0));
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

function idDe(tipo: string, cuerpo: Uint8Array): string {
  const cabecera = utf8.encode(`${tipo} ${cuerpo.length}\0`);
  const todo = new Uint8Array(cabecera.length + cuerpo.length);
  todo.set(cabecera);
  todo.set(cuerpo, cabecera.length);
  return sha1(todo);
}

export const idArchivo = (contenido: string) => idDe('blob', utf8.encode(contenido));

export function idArbol(arbol: Arbol): string {
  const carpetas = new Map<string, Arbol>();
  const entradas: { modo: string; nombre: string; id: string }[] = [];
  for (const [ruta, contenido] of Object.entries(arbol)) {
    const barra = ruta.indexOf('/');
    if (barra < 0) entradas.push({ modo: '100644', nombre: ruta, id: idArchivo(contenido) });
    else {
      const carpeta = ruta.slice(0, barra);
      if (!carpetas.has(carpeta)) carpetas.set(carpeta, {});
      carpetas.get(carpeta)![ruta.slice(barra + 1)] = contenido;
    }
  }
  for (const [nombre, hijo] of carpetas) entradas.push({ modo: '40000', nombre, id: idArbol(hijo) });
  // Git ordena las carpetas como si terminaran en "/".
  const clave = (e: { modo: string; nombre: string }) => (e.modo === '40000' ? e.nombre + '/' : e.nombre);
  entradas.sort((a, b) => (clave(a) < clave(b) ? -1 : 1));
  const partes = entradas.flatMap((e) => [
    utf8.encode(`${e.modo} ${e.nombre}\0`),
    Uint8Array.from(e.id.match(/../g)!, (x) => parseInt(x, 16)),
  ]);
  const cuerpo = new Uint8Array(partes.reduce((t, p) => t + p.length, 0));
  let i = 0;
  for (const p of partes) {
    cuerpo.set(p, i);
    i += p.length;
  }
  return idDe('tree', cuerpo);
}

const firma = (f: Firma) => `${f.nombre} <${f.correo}> ${f.fecha} -0300`;

/** "salto": con qué termina el mensaje (los commits de git stash no llevan salto de línea). */
export function crearCommit(datos: Omit<Commit, 'id'>, salto = '\n'): Commit {
  const texto = [
    `tree ${idArbol(datos.arbol)}`,
    ...datos.padres.map((p) => `parent ${p}`),
    `author ${firma(datos.autor)}`,
    `committer ${firma(datos.comiteo)}`,
    '',
    datos.mensaje + salto,
  ].join('\n');
  return { ...datos, id: idDe('commit', utf8.encode(texto)) };
}

export function idTag(nombre: string, commit: string, quien: Firma, mensaje: string): string {
  return idDe(
    'tag',
    utf8.encode(`object ${commit}\ntype commit\ntag ${nombre}\ntagger ${firma(quien)}\n\n${mensaje}\n`),
  );
}
