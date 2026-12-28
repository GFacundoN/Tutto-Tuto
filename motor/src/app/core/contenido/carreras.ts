// Filtros y orden del buscador de carreras, como funciones puras y testeables.
import type { Carrera, Entrevistas, Lugar, Sede, Tema, TipoTitulo, Universidad } from './modelos';

/** Todos los temas de tecnología: con esto se compara cuando no elegiste un roadmap. */
export const TEMAS_TECNOLOGIA: Tema[] = ['web', 'programacion', 'datos', 'ia', 'infra', 'seguridad', 'software', 'diseno', 'movil', 'juegos'];

/** "Siglo 21" → "siglo-21": la parte de la dirección de cada universidad (scripts/armar-paginas.mjs usa la misma regla). */
export function rutaDeUniversidad(sigla: string): string {
  return sigla.toLowerCase().replace(/ /g, '-');
}

/** "uade-licenciatura-en-marketing" → "licenciatura-en-marketing": la dirección ya dice la universidad. */
export function rutaDeCarrera(carrera: Pick<Carrera, 'id'>): string {
  return carrera.id.slice(carrera.id.indexOf('-') + 1);
}

export interface AnioDelPlan {
  anio: number;
  cuatrimestres: { numero: number; materias: string[] }[];
}

/** Reparte las materias en años y cuatrimestres. Vacío si la universidad no lo publica así. */
export function planPorAnio({ plan, materias }: Pick<Carrera, 'plan' | 'materias'>): AnioDelPlan[] {
  const anios: AnioDelPlan[] = [];
  let desde = 0;
  for (const [anio, numero, cuantas] of plan.etapas ?? []) {
    let actual = anios.find((a) => a.anio === anio);
    if (!actual) anios.push((actual = { anio, cuatrimestres: [] }));
    actual.cuatrimestres.push({ numero, materias: materias.slice(desde, desde + cuantas).map(([nombre]) => nombre) });
    desde += cuantas;
  }
  return anios;
}

/** Sin acentos ni mayúsculas, para que "diseno" encuentre "Diseño". */
export function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export type Nivel = 'pregrado' | 'grado' | 'posgrado';

export const NIVELES: { id: Nivel; nombre: string; tipos: { id: TipoTitulo; nombre: string; plural: string }[] }[] = [
  {
    id: 'pregrado',
    nombre: 'Pregrado',
    tipos: [
      { id: 'tecnicatura', nombre: 'Tecnicatura', plural: 'Tecnicaturas' },
      { id: 'analista', nombre: 'Analista', plural: 'Analistas' },
      { id: 'corta', nombre: 'Otro título de pregrado', plural: 'Otros títulos de pregrado' },
    ],
  },
  {
    id: 'grado',
    nombre: 'Grado',
    tipos: [
      { id: 'licenciatura', nombre: 'Licenciatura', plural: 'Licenciaturas' },
      { id: 'ingenieria', nombre: 'Ingeniería', plural: 'Ingenierías' },
      { id: 'profesional', nombre: 'Otro título de grado', plural: 'Otros títulos de grado' },
    ],
  },
  {
    id: 'posgrado',
    nombre: 'Posgrado',
    tipos: [
      { id: 'especializacion', nombre: 'Especialización', plural: 'Especializaciones' },
      { id: 'maestria', nombre: 'Maestría', plural: 'Maestrías' },
      { id: 'doctorado', nombre: 'Doctorado', plural: 'Doctorados' },
      { id: 'postitulo', nombre: 'Postítulo', plural: 'Postítulos' },
    ],
  },
];

export function nivelDe(tipo: TipoTitulo) {
  return NIVELES.find((n) => n.tipos.some((t) => t.id === tipo))!;
}

export interface Filtros {
  /** Lo que escribiste: se busca en la carrera, la universidad y la ciudad. */
  texto: string;
  /** Un nivel entero ("grado") o un solo tipo de título ("ingenieria"). */
  titulo: 'todos' | Nivel | TipoTitulo;
  gestion: 'todas' | 'publica' | 'privada';
  modalidad: 'todas' | 'presencial' | 'distancia';
  /** Años como máximo. 0 = sin límite. */
  anios: number;
  soloGratis: boolean;
  /** Solo las de universidades que están en el índice de entrevistas. */
  conEntrevistas: boolean;
}

export const SIN_FILTROS: Filtros = {
  texto: '',
  titulo: 'todos',
  gestion: 'todas',
  modalidad: 'todas',
  anios: 0,
  soloGratis: false,
  conEntrevistas: false,
};

export type Orden = 'relacion' | 'precio' | 'cercania' | 'duracion' | 'entrevistas';

export interface CarreraMedida {
  carrera: Carrera;
  /** Las materias que tocan alguno de los temas del roadmap. */
  relacionadas: string[];
  /** La que te queda más cerca, si se dicta en varias ciudades. */
  sede: Sede;
  /** Kilómetros en línea recta, o null si falta el lugar o se cursa solo a distancia. */
  km: number | null;
}

/** Las materias que comparten al menos un tema. */
export function materiasRelacionadas(carrera: Carrera, temas: Tema[]): string[] {
  return carrera.materias.filter(([, ...suyos]) => suyos.some((t) => temas.includes(t))).map(([nombre]) => nombre);
}

