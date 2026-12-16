// Ejecutar y corregir SQL contra PostgreSQL (PGlite). Son funciones puras, sin Angular: las usa la
// página y también el validador de contenido, que corre cada ejemplo del curso en Node antes de publicar.

/** Lo mínimo que necesitamos de una base PGlite (así este archivo no depende de la librería). */
export interface ConexionSql {
  exec(
    sql: string,
    opciones?: {
      onNotice?: (aviso: { message?: string }) => void;
      parsers?: Record<number, (texto: string) => unknown>;
    },
  ): Promise<
    {
      rows: Record<string, unknown>[];
      fields: { name: string }[];
      command?: string;
      rowCount?: number;
    }[]
  >;
}

/**
 * Fechas, horas y JSON se muestran como texto, tal cual los escribe PostgreSQL (como en psql), en vez
 * de convertirlos a objetos de JavaScript: 2026-11-02 y no 2026-11-02T00:00:00.000Z.
 * Son los OID de los tipos: date, time, timestamp, timestamptz, timetz, interval, json y jsonb.
 */
const COMO_TEXTO = Object.fromEntries(
  [1082, 1083, 1114, 1184, 1266, 1186, 114, 3802].map((oid) => [oid, (t: string) => t]),
);

/** Lo que pasó con una sentencia: sus filas, el comando que corrió o el error. */
export interface ResultadoSentencia {
  sentencia: string;
  comando?: string;
  columnas?: string[];
  filas?: (string | null)[][];
  cantidad?: number;
  error?: string;
  avisos: string[];
}

/**
 * Parte un script en sentencias por los `;` que están "afuera" de todo: respeta textos ('…'),
 * identificadores ("…"), comentarios (-- y /* *\/) y los cuerpos de funciones entre $$ … $$.
 */
export function dividirSentencias(sql: string): string[] {
  const sentencias: string[] = [];
  let actual = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const resto = sql.slice(i);
    if (c === "'" || c === '"') {
      // Texto o identificador: hasta la comilla que cierra ('' adentro es una comilla escapada).
      let fin = i + 1;
      while (fin < sql.length && !(sql[fin] === c && sql[fin + 1] !== c))
        fin += sql[fin] === c ? 2 : 1;
      actual += sql.slice(i, fin + 1);
      i = fin + 1;
    } else if (resto.startsWith('--')) {
      const fin = sql.indexOf('\n', i);
      i = fin === -1 ? sql.length : fin;
    } else if (resto.startsWith('/*')) {
      const fin = sql.indexOf('*/', i + 2);
      i = fin === -1 ? sql.length : fin + 2;
    } else if (c === '$' && /^\$([A-Za-z_]\w*)?\$/.test(resto)) {
      // Cuerpo de función: $$ … $$ o $etiqueta$ … $etiqueta$.
      const marca = resto.match(/^\$([A-Za-z_]\w*)?\$/)![0];
      const fin = sql.indexOf(marca, i + marca.length);
      const hasta = fin === -1 ? sql.length : fin + marca.length;
      actual += sql.slice(i, hasta);
      i = hasta;
    } else if (c === ';') {
      if (actual.trim()) sentencias.push(actual.trim());
      actual = '';
      i++;
    } else {
      actual += c;
      i++;
    }
  }
  if (actual.trim()) sentencias.push(actual.trim());
  return sentencias;
}

/**
 * Corre un script sentencia por sentencia y **sigue después de un error**, como psql: así, dentro de
 * una transacción que falló, un ROLLBACK o un ROLLBACK TO SAVEPOINT posterior se ejecuta y se ve.
 */
export async function ejecutarScript(db: ConexionSql, sql: string): Promise<ResultadoSentencia[]> {
  const resultados: ResultadoSentencia[] = [];
  for (const sentencia of dividirSentencias(sql)) {
    const avisos: string[] = [];
    try {
      const [r] = (
        await db.exec(sentencia, {
          onNotice: (a) => a.message && avisos.push(a.message),
          parsers: COMO_TEXTO,
        })
      ).slice(-1);
      const comando = r?.command ?? sentencia.split(/\s+/)[0].toUpperCase();
      const conFilas = !!r && r.fields.length > 0;
      resultados.push({
        sentencia,
        comando,
        avisos,
        ...(conFilas && {
          columnas: r.fields.map((f) => f.name),
          filas: r.rows.map((fila) => r.fields.map((f) => aTexto(fila[f.name]))),
        }),
        ...(r?.rowCount !== undefined && { cantidad: r.rowCount }),
      });
    } catch (e) {
      resultados.push({ sentencia, error: (e as Error).message, avisos });
    }
  }
  return resultados;
}

