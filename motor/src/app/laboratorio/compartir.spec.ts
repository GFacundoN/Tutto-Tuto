import { corregirGit, fallasDe, preparar } from '../ejercicios/git/correccion';
import { abrirEnlace, crearEnlace } from './compartir';
import { ESCENARIOS } from './escenarios';

describe('enlaces del laboratorio', () => {
  it('ida y vuelta, con tildes y símbolos', () => {
    const c = { escenario: 'ramas', comandos: ['echo "Café ñandú 🧉" >> a.txt', 'git commit -am "más & más"'] };
    const enlace = crearEnlace(c);
    expect(enlace).toMatch(/^v1\.[\w-]+$/);
    expect(abrirEnlace(enlace)).toEqual(c);
  });

  it('ignora lo que no tiene la forma esperada', () => {
    const armar = (x: unknown) => 'v1.' + btoa(JSON.stringify(x));
    for (const malo of ['', 'v1.', 'v1.%%%', 'v2.abc', armar({}), armar(['vacio']), armar(['vacio', 3]), armar(['vacio', 'git status\nrm a'])]) {
      expect(abrirEnlace(malo), malo).toBeUndefined();
    }
  });
});

describe('escenarios', () => {
  it.each(ESCENARIOS)('$id se prepara sin errores', ({ preparacion }) => {
    expect(fallasDe(preparacion)).toEqual([]);
    expect(corregirGit(preparar(preparacion), { preparacion, solucion: '' })).toEqual([]);
  });
});
