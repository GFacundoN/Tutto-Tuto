import { compararEntrevistas, distanciaKm, duracionEstimada, filtrar, Filtros, masAfines, materiasRelacionadas, medirCarrera, ordenar, planPorAnio, rutaDeCarrera, rutaDeUniversidad, SIN_FILTROS } from './carreras';
import { Carrera, Entrevistas, Universidad } from './modelos';

const CABA = { nombre: 'CABA', lat: -34.6, lon: -58.42 };

function carrera(id: string, datos: Partial<Carrera> = {}): Carrera {
  return {
    id,
    titulo: id,
    tipo: 'licenciatura',
    universidad: 'U',
    sigla: 'U',
    gestion: 'publica',
    modalidad: 'presencial',
    anios: 3,
    sede: { ciudad: 'CABA', provincia: 'CABA', lat: -34.6, lon: -58.42 },
    costo: { tipo: 'gratuita', fuente: 'x' },
    web: 'x',
    plan: { anio: 2026, fuente: 'x' },
    materias: [['Web', 'web'], ['Datos', 'datos', 'ia'], ['Inglés']],
    ...datos,
  };
}
const ids = (lista: { carrera: Carrera }[]) => lista.map((c) => c.carrera.id);

describe('materiasRelacionadas', () => {
  it('cuenta una sola vez la materia que toca dos temas', () => {
    expect(materiasRelacionadas(carrera('a'), ['datos', 'ia'])).toEqual(['Datos']);
  });
  it('no cuenta las que no tienen tema', () => {
    expect(materiasRelacionadas(carrera('a'), ['juegos'])).toEqual([]);
  });
});

describe('rutaDeUniversidad', () => {
  it('pasa a minúsculas y cambia los espacios, para que sirva de dirección', () => {
    expect(rutaDeUniversidad('UADE')).toBe('uade');
    expect(rutaDeUniversidad('Siglo 21')).toBe('siglo-21');
  });
});

describe('rutaDeCarrera', () => {
  it('saca la universidad, que ya está en la dirección', () => {
    expect(rutaDeCarrera({ id: 'siglo21-software' })).toBe('software');
    expect(rutaDeCarrera({ id: 'uade-contador-publico' })).toBe('contador-publico');
  });
});

describe('planPorAnio', () => {
  const materias: Carrera['materias'] = [['A'], ['B'], ['C'], ['D']];
  it('reparte las materias en su año y cuatrimestre, sin perder ninguna', () => {
    const plan = planPorAnio({ materias, plan: { fuente: 'x', etapas: [[1, 1, 2], [1, 2, 1], [2, 0, 1]] } });
    expect(plan).toEqual([
      { anio: 1, cuatrimestres: [{ numero: 1, materias: ['A', 'B'] }, { numero: 2, materias: ['C'] }] },
      { anio: 2, cuatrimestres: [{ numero: 0, materias: ['D'] }] },
    ]);
  });
  it('deja aparte lo que el plan pide sin decir en qué año', () => {
    const plan = planPorAnio({ materias, plan: { fuente: 'x', etapas: [[1, 0, 3], [0, 0, 1]] } });
    expect(plan.at(-1)).toEqual({ anio: 0, cuatrimestres: [{ numero: 0, materias: ['D'] }] });
  });
  it('si la universidad no publica los años, no inventa ninguno', () => {
    expect(planPorAnio({ materias, plan: { fuente: 'x' } })).toEqual([]);
  });
});

describe('distanciaKm', () => {
  it('entre Buenos Aires y Córdoba hay unos 650 km en línea recta', () => {
    const km = distanciaKm(CABA, { lat: -31.42, lon: -64.18 });
    expect(km).toBeGreaterThan(630);
    expect(km).toBeLessThan(670);
  });
});

describe('ordenar', () => {
  const gratis = carrera('gratis');
  const paga = carrera('paga', { costo: { tipo: 'mensual', monto: 1000, vigencia: 'hoy', fuente: 'x' } });
  const sinDato = carrera('sin-dato', { costo: { tipo: 'consultar', nota: 'x' } });
  const lejos = carrera('lejos', { sede: { ciudad: 'Córdoba', provincia: 'Córdoba', lat: -31.42, lon: -64.18 } });
  const online = carrera('online', { modalidad: 'distancia' });

  it('por precio, la que no publica el costo va última y no como gratuita', () => {
    const lista = [sinDato, paga, gratis].map((c) => medirCarrera(c, []));
    expect(ids(ordenar(lista, 'precio'))).toEqual(['gratis', 'paga', 'sin-dato']);
  });
  it('por cercanía, la que se cursa a distancia no aparece como si estuviera a 0 km', () => {
    const lista = [online, lejos, gratis].map((c) => medirCarrera(c, [], CABA));
    expect(ids(ordenar(lista, 'cercania'))).toEqual(['gratis', 'lejos', 'online']);
    expect(lista[0].km).toBeNull();
  });
  it('a igual precio, primero la que tiene más materias relacionadas', () => {
    const poca = carrera('poca', { materias: [['Inglés']] });
    expect(ids(ordenar([poca, gratis].map((c) => medirCarrera(c, ['web'])), 'precio'))).toEqual(['gratis', 'poca']);
  });
});