/**
 * Las que más se parecen a un camino. Cuenta primero su tema propio (el primero de la lista) y después el
 * total: si no, ganarían siempre las carreras más largas y la de videojuegos no saldría en Videojuegos.
 */
export function masAfines(carreras: Carrera[], temas: Tema[], lugar?: Lugar): CarreraMedida[] {
  const propias = (m: CarreraMedida) => materiasRelacionadas(m.carrera, temas.slice(0, 1)).length;
  return carreras
    .map((c) => medirCarrera(c, temas, lugar))
    .sort((a, b) => propias(b) - propias(a) || b.relacionadas.length - a.relacionadas.length);
}

/** Distancia en línea recta sobre la Tierra (fórmula del haversine). */
export function distanciaKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function medirCarrera(carrera: Carrera, temas: Tema[], lugar?: Lugar): CarreraMedida {
  const relacionadas = materiasRelacionadas(carrera, temas);
  if (!lugar || carrera.modalidad === 'distancia') return { carrera, relacionadas, sede: carrera.sede, km: null };
  const [cerca] = [carrera.sede, ...(carrera.otrasSedes ?? [])]
    .map((sede) => ({ sede, km: distanciaKm(lugar, sede) }))
    .sort((a, b) => a.km - b.km);
  return { carrera, relacionadas, ...cerca };
}

/**
 * Cuántas veces la duración del plan se tarda en promedio en el país, según un documento de las universidades
 * nacionales con datos de la Secretaría de Políticas Universitarias (2022).
 */
export const DEMORA_NACIONAL = {
  grado: 1.4,
  pregrado: 1.8,
  fuente: 'https://uner.edu.ar/public/uploads/349096240258.pdf',
};

/** Una estimación con el promedio nacional, redondeada a medio año. null si no hay con qué estimar. */
export function duracionEstimada({ tipo, anios, ciclo }: Pick<Carrera, 'tipo' | 'anios' | 'ciclo'>): number | null {
  const nivel = nivelDe(tipo).id;
  if (nivel === 'posgrado' || ciclo) return null;
  return Math.round(anios * DEMORA_NACIONAL[nivel] * 2) / 2;
}

/** De cada 100 evaluados, cuántos aprobaron. */
export function porcentajeDeAprobados({ evaluados, aprobados }: Entrevistas): number {
  return (aprobados / evaluados) * 100;
}

/** El mismo criterio que usa el índice: porcentaje de aprobados y, si empatan, cantidad de evaluados. */
export function compararEntrevistas(a?: Entrevistas, b?: Entrevistas): number {
  if (!a || !b) return comparar(a ? 0 : 1, b ? 0 : 1);
  return comparar(porcentajeDeAprobados(b), porcentajeDeAprobados(a)) || comparar(b.evaluados, a.evaluados);
}

export function filtrar(carreras: Carrera[], f: Filtros, universidades: Record<string, Universidad> = {}): Carrera[] {
  const palabras = sinAcentos(f.texto).split(/\s+/);
  return carreras.filter(
    (c) =>
      (!f.texto || contiene(c, palabras)) &&
      (f.titulo === 'todos' || c.tipo === f.titulo || nivelDe(c.tipo).id === f.titulo) &&
      (f.gestion === 'todas' || c.gestion === f.gestion) &&
      (f.modalidad === 'todas' || c.modalidad === f.modalidad || c.modalidad === 'ambas') &&
      (!f.anios || c.anios <= f.anios) &&
      (!f.soloGratis || c.costo.tipo === 'gratuita') &&
      (!f.conEntrevistas || !!universidades[c.sigla]?.entrevistas),
  );
}

/** Tienen que estar todas las palabras, en cualquier orden: "datos rosario" encuentra la de Rosario. */
function contiene(c: Carrera, palabras: string[]): boolean {
  const lugares = [c.sede, ...(c.otrasSedes ?? [])].map((s) => `${s.ciudad} ${s.provincia}`);
  const donde = sinAcentos([c.titulo, c.universidad, c.sigla, ...lugares].join(' '));
  return palabras.every((p) => donde.includes(p));
}

/** Sin precio publicado no es barato ni caro: va al final, nunca como si costara cero. */
function precio({ costo }: Carrera): number {
  if (costo.tipo === 'gratuita') return 0;
  return costo.tipo === 'mensual' ? costo.monto : Infinity;
}

const comparar = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);

export function ordenar(
  carreras: CarreraMedida[],
  orden: Orden,
  universidades: Record<string, Universidad> = {},
): CarreraMedida[] {
  const porRelacion = (a: CarreraMedida, b: CarreraMedida) => comparar(b.relacionadas.length, a.relacionadas.length);
  const criterio: Record<Orden, (a: CarreraMedida, b: CarreraMedida) => number> = {
    relacion: porRelacion,
    precio: (a, b) => comparar(precio(a.carrera), precio(b.carrera)),
    cercania: (a, b) => comparar(a.km ?? Infinity, b.km ?? Infinity),
    duracion: (a, b) => comparar(a.carrera.anios, b.carrera.anios),
    entrevistas: (a, b) =>
      compararEntrevistas(universidades[a.carrera.sigla]?.entrevistas, universidades[b.carrera.sigla]?.entrevistas),
  };
  // A igual resultado, primero la que más tiene que ver.
  return [...carreras].sort((a, b) => criterio[orden](a, b) || porRelacion(a, b));
}
