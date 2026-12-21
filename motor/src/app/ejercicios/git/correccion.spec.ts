import { corregirGit, preparar } from './correccion';
import { grafoDe, grafoRemoto } from './grafo';
import { carpetaDe, ejecutar, ejecutarTodo, URL_EQUIPO } from './terminal';

const BASE = `
git init
echo "a" > a.txt
git add .
git commit -m "uno"`;

/** Corre lo que haría un alumno y devuelve lo que falta. */
function corregir(preparacion: string, solucion: string, hecho: string): string[] {
  const m = preparar(preparacion);
  ejecutarTodo(m, hecho);
  return corregirGit(m, { preparacion, solucion });
}

describe('corregirGit', () => {
  const conRama = `${BASE}
git switch -c b
echo "b" > b.txt
git add .
git commit -m "b"
git switch main
echo "c" > c.txt
git add .
git commit -m "c"`;

  it('acepta otro camino y otros mensajes', () => {
    const solucion = 'echo "b" > b.txt\ngit add b.txt\ngit commit -m "agrega b"';
    expect(corregir(BASE, solucion, 'touch b.txt\necho "b" > b.txt\ngit add -A\ngit commit -m "otro mensaje"')).toEqual([]);
  });

  it('distingue un merge de un rebase', () => {
    expect(corregir(conRama, 'git merge b', 'git rebase b')[0]).toContain('le falta un commit de merge');
    expect(corregir(conRama, 'git rebase b', 'git merge b')[0]).toContain('commit de merge que no tendría que estar');
  });

  it('avisa cuántos commits sobran', () => {
    const solucion = 'echo "x" > x.txt\ngit add .\ngit commit -m "x"';
    const hecho = `${solucion}\necho "y" > y.txt\ngit add .\ngit commit -m "y"`;
    expect(corregir(BASE, solucion, hecho)).toContain('La rama main tiene 3 commits y tendría que tener 2.');
  });

  it('con un conflicto a medias explica qué falta', () => {
    const choque = `${BASE}
git switch -c b
echo "b" > a.txt
git commit -am "b"
git switch main
echo "c" > a.txt
git commit -am "c"`;
    const solucion = 'git merge b\necho "d" > a.txt\ngit add .\ngit commit -m "une"';
    expect(corregir(choque, solucion, 'git merge b')).toEqual(['Hay un merge a medias, con conflictos sin resolver en a.txt.']);
    expect(corregir(choque, solucion, 'git merge b\ngit add .\ngit commit -m "une"')[0]).toContain('marcas de conflicto');
  });

  it('nota lo que quedó sin commitear y lo que no se subió', () => {
    const solucion = 'echo "b" > b.txt\ngit add .\ngit commit -m "b"\necho "z" > z.txt';
    expect(corregir(BASE, 'echo "z" > z.txt\ngit add z.txt', 'echo "z" > z.txt')).toEqual(['Falta agregar z.txt al índice.']);
    expect(corregir(BASE, solucion, 'echo "b" > b.txt').length).toBeGreaterThan(0);
    const nube = `git remote add origin ${URL_EQUIPO}\ngit push -u origin main`;
    expect(corregir(BASE, nube, '')).toContain('Falta la rama main en GitHub.');
  });

  it('en una carpeta sin repositorio lo dice', () => {
    expect(corregir('', BASE, '')).toEqual(['Esta carpeta todavía no es un repositorio de Git.']);
  });
});

describe('grafoDe', () => {
  it('pone main en el carril 0 y a cada rama en el suyo', () => {
    const m = preparar(`${BASE}\ngit switch -c b\ngit commit --allow-empty -m "b"\ngit switch main\ngit commit --allow-empty -m "c"\ngit merge b`);
    const g = grafoDe(carpetaDe(m).git!);
    const de = (mensaje: string) => g.nodos.find((n) => n.mensaje === mensaje)!;
    expect(g.nodos).toHaveLength(4);
    expect([de('uno').carril, de('c').carril, de('b').carril]).toEqual([0, 0, 1]);
    expect(g.nodos[0].esMerge).toBe(true);
    expect(g.lineas).toHaveLength(4);
  });

  it('marca como suelto lo que ya no está en ninguna rama', () => {
    const m = preparar(`${BASE}\ngit commit --allow-empty -m "dos"\ngit reset --hard HEAD~1`);
    expect(grafoDe(carpetaDe(m).git!).nodos.filter((n) => n.suelto).map((n) => n.mensaje)).toEqual(['dos']);
  });

  it('dibuja también GitHub', () => {
    const m = preparar(`${BASE}\ngit remote add origin ${URL_EQUIPO}\ngit push -u origin main`);
    expect(grafoRemoto(Object.values(m.remotos)[0]).nodos[0].etiquetas[0].texto).toBe('main');
  });
});

describe('terminal', () => {
  it('avisa cuando un comando o una opción no están, sin fingir que anduvo', () => {
    const m = preparar(BASE);
    expect(ejecutar(m, 'git bisect start')).toMatchObject({ error: true });
    expect(ejecutar(m, 'git log --rarisima').salida).toContain('laboratorio:');
    expect(ejecutar(m, 'npm install').error).toBe(true);
  });
});
