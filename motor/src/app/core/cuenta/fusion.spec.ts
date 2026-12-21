import { conciliar, DatosCurso, fusionar, huella } from './fusion';

const datos = (progreso: Partial<DatosCurso['progreso']> = {}, preferencias: DatosCurso['preferencias'] = null) => ({
  progreso: { completadas: {}, xp: 0, diasActivos: [], repaso: {}, ultimoRepaso: null, proyecto: {}, ...progreso },
  preferencias,
});

describe('fusionar', () => {
  it('une las lecciones, los días y el proyecto, y se queda con el XP mayor', () => {
    const local = datos({
      completadas: { a: '2026-12-02', b: '2026-12-03' },
      xp: 30,
      diasActivos: ['2026-12-03', '2026-12-02'],
      proyecto: { p1: true, p2: false },
    });
    const remoto = datos({
      completadas: { a: '2026-12-01', c: '2026-12-01' },
      xp: 50,
      diasActivos: ['2026-12-01', '2026-12-02'],
      ultimoRepaso: '2026-12-01',
      proyecto: { p2: true },
    });
    const { progreso } = fusionar(local, remoto);
    expect(progreso.completadas).toEqual({ a: '2026-12-01', b: '2026-12-03', c: '2026-12-01' });
    expect(progreso.xp).toBe(50);
    expect(progreso.diasActivos).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(progreso.ultimoRepaso).toBe('2026-12-01');
    expect(progreso.proyecto).toEqual({ p1: true, p2: true });
  });

  it('en el repaso gana la respuesta más nueva y, el mismo día, la caja más baja', () => {
    const local = datos({ repaso: { x: { caja: 0, ultima: '2026-12-05' }, y: { caja: 1, ultima: '2026-12-05' } } });
    const remoto = datos({ repaso: { x: { caja: 4, ultima: '2026-12-01' }, y: { caja: 3, ultima: '2026-12-05' } } });
    expect(fusionar(local, remoto).progreso.repaso).toEqual(local.progreso.repaso);
  });

  it('da lo mismo aplicarla dos veces', () => {
    const local = datos({ completadas: { a: '2026-12-02' }, xp: 10 });
    const remoto = datos({ completadas: { b: '2026-12-01' }, xp: 20 });
    const una = fusionar(local, remoto);
    expect(huella(fusionar(una, remoto))).toBe(huella(una));
  });

  it('prefiere el recorrido de la cuenta', () => {
    const cuenta = { versionId: 'semana', camino: 'local' } as const;
    const local = datos({}, { versionId: 'principiantes', camino: 'navegador' });
    expect(fusionar(local, datos({}, cuenta)).preferencias).toEqual(cuenta);
    expect(fusionar(local, datos()).preferencias).toEqual(local.preferencias);
  });
});

describe('conciliar', () => {
  const base = datos({ xp: 10, proyecto: { p1: true } });
  const marca = { version: 3, huella: huella(base) };

  it('sin cambios acá, vale lo de la cuenta aunque sea "menos"', () => {
    const remoto = { datos: datos({ xp: 10, proyecto: { p1: false } }), version: 4 };
    expect(conciliar(base, remoto, marca)).toBe(remoto.datos);
  });

  it('con cambios solo acá, no revive lo que se destildó', () => {
    const local = datos({ xp: 10, proyecto: { p1: false } });
    expect(conciliar(local, { datos: base, version: 3 }, marca)).toBe(local);
  });

  it('con cambios en los dos lados, o la primera vez, fusiona', () => {
    const local = datos({ completadas: { a: '2026-12-02' } });
    const remoto = { datos: datos({ completadas: { b: '2026-12-02' } }), version: 4 };
    expect(Object.keys(conciliar(local, remoto, marca).progreso.completadas).sort()).toEqual(['a', 'b']);
    expect(Object.keys(conciliar(local, remoto, undefined).progreso.completadas).sort()).toEqual(['a', 'b']);
  });
});

it('la huella no depende del orden de las claves', () => {
  expect(huella(datos({ completadas: { a: '1', b: '2' } }))).toBe(huella(datos({ completadas: { b: '2', a: '1' } })));
});
