import { armarDocumento, ErrorDeSintaxis, prepararJs, principal } from './documento';

describe('prepararJs', () => {
  it('le pone un corte a cada bucle sin agregar líneas', () => {
    const codigo = 'while (true) {\n  i++;\n}\nfor (const x of lista) sumar(x);';
    const listo = prepararJs('app.js', codigo, {});
    expect(listo.match(/__bucle\(\)/g)).toHaveLength(2);
    expect(listo).toContain('{__bucle();sumar(x);}');
    expect(listo.split('\n')).toHaveLength(codigo.split('\n').length);
  });

  it('también corta los bucles anidados', () => {
    const listo = prepararJs('app.js', 'for (const a of x) for (const b of y) ver(a, b);', {});
    expect(listo).toBe('for (const a of x) {__bucle();for (const b of y) {__bucle();ver(a, b);}}');
  });

  it('apunta los import a los archivos del ejemplo y deja los demás', () => {
    const archivos = { 'app.js': '', 'carrito.js': '' };
    expect(prepararJs('app.js', "import { total } from './carrito.js';", archivos)).toContain('"@/carrito.js"');
    expect(prepararJs('app.js', "import { total } from './carrito.ts';", archivos)).toContain('"@/carrito.js"');
    expect(prepararJs('app.js', "import x from './otro.js';", archivos)).toContain("'./otro.js'");
  });

  it('cuenta en qué línea está el error de sintaxis', () => {
    const preparar = () => prepararJs('app.js', 'const a = 1;\nconst = 2;', {});
    expect(preparar).toThrow(ErrorDeSintaxis);
    expect(preparar).toThrow(/app\.js, línea 2/);
  });
});

describe('principal', () => {
  it('es el archivo que enlaza el HTML', () => {
    expect(principal({ 'index.html': '<script src="tienda.js">', 'app.js': '', 'tienda.ts': '' })).toBe('tienda.ts');
  });
  it('si no hay enlace, es app, main o index', () => {
    expect(principal({ 'carrito.js': '', 'main.js': '' })).toBe('main.js');
    expect(principal({ 'estilos.css': '' })).toBeUndefined();
  });
});

describe('armarDocumento', () => {
  const op = { id: 'x', base: 'https://ejemplo.test/' };

  it('agrega el CSS y el JavaScript a un fragmento', () => {
    const html = armarDocumento({ 'index.html': '<h1>Hola</h1>', 'estilos.css': 'h1 { color: red; }', 'app.js': 'let a = 1;' }, op);
    expect(html).toContain('<style>h1 { color: red; }</style>');
    expect(html).toContain('<script type="module" src="data:text/javascript');
    expect(html.endsWith('<body><h1>Hola</h1>')).toBe(true);
  });

  it('en una página completa solo usa lo que está enlazado', () => {
    const html = armarDocumento(
      { 'index.html': '<!doctype html><html><head><link rel="stylesheet" href="a.css"></head></html>', 'a.css': 'p{}', 'b.css': 'h2{}' },
      op,
    );
    expect(html).toContain('<style>p{}</style>');
    expect(html).not.toContain('h2{}</style>');
    expect(html.match(/<!doctype/gi)).toHaveLength(1);
  });

  it('el código de la persona no puede cerrar la etiqueta script de la configuración', () => {
    const html = armarDocumento({ 'app.js': "const t = '</script><b>';" }, op);
    expect(html).not.toContain('</script><b>');
  });
});
