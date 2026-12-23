import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { alTeclearEnEditor } from '../editor';
import { CompiladorTs } from './compilador';
import { Archivos, armarDocumento, ErrorDeSintaxis } from './documento';
import { crearMarco, escuchar, Mensaje, nuevoId } from './marco';
import { ErrorDeTipos } from './tipos';

interface Linea {
  nivel: 'log' | 'aviso' | 'error';
  texto: string;
}

const ANCHOS = [
  { px: 0, nombre: 'Ajustado' },
  { px: 360, nombre: 'Celular' },
  { px: 1100, nombre: 'Compu' },
];

/**
 * Editor de HTML, CSS, JavaScript y TypeScript con vista previa y consola. El código corre en un iframe
 * aislado (ver marco.ts). Si solo hay HTML y CSS se actualiza mientras se escribe; si hay JavaScript,
 * con el botón "Ejecutar". Lo usan los ejemplos ejecutables y los ejercicios.
 */
@Component({
  selector: 'app-laboratorio-web',
  templateUrl: './laboratorio-web.html',
  styleUrl: './laboratorio-web.css',
})
export class LaboratorioWeb {
  /** model(): el padre pasa los archivos y además ve lo que se escribe. */
  readonly archivos = model.required<Archivos>();
  readonly soloLectura = input<string[]>([]);
  /** Pestaña abierta al empezar (por defecto, la primera que se puede editar). */
  readonly abierto = input<string>();

  private readonly compilador = inject(CompiladorTs);

  protected readonly nombres = computed(() => Object.keys(this.archivos()));
  protected readonly actual = linkedSignal(
    () => this.abierto() ?? this.nombres().find((n) => !this.soloLectura().includes(n)) ?? this.nombres()[0],
  );
  protected readonly hayPagina = computed(() => 'index.html' in this.archivos());
  protected readonly hayPrograma = computed(() => this.nombres().some((n) => /\.[jt]s$/.test(n)));
  private readonly hayTs = computed(() => this.nombres().some((n) => n.endsWith('.ts')));

  protected readonly consola = signal<Linea[]>([]);
  protected readonly errores = signal<ErrorDeTipos[]>([]);
  protected readonly ejecutando = signal(false);
  protected readonly corrio = signal(false);
  protected readonly anchos = ANCHOS;
  protected readonly ancho = signal(0);
  protected readonly alto = signal(120);
  protected readonly escala = signal(1);
  protected readonly editado = computed(() => this.archivos() !== this.original());

  private readonly original = signal<Archivos>({});
  private readonly hueco = viewChild<ElementRef<HTMLElement>>('hueco');
  private almacen: Record<string, string> = {};
  private dejarDeOir = () => {};
  private espera?: ReturnType<typeof setTimeout>;
  private marco?: HTMLIFrameElement;
  private vuelta = 0;

  constructor() {
    const alSalir = inject(DestroyRef);
    // afterNextRender: cuando el template ya está en la página y existe el hueco para la vista previa.
    afterNextRender(() => {
      this.original.set(this.archivos());
      const hueco = this.hueco()?.nativeElement;
      if (!hueco) return;
      const mirar = new ResizeObserver(() => this.acomodar());
      mirar.observe(hueco);
      alSalir.onDestroy(() => mirar.disconnect());
      // TypeScript se baja recién cuando alguien aprieta "Ejecutar".
      if (!this.hayTs()) this.ejecutar();
    });
    alSalir.onDestroy(() => {
      this.dejarDeOir();
      clearTimeout(this.espera);
      this.marco?.remove();
    });
  }

  protected escribir(texto: string): void {
    this.archivos.update((a) => ({ ...a, [this.actual()]: texto }));
    if (this.hayPrograma()) return;
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.ejecutar(), 250);
  }

  async ejecutar(): Promise<void> {
    const vuelta = ++this.vuelta;
    this.dejarDeOir();
    this.consola.set([]);
    this.errores.set([]);
    this.ejecutando.set(true);
    try {
      let listos = this.archivos();
      if (this.hayTs()) {
        const [r] = await this.compilador.compilar([listos]);
        if (vuelta !== this.vuelta) return;
        this.errores.set(r.errores);
        listos = r.archivos;
      }
      const id = nuevoId();
      const html = armarDocumento(listos, { id, base: this.base(), almacen: this.almacen, compilado: this.hayTs() });
      this.dejarDeOir = escuchar(id, (m) => this.oir(m));
      const nuevo = crearMarco('Vista previa');
      nuevo.srcdoc = html;
      const lugar = this.hueco()?.nativeElement;
      this.marco?.remove();
      this.marco = nuevo;
      lugar?.append(nuevo);
      this.acomodar();
    } catch (e) {
      const texto = e instanceof ErrorDeSintaxis ? e.message : 'No se pudo cargar TypeScript. Revisá la conexión y probá de nuevo.';
      this.consola.set([{ nivel: 'error', texto }]);
      this.ejecutando.set(false);
    }
    this.corrio.set(true);
  }

  private oir(m: Mensaje): void {
    if (m.tipo === 'consola') this.consola.update((c) => [...c, { nivel: m.nivel, texto: m.texto }]);
    if (m.tipo === 'limpiar') this.consola.set([]);
    if (m.tipo === 'almacen') this.almacen = m.datos;
    if (m.tipo === 'alto') this.alto.set(Math.min(520, Math.max(90, m.alto)));
    if (m.tipo === 'listo') this.ejecutando.set(false);
  }

  /** De dónde salen las imágenes de las lecciones. */
  private base(): string {
    return new URL(`contenido/archivos/`, document.baseURI).href;
  }

  protected elegirAncho(px: number): void {
    this.ancho.set(px);
    this.acomodar();
  }

  /** Para ver la página como en otra pantalla se la dibuja con ese ancho y se la achica hasta que entre. */
  private acomodar(): void {
    const lugar = this.hueco()?.nativeElement.clientWidth ?? 0;
    if (!this.marco || !lugar) return;
    const px = this.ancho();
    const escala = px > lugar ? lugar / px : 1;
    this.escala.set(escala);
    this.marco.style.width = px ? `${px}px` : '100%';
    this.marco.style.height = `${100 / escala}%`;
    this.marco.style.transform = escala < 1 ? `scale(${escala})` : '';
  }

  protected restaurar(): void {
    this.archivos.set(this.original());
    this.almacen = {};
    this.ejecutar();
  }

  protected alTeclear(evento: KeyboardEvent): void {
    alTeclearEnEditor(evento, (texto) => this.escribir(texto), () => this.ejecutar());
  }

  protected lineas(texto: string): number {
    return Math.min(24, Math.max(4, texto.split('\n').length + 1));
  }

  /** Flechas entre pestañas, como espera quien usa teclado. */
  protected moverPestana(evento: KeyboardEvent): void {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
    if (!paso) return;
    evento.preventDefault();
    const n = this.nombres();
    const nueva = n[(n.indexOf(this.actual()) + paso + n.length) % n.length];
    this.actual.set(nueva);
    const lista = (evento.currentTarget as HTMLElement).children;
    (lista[n.indexOf(nueva)] as HTMLElement).focus();
  }
}
