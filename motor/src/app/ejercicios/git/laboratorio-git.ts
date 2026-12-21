import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { DibujoGrafo } from './dibujo-grafo';
import { grafoDe, grafoRemoto } from './grafo';
import { arbolDe, idActual, ignorado, ramaActual } from './repositorio';
import { carpetaDe, ejecutar, ejecutarTodo, lineasDe, Mundo, mundoNuevo } from './terminal';

interface Entrada {
  comando: string;
  salida: string;
  error: boolean;
}

/** En qué anda un archivo, para el panel "Tu carpeta". */
interface EstadoArchivo {
  ruta: string;
  estado: 'igual' | 'sin preparar' | 'preparado' | 'nuevo' | 'conflicto' | 'ignorado' | 'borrado';
}

/**
 * Laboratorio de Git: una terminal, el historial dibujado en vivo y los archivos de la carpeta.
 * Todo corre en el navegador (terminal.ts); no hay servidor ni un Git instalado.
 */
@Component({
  selector: 'app-laboratorio-git',
  imports: [DibujoGrafo],
  templateUrl: './laboratorio-git.html',
  styleUrl: './laboratorio-git.css',
})
export class LaboratorioGit {
  /** Comandos que ya corrieron antes de empezar, sin mostrarse. */
  readonly previos = input<string[]>([]);
  /** Comandos del ejemplo: se ofrecen de a uno para correrlos con un clic. */
  readonly guion = input('');
  readonly titulo = input('Laboratorio de Git');

  private readonly inicio = computed(() => {
    const m = mundoNuevo();
    this.previos().forEach((p) => ejecutarTodo(m, p));
    return m;
  });
  /** El estado actual. Es público: el ejercicio lo lee para corregir. */
  readonly mundo = linkedSignal<Mundo>(() => structuredClone(this.inicio()));
  protected readonly sugeridos = computed(() => lineasDe(this.guion()));
  protected readonly siguiente = linkedSignal<string[], number>({ source: this.sugeridos, computation: () => 0 });
  readonly historial = linkedSignal<Mundo, Entrada[]>({ source: this.inicio, computation: () => [] });
  protected readonly escrito = signal('');
  protected readonly abierto = linkedSignal<Mundo, string | undefined>({
    source: this.inicio,
    computation: () => undefined,
  });
  protected readonly borrador = signal('');
  /** Posición al recorrer comandos anteriores con las flechas. */
  private enHistorial = 0;

  private readonly pantalla = viewChild.required<ElementRef<HTMLElement>>('pantalla');
  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');

  protected readonly carpeta = computed(() => carpetaDe(this.mundo()));
  protected readonly donde = computed(() => this.mundo().equipos['ana'].donde);
  protected readonly rama = computed(() => {
    const g = this.carpeta().git;
    return g ? (ramaActual(g) ?? 'sin rama') : undefined;
  });
  protected readonly grafo = computed(() => {
    const g = this.carpeta().git;
    return g?.objetos.size ? grafoDe(g) : undefined;
  });
  protected readonly remoto = computed(() => {
    const r = Object.values(this.mundo().remotos)[0];
    return Object.keys(r.ramas).length ? grafoRemoto(r) : undefined;
  });
  protected readonly haySueltos = computed(() => this.grafo()?.nodos.some((n) => n.suelto));
  protected readonly archivos = computed((): EstadoArchivo[] => {
    const c = this.carpeta();
    const g = c.git;
    if (!g) return Object.keys(c.archivos).sort().map((ruta) => ({ ruta, estado: 'nuevo' }));
    const ultimo = arbolDe(g, idActual(g));
    const rutas = new Set([...Object.keys(c.archivos), ...Object.keys(g.indice), ...Object.keys(ultimo)]);
    return [...rutas].sort().map((ruta) => {
      if (ruta in g.conflictos) return { ruta, estado: 'conflicto' };
      const [a, i, u] = [c.archivos[ruta], g.indice[ruta], ultimo[ruta]];
      if (a === undefined && u === undefined && i === undefined) return { ruta, estado: 'igual' };
      if (a === undefined) return { ruta, estado: 'borrado' };
      if (i === undefined) return { ruta, estado: ignorado(c.archivos, ruta) ? 'ignorado' : 'nuevo' };
      if (a !== i) return { ruta, estado: 'sin preparar' };
      return { ruta, estado: i === u ? 'igual' : 'preparado' };
    });
  });

  constructor() {
    // Después de cada comando, la pantalla baja sola hasta la última línea.
    afterRenderEffect({
      write: () => {
        this.historial();
        const el = this.pantalla().nativeElement;
        el.scrollTop = el.scrollHeight;
      },
    });
  }

  correr(linea: string): void {
    const comando = linea.trim();
    if (!comando) return;
    this.enHistorial = 0;
    this.escrito.set('');
    if (comando === 'clear') return this.historial.set([]);
    // Se trabaja sobre una copia: los signals avisan cuando cambia el objeto, no lo de adentro.
    const m = structuredClone(this.mundo());
    const r = ejecutar(m, comando);
    this.mundo.set(m);
    this.historial.update((h) => [...h, { comando, ...r }]);
    if (comando === this.sugeridos()[this.siguiente()]) this.siguiente.update((n) => n + 1);
    const ruta = this.abierto();
    if (ruta !== undefined) this.borrador.set(carpetaDe(m).archivos[ruta] ?? '');
  }

  protected reiniciar(): void {
    this.mundo.set(structuredClone(this.inicio()));
    this.historial.set([]);
    this.siguiente.set(0);
    this.abierto.set(undefined);
  }

  protected abrir(ruta: string): void {
    if (this.abierto() === ruta) return this.abierto.set(undefined);
    this.borrador.set(this.carpeta().archivos[ruta] ?? '');
    this.abierto.set(ruta);
  }

  protected guardar(): void {
    const ruta = this.abierto()!;
    const m = structuredClone(this.mundo());
    const texto = this.borrador();
    carpetaDe(m).archivos[ruta] = texto && !texto.endsWith('\n') ? texto + '\n' : texto;
    this.mundo.set(m);
    this.abierto.set(undefined);
    this.enfocar();
  }

  protected enfocar(): void {
    // Si la persona está seleccionando texto para copiar, no se le saca la selección.
    if (!getSelection()?.toString()) this.entrada().nativeElement.focus({ preventScroll: true });
  }

  protected alTeclear(e: KeyboardEvent): void {
    const anteriores = this.historial().map((h) => h.comando);
    if (e.key === 'ArrowUp' && this.enHistorial < anteriores.length) this.enHistorial++;
    else if (e.key === 'ArrowDown' && this.enHistorial > 0) this.enHistorial--;
    else return;
    e.preventDefault();
    this.escrito.set(this.enHistorial ? anteriores[anteriores.length - this.enHistorial] : '');
  }

  /** Marca las líneas de un diff y de un conflicto para darles color. */
  protected partes(salida: string): { texto: string; clase: string }[] {
    const esDiff = /^diff --git/m.test(salida);
    return salida.split('\n').map((texto) => {
      if (esDiff && /^\+(?!\+\+)/.test(texto)) return { texto, clase: 'mas' };
      if (esDiff && /^-(?!--)/.test(texto)) return { texto, clase: 'menos' };
      if (/^@@ /.test(texto)) return { texto, clase: 'tramo' };
      if (/^(<{7}|={7}|>{7})/.test(texto) || /^(CONFLICT|error:|fatal:| ! )/.test(texto)) return { texto, clase: 'alerta' };
      if (/^hint:/.test(texto)) return { texto, clase: 'pista' };
      return { texto, clase: '' };
    });
  }
}
