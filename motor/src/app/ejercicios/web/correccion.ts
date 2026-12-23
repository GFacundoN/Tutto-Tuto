import { ComprobacionWeb, EjercicioWeb } from '../../core/contenido/modelos';
import { Archivos, armarDocumento, principal } from './documento';
import { correrOculto, nuevoId } from './marco';
import { Compilacion } from './tipos';

export type Compilar = (lotes: Archivos[]) => Promise<Compilacion[]>;

const ANCHO = 900;

/**
 * Corrige un ejercicio corriendo la página de verdad: cada comprobación es una expresión que se evalúa
 * dentro de ella (qué color quedó, qué devuelve la función, qué pasa al hacer clic). Las de TypeScript
 * agregan un renglón al código y miran si compila. Devuelve los mensajes de lo que falta.
 */
export async function corregirWeb(ej: EjercicioWeb, escrito: Archivos, base: string, compilar: Compilar): Promise<string[]> {
  const enPagina = ej.comprobaciones.filter((c) => c.prueba);
  const deTipos = ej.comprobaciones.filter((c) => c.tipos);
  const mal = new Set<ComprobacionWeb>();
  const generales: string[] = [];
  let listos = escrito;

  if (Object.keys(escrito).some((n) => n.endsWith('.ts'))) {
    const entrada = principal(escrito)!;
    const con = (c: ComprobacionWeb) => ({ ...escrito, [entrada]: `${escrito[entrada]}\n;{ ${c.tipos} }` });
    const [propio, ...pruebas] = await compilar([escrito, ...deTipos.map(con)]);
    if (propio.errores.length) return propio.errores.slice(0, 3).map((e) => `${e.archivo}, línea ${e.linea}: ${e.mensaje}`);
    pruebas.forEach((p, i) => {
      if (!!p.errores.length !== !!deTipos[i].falla) mal.add(deTipos[i]);
    });
    listos = propio.archivos;
  }
  // Una página por cada ancho de pantalla que haga falta probar.
  for (const ancho of new Set(enPagina.map((c) => c.ancho ?? ANCHO))) {
    const grupo = enPagina.filter((c) => (c.ancho ?? ANCHO) === ancho);
    const id = nuevoId();
    const html = armarDocumento(listos, { id, base, pruebas: grupo.map((c) => c.prueba!), originales: escrito, compilado: listos !== escrito });
    const { resultados, fallas } = await correrOculto(id, html, ancho);
    const fallan = grupo.filter((_, i) => !resultados[i]?.ok);
    fallan.forEach((c) => mal.add(c));
    if (fallan.length && fallas.length) generales.push(`El programa se corta con un error: ${fallas[0]}`);
  }
  return [...new Set(generales), ...ej.comprobaciones.filter((c) => mal.has(c)).map((c) => c.mensaje)];
}