describe('masAfines', () => {
  it('la específica le gana a una más larga con más materias generales', () => {
    const larga = carrera('larga', { materias: [['A', 'programacion'], ['B', 'programacion'], ['C', 'programacion']] });
    const deJuegos = carrera('de-juegos', { materias: [['Motores', 'juegos'], ['Inglés']] });
    expect(ids(masAfines([larga, deJuegos], ['juegos', 'programacion']))).toEqual(['de-juegos', 'larga']);
  });
});

describe('filtrar', () => {
  it('por nivel trae todos sus títulos y por tipo trae solo ese', () => {
    const lista = [
      carrera('tecnica', { tipo: 'tecnicatura' }),
      carrera('lic'),
      carrera('ing', { tipo: 'ingenieria' }),
      carrera('maestria', { tipo: 'maestria' }),
    ];
    const con = (titulo: Filtros['titulo']) => filtrar(lista, { ...SIN_FILTROS, titulo }).map((c) => c.id);
    expect(con('todos')).toHaveLength(4);
    expect(con('pregrado')).toEqual(['tecnica']);
    expect(con('grado')).toEqual(['lic', 'ing']);
    expect(con('ingenieria')).toEqual(['ing']);
    expect(con('posgrado')).toEqual(['maestria']);
  });
  it('la que se puede cursar de las dos formas pasa los dos filtros de modalidad', () => {
    const ambas = [carrera('a', { modalidad: 'ambas' })];
    expect(filtrar(ambas, { ...SIN_FILTROS, modalidad: 'presencial' })).toHaveLength(1);
    expect(filtrar(ambas, { ...SIN_FILTROS, modalidad: 'distancia' })).toHaveLength(1);
  });
  it('"solo gratuitas" deja afuera las que no publican el costo', () => {
    expect(filtrar([carrera('a', { costo: { tipo: 'consultar', nota: 'x' } })], { ...SIN_FILTROS, soloGratis: true })).toEqual([]);
  });
});

describe('duracionEstimada', () => {
  it('usa el promedio nacional de cada nivel y redondea a medio año', () => {
    expect(duracionEstimada({ tipo: 'ingenieria', anios: 5 })).toBe(7);
    expect(duracionEstimada({ tipo: 'tecnicatura', anios: 2.5 })).toBe(4.5);
  });
  it('no estima posgrados ni ciclos: el promedio no los cuenta', () => {
    expect(duracionEstimada({ tipo: 'maestria', anios: 2 })).toBeNull();
    expect(duracionEstimada({ tipo: 'licenciatura', anios: 2, ciclo: true })).toBeNull();
  });
});

describe('las otras sedes', () => {
  it('la distancia se mide hasta la sede más cercana', () => {
    const c = carrera('varias', {
      sede: { ciudad: 'Córdoba', provincia: 'Córdoba', lat: -31.42, lon: -64.18 },
      otrasSedes: [{ ciudad: 'La Plata', provincia: 'Buenos Aires', lat: -34.92, lon: -57.95 }],
    });
    const medida = medirCarrera(c, [], CABA);
    expect(medida.sede.ciudad).toBe('La Plata');
    expect(medida.km).toBeLessThan(70);
  });
});

describe('entrevistas y búsqueda', () => {
  const datos = (evaluados: number, aprobados: number): Entrevistas => ({ evaluados, aprobados, desde: 0, hasta: 100, contratados: 0 });
  const uni = (entrevistas?: Entrevistas): Universidad => ({ nombre: 'U', web: 'x', color: '#000000', entrevistas });
  const universidades = { A: uni(datos(100, 50)), B: uni(datos(10, 5)), C: uni() };
  const lista = [carrera('c', { sigla: 'C' }), carrera('b', { sigla: 'B' }), carrera('a', { sigla: 'A' })];

  it('a igual porcentaje va primero la que tiene más evaluados, y la que no tiene datos va última', () => {
    expect(ids(ordenar(lista.map((c) => medirCarrera(c, [])), 'entrevistas', universidades))).toEqual(['a', 'b', 'c']);
    expect(compararEntrevistas(undefined, undefined)).toBe(0);
  });
  it('el filtro deja solo las universidades con datos', () => {
    expect(filtrar(lista, { ...SIN_FILTROS, conEntrevistas: true }, universidades).map((c) => c.id)).toEqual(['b', 'a']);
  });
  it('busca sin acentos, en cualquier orden y en todas las sedes', () => {
    const c = carrera('x', { titulo: 'Ingeniería en Computación', otrasSedes: [{ ciudad: 'Río Cuarto', provincia: 'Córdoba', lat: -33.1, lon: -64.3 }] });
    expect(filtrar([c], { ...SIN_FILTROS, texto: 'rio computacion' })).toHaveLength(1);
    expect(filtrar([c], { ...SIN_FILTROS, texto: 'computacion salta' })).toHaveLength(0);
  });
});
