// Filtros y orden del buscador de carreras, como funciones puras y testeables.
import type { Carrera, Lugar, Tema, TipoTitulo } from './modelos';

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
  /** Un nivel entero ("grado") o un solo tipo de título ("ingenieria"). */
  titulo: 'todos' | Nivel | TipoTitulo;
  gestion: 'todas' | 'publica' | 'privada';
  modalidad: 'todas' | 'presencial' | 'distancia';
  /** Años como máximo. 0 = sin límite. */
  anios: number;
  soloGratis: boolean;
}

export const SIN_FILTROS: Filtros = { titulo: 'todos', gestion: 'todas', modalidad: 'todas', anios: 0, soloGratis: false };

export type Orden = 'relacion' | 'precio' | 'cercania' | 'duracion';

export interface CarreraMedida {
  carrera: Carrera;
  /** Las materias que tocan alguno de los temas del roadmap. */
  relacionadas: string[];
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
  return {
    carrera,
    relacionadas: materiasRelacionadas(carrera, temas),
    km: lugar && carrera.modalidad !== 'distancia' ? distanciaKm(lugar, carrera.sede) : null,
  };
}

export function filtrar(carreras: Carrera[], f: Filtros): Carrera[] {
  return carreras.filter(
    (c) =>
      (f.titulo === 'todos' || c.tipo === f.titulo || nivelDe(c.tipo).id === f.titulo) &&
      (f.gestion === 'todas' || c.gestion === f.gestion) &&
      (f.modalidad === 'todas' || c.modalidad === f.modalidad || c.modalidad === 'ambas') &&
      (!f.anios || c.anios <= f.anios) &&
      (!f.soloGratis || c.costo.tipo === 'gratuita'),
  );
}

/** Sin precio publicado no es barato ni caro: va al final, nunca como si costara cero. */
function precio({ costo }: Carrera): number {
  if (costo.tipo === 'gratuita') return 0;
  return costo.tipo === 'mensual' ? costo.monto : Infinity;
}

const comparar = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);

export function ordenar(carreras: CarreraMedida[], orden: Orden): CarreraMedida[] {
  const porRelacion = (a: CarreraMedida, b: CarreraMedida) => comparar(b.relacionadas.length, a.relacionadas.length);
  const criterio: Record<Orden, (a: CarreraMedida, b: CarreraMedida) => number> = {
    relacion: porRelacion,
    precio: (a, b) => comparar(precio(a.carrera), precio(b.carrera)),
    cercania: (a, b) => comparar(a.km ?? Infinity, b.km ?? Infinity),
    duracion: (a, b) => comparar(a.carrera.anios, b.carrera.anios),
  };
  // A igual resultado, primero la que más tiene que ver.
  return [...carreras].sort((a, b) => criterio[orden](a, b) || porRelacion(a, b));
}
