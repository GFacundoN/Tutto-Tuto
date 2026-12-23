/**
 * Código que corre DENTRO del recuadro de práctica (un iframe aislado), antes que el de la persona.
 * Va como texto porque el recuadro no comparte nada con la app: ni variables, ni cookies, ni localStorage.
 * Se encarga de mandar a la app lo que se escribe en la consola, de cortar los bucles infinitos,
 * de imitar lo que un iframe aislado no permite (localStorage, pedidos a la API de práctica) y de
 * correr las comprobaciones de los ejercicios.
 */
export const ENTORNO = String.raw`(() => {
  const cfg = window.__cfg; delete window.__cfg;
  document.currentScript.remove();
  const avisar = (tipo, datos) => parent.postMessage({ tutto: cfg.id, tipo, ...datos }, '*');
  const salida = [];

  // ---- Consola ----
  const mostrar = (v, dentro, vistos = []) => {
    if (typeof v === 'string') return dentro ? JSON.stringify(v) : v;
    if (typeof v === 'bigint') return v + 'n';
    if (typeof v === 'function') return /^class\b/.test(Function.prototype.toString.call(v)) ? 'class ' + v.name : 'ƒ ' + (v.name || 'anónima') + '()';
    if (typeof v !== 'object' || v === null) return Object.is(v, -0) ? '-0' : String(v);
    if (vistos.includes(v)) return '[circular]';
    if (vistos.length > 4) return Array.isArray(v) ? '[…]' : '{…}';
    const sigue = [...vistos, v], uno = (x) => mostrar(x, true, sigue);
    if (v instanceof Error) return v.name + ': ' + v.message;
    if (v instanceof Element) return v.cloneNode(false).outerHTML.replace(/<\/[^>]+>$/, '');
    if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (v instanceof Promise) return 'Promise {…}';
    if (v instanceof Map) return 'Map(' + v.size + ') {' + [...v].map(([k, x]) => uno(k) + ' => ' + uno(x)).join(', ') + '}';
    if (v instanceof Set) return 'Set(' + v.size + ') {' + [...v].map(uno).join(', ') + '}';
    if (Array.isArray(v)) return '[' + v.slice(0, 100).map(uno).join(', ') + (v.length > 100 ? ', …' : '') + ']';
    if (v instanceof NodeList || v instanceof HTMLCollection) return v.constructor.name + '(' + v.length + ') [' + [...v].map(uno).join(', ') + ']';
    const nombre = v.constructor && v.constructor !== Object ? v.constructor.name + ' ' : '';
    const pares = Object.entries(v).map(([k, x]) => (/^[\w$]+$/.test(k) ? k : JSON.stringify(k)) + ': ' + uno(x));
    return nombre + (pares.length ? '{ ' + pares.join(', ') + ' }' : '{}');
  };
  const escribir = (nivel, texto) => {
    salida.push(texto);
    if (salida.length <= 200) avisar('consola', { nivel, texto });
    else if (salida.length === 201) avisar('consola', { nivel: 'aviso', texto: '… hay más líneas, pero se muestran 200.' });
  };
  const tabla = (datos) => {
    if (typeof datos !== 'object' || !datos) return mostrar(datos);
    const filas = Object.entries(datos);
    const simple = filas.some(([, f]) => typeof f !== 'object' || !f);
    const cols = simple ? ['valor'] : [...new Set(filas.flatMap(([, f]) => Object.keys(f)))];
    const celdas = [['', ...cols], ...filas.map(([k, f]) => [k, ...cols.map((c) => (simple ? mostrar(f) : c in f ? mostrar(f[c]) : ''))])];
    const anchos = celdas[0].map((_, i) => Math.max(...celdas.map((f) => f[i].length)));
    return celdas.map((f) => f.map((c, i) => c.padEnd(anchos[i])).join('  ').trimEnd()).join('\n');
  };
  const niveles = { log: 'log', info: 'log', debug: 'log', warn: 'aviso', error: 'error' };
  for (const [metodo, nivel] of Object.entries(niveles)) console[metodo] = (...a) => escribir(nivel, a.map((x) => mostrar(x)).join(' '));
  console.table = (d) => escribir('log', tabla(d));
  console.clear = () => { salida.length = 0; avisar('limpiar'); };
  window.alert = (t) => escribir('log', 'alert: ' + t);
  window.confirm = (t) => (escribir('log', 'confirm: ' + t + ' (acá siempre responde que sí)'), true);
  window.prompt = (t) => (escribir('log', 'prompt: ' + t + ' (acá siempre devuelve null)'), null);

  let fallo = false;
  addEventListener('error', (e) => {
    if (!e.message) return;
    fallo = true;
    const linea = !cfg.sinLinea && /^data:text\/javascript/.test(e.filename) ? ' (línea ' + e.lineno + ')' : '';
    escribir('error', e.message + linea);
    avisar('falla', { texto: e.message + linea });
  });
  addEventListener('unhandledrejection', (e) => {
    fallo = true;
    const texto = 'Uncaught (in promise) ' + mostrar(e.reason);
    escribir('error', texto);
    avisar('falla', { texto });
  });

  // ---- Bucles infinitos: si el código no suelta el hilo en 1,5 segundos, se corta ----
  let desde = Date.now(), vueltas = 0;
  setInterval(() => (desde = Date.now()), 100);
  window.__bucle = () => {
    if (++vueltas % 500 === 0 && Date.now() - desde > 1500) throw new Error('Corté el programa: un bucle no termina nunca. Revisá la condición.');
  };

  // ---- localStorage de práctica: un iframe aislado no tiene uno propio ----
  const almacen = (inicial, alCambiar) => {
    const m = new Map(Object.entries(inicial));
    const cambio = () => alCambiar(Object.fromEntries(m));
    return {
      get length() { return m.size; },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => m.get(String(k)) ?? null,
      setItem: (k, v) => { m.set(String(k), String(v)); cambio(); },
      removeItem: (k) => { m.delete(String(k)); cambio(); },
      clear: () => { m.clear(); cambio(); },
    };
  };
  Object.defineProperty(window, 'localStorage', { value: almacen(cfg.almacen, (datos) => avisar('almacen', { datos })) });
  Object.defineProperty(window, 'sessionStorage', { value: almacen({}, () => {}) });

  // ---- API de práctica: fetch('/api/productos') lee el archivo api/productos.json del ejemplo ----
  const fetchReal = window.fetch.bind(window);
  window.fetch = async (pedido, op = {}) => {
    const url = String(pedido.url ?? pedido);
    if (/^[a-z]+:/i.test(url)) return fetchReal(pedido, op);
    await new Promise((ok, no) => {
      const corta = () => no(op.signal.reason);
      if (op.signal?.aborted) return corta();
      op.signal?.addEventListener('abort', corta);
      setTimeout(ok, 150);
    });
    const ruta = url.replace(/^\.?\//, '').split('?')[0];
    const responder = (cuerpo, status) => new Response(cuerpo, { status, headers: { 'Content-Type': 'application/json' } });
    const texto = cfg.archivos[ruta] ?? cfg.archivos[ruta + '.json'];
    if (texto === undefined) return responder('{"error":"No existe ' + ruta + '"}', 404);
    const metodo = (op.method ?? 'GET').toUpperCase();
    if (metodo === 'GET') return responder(texto, 200);
    if (metodo === 'DELETE') return new Response(null, { status: 204 });
    return responder(JSON.stringify({ id: 99, ...JSON.parse(op.body ?? '{}') }), metodo === 'POST' ? 201 : 200);
  };

  // ---- Enlaces y formularios: se cuenta a dónde irían en vez de irse de la práctica ----
  addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    const destino = a.getAttribute('href');
    if (!destino.startsWith('#')) return escribir('log', 'Este enlace lleva a ' + destino);
    const seccion = document.getElementById(destino.slice(1));
    if (seccion) seccion.scrollIntoView(); else if (destino !== '#') escribir('aviso', 'No hay ningún elemento con id="' + destino.slice(1) + '"');
  });
  addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    if (e.target.method === 'dialog') return e.target.closest('dialog')?.close(e.submitter?.value ?? '');
    const datos = [...new FormData(e.target, e.submitter)].map(([k, v]) => k + '=' + (v.name ?? v)).join('&');
    escribir('log', 'El formulario enviaría: ' + (datos || '(nada: a los campos les falta name)'));
  });

  // ---- Ayudas y comprobaciones de los ejercicios ----
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
  if (cfg.pruebas) {
    const de = (x) => (typeof x === 'string' ? document.querySelector(x) : x);
    Object.assign(window, {
      salida, archivos: cfg.archivos, esperar,
      buscar: (s) => document.querySelector(s),
      todos: (s) => [...document.querySelectorAll(s)],
      css: (s, p, pseudo) => getComputedStyle(de(s), pseudo).getPropertyValue(p),
      caja: (s) => de(s).getBoundingClientRect(),
      clic: (s) => (de(s).click(), true),
      cargar: (s, v) => { const c = de(s); c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); return true; },
      enviar: (s) => (de(s).requestSubmit(), true),
      tecla: (s, key) => (de(s).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })), true),
    });
  }
  // El código de la persona reemplaza esta función por una que ve sus variables.
  window.__ver = (0, eval);
  addEventListener('load', async () => {
    const medir = () => {
      const b = document.body;
      if (!b) return;
      const cuerpo = Math.ceil(b.getBoundingClientRect().bottom + scrollY + parseFloat(getComputedStyle(b).marginBottom || 0));
      const todo = document.documentElement.scrollHeight;
      avisar('alto', { alto: todo > innerHeight ? Math.max(todo, cuerpo) : cuerpo });
    };
    await esperar(30);
    // Con un await suelto, la página está lista antes de que el programa llegue al final.
    for (let i = 0; i < 250 && cfg.js && !window.__fin && !fallo; i++) await esperar(20);
    // El navegador puede terminar de cargar la página antes de darle tamaño al recuadro: sin esto,
    // las comprobaciones medirían todo en cero.
    for (let i = 0; i < 100 && !document.documentElement.getBoundingClientRect().width; i++) await esperar(20);
    medir();
    if (cfg.pruebas) {
      const resultados = [];
      for (const p of cfg.pruebas) {
        let ok = false, detalle = '';
        try {
          ok = !!(await Promise.race([window.__ver('(async () => (' + p + '\n))()'), esperar(3000).then(() => { throw new Error('tardó demasiado'); })]));
        } catch (e) { detalle = mostrar(e); }
        resultados.push({ ok, detalle });
      }
      avisar('resultados', { resultados });
    }
    avisar('listo');
    setTimeout(medir, 400);
  });
})();`;
