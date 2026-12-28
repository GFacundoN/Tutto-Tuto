import { distanciaKm, filtrar, Filtros, masAfines, materiasRelacionadas, medirCarrera, ordenar, planPorAnio, rutaDeCarrera, rutaDeUniversidad, SIN_FILTROS } from './carreras';
import { Carrera } from './modelos';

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