/** Deja la base vacía y carga el esquema y los datos de base del curso. */
export async function reiniciar(db: ConexionSql, base: string): Promise<void> {
  // Si quedó una transacción abierta (o abortada) de la corrida anterior, se cierra.
  await db.exec('ROLLBACK').catch(() => undefined);
  // DISCARD ALL borra lo que vive en la sesión: tablas temporales, SET (search_path, nivel de aislamiento…).
  await db.exec('DISCARD ALL');
  // Se borran todos los esquemas creados por los ejemplos (ej.: "auditoria"), no solo public.
  const [esquemas] = await db.exec(
    "select nspname from pg_namespace where nspname not like 'pg\\_%' and nspname <> 'information_schema'",
  );
  const borrar = esquemas.rows.map(
    (f) => `DROP SCHEMA IF EXISTS "${String(f['nspname']).replace(/"/g, '""')}" CASCADE;`,
  );
  await db.exec(borrar.join('\n') + ' CREATE SCHEMA public;');
  if (base.trim()) await db.exec(base);
}

/** Una comprobación de un ejercicio: una consulta cuyo resultado tiene que coincidir con el de la solución. */
export interface ComprobacionSql {
  consulta: string;
  mensaje: string;
}

/**
 * Corrige un ejercicio comparando resultados, no el texto: corre la solución y lo que escribió la
 * persona (cada uno sobre una base recién preparada) y compara lo que devuelve cada consulta de control.
 * Así se acepta cualquier SQL que llegue al mismo estado.
 */
export async function corregirSql(
  db: ConexionSql,
  opciones: {
    base: string;
    preparacion?: string;
    solucion: string;
    escrito: string;
    comprobaciones: ComprobacionSql[];
    /** Para ejercicios de consultas: también se compara lo que devuelve el último SELECT del script. */
    compararSalida?: boolean;
  },
): Promise<{ ok: boolean; mensaje: string }[]> {
  const correr = async (script: string) => {
    await reiniciar(db, opciones.base);
    if (opciones.preparacion) await db.exec(opciones.preparacion);
    const resultados = await ejecutarScript(db, script);
    const salida: string[] = [];
    if (opciones.compararSalida) {
      const ultima = resultados.filter((r) => r.filas).at(-1);
      // Se comparan los valores, no los nombres de las columnas (un alias distinto está bien). Si la
      // solución no pide un orden, tampoco se le exige a la persona: las filas se comparan ordenadas.
      const filas = ultima?.filas?.map((f) => JSON.stringify(f)) ?? null;
      const pideOrden = /\border\s+by\b/i.test(opciones.solucion);
      salida.push(filas ? JSON.stringify(pideOrden ? filas : [...filas].sort()) : 'sin resultado');
    }
    // Si el script dejó una transacción abierta o abortada, las consultas de control verían otra cosa.
    await db.exec('ROLLBACK').catch(() => undefined);
    for (const c of opciones.comprobaciones) {
      const [r] = await ejecutarScript(db, c.consulta);
      salida.push(r.error ? 'ERROR: ' + r.error : JSON.stringify(r.filas ?? r.cantidad ?? null));
    }
    return salida;
  };
  const esperado = await correr(opciones.solucion);
  const obtenido = await correr(opciones.escrito);
  const mensajes = opciones.comprobaciones.map((c) => c.mensaje);
  if (opciones.compararSalida)
    mensajes.unshift('La consulta no devuelve las mismas filas que la esperada.');
  return mensajes.map((mensaje, i) => ({ ok: esperado[i] === obtenido[i], mensaje }));
}

function aTexto(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'object') return JSON.stringify(valor);
  return String(valor);
}
