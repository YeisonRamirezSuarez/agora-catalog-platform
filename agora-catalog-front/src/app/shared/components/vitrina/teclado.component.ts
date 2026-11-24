import {AfterViewInit, Component, computed, ElementRef, HostListener, input, OnDestroy, OnInit, output, signal, viewChild} from '@angular/core';

/** Teclado grande para escribir la cantidad de un producto. `validar` devuelve el error o vacío. */
@Component({
  selector: 'app-teclado',
  template: `
    <div class="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 sm:items-center" (click)="$event.target === $event.currentTarget ? cerrar.emit() : null">
      <form class="hoja-noche sm:rounded-3xl" role="dialog" aria-modal="true" [attr.aria-label]="'Cantidad de ' + nombre()" (submit)="$event.preventDefault(); listo()">
        <p class="text-center font-display text-2xl font-semibold leading-tight text-white">{{ nombre() }}</p>
        @if (detalle()) { <p class="mt-1 text-center text-night-muted">{{ detalle() }}</p> }
        <div class="mt-3 flex items-center justify-center gap-4">
          <button type="button" class="btn btn-noche size-14 shrink-0 rounded-full p-0 text-2xl" aria-label="Restar uno" (click)="sumar(-1)">−</button>
          <input #campo class="w-40 min-w-0 rounded-2xl bg-transparent text-center font-display text-6xl font-semibold tabular-nums text-white caret-white outline-none focus-visible:ring-2 focus-visible:ring-[#8A7F72]"
                 inputmode="none" autocomplete="off" [attr.aria-label]="'Cantidad de ' + nombre()" [value]="texto()" (input)="texto.set($any($event.target).value)">
          <button type="button" class="btn btn-noche size-14 shrink-0 rounded-full p-0 text-2xl" aria-label="Sumar uno" (click)="sumar(1)">+</button>
        </div>
        <p class="mt-1 min-h-6 text-center" [class.text-night-muted]="!error()" [class.text-[#FFB4A6]]="error()" aria-live="polite">{{ error() || unidad() }}</p>
        <div class="teclas mt-3">
          @for (n of [1, 2, 3, 4, 5, 6, 7, 8, 9]; track n) { <button type="button" (click)="poner('' + n)">{{ n }}</button> }
          @if (fraccion()) { <button type="button" aria-label="Coma" (click)="poner(',')">,</button> } @else { <span></span> }
          <button type="button" (click)="poner('0')">0</button>
          <button type="button" aria-label="Borrar" class="grid place-items-center" (click)="borrar()">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2ZM18 9l-6 6M12 9l6 6"/></svg>
          </button>
        </div>
        <button class="btn btn-luz mt-4 min-h-14 w-full rounded-2xl text-lg" [disabled]="ocupado() || !!error()">{{ ocupado() ? 'Guardando…' : boton() }}</button>
        <div class="mt-2 flex items-center justify-between">
          <button type="button" class="link-noche min-h-11 px-2" (click)="cerrar.emit()">Cancelar</button>
          @if (textoQuitar()) { <button type="button" class="min-h-11 px-2 font-semibold text-[#FFB4A6] underline underline-offset-[3px]" [disabled]="ocupado()" (click)="quitar.emit()">{{ textoQuitar() }}</button> }
        </div>
      </form>
    </div>
  `
})
export class TecladoComponent implements OnInit, AfterViewInit, OnDestroy {

  readonly nombre = input.required<string>();
  readonly detalle = input('');
  readonly unidad = input('');
  readonly inicial = input('');
  readonly fraccion = input(false);
  readonly boton = input('Agregar');
  /** Texto del botón de quitar; vacío: no se muestra. */
  readonly textoQuitar = input('');
  readonly ocupado = input(false);
  /** Error que llega al guardar (del servidor). */
  readonly fallo = input('');
  readonly validar = input<(texto: string) => string>(() => '');
  readonly aceptar = output<string>();
  readonly quitar = output<void>();
  readonly cerrar = output<void>();

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  readonly texto = signal('');
  readonly error = computed(() => (this.texto() ? this.validar()(this.texto()) : '') || this.fallo());
  /** La primera tecla reemplaza lo que había, como en una calculadora. */
  private nuevo = true;
  private readonly antes = document.activeElement as HTMLElement | null;

  ngOnInit(): void {
    this.texto.set(this.inicial());
  }

  ngAfterViewInit(): void {
    this.campo().nativeElement.focus();
    this.campo().nativeElement.select();
  }

  ngOnDestroy(): void {
    this.antes?.focus();
  }

  poner(c: string): void {
    const t = this.nuevo ? '' : this.texto();
    this.nuevo = false;
    if (c === ',' && t.includes(',')) return;
    this.texto.set(c === ',' && !t ? '0,' : (t + c).slice(0, 8));
  }

  borrar(): void {
    this.nuevo = false;
    this.texto.update(t => t.slice(0, -1));
  }

  sumar(d: number): void {
    const n = Math.max(0, Math.round(((Number(this.texto().replace(',', '.')) || 0) + d) * 1000) / 1000);
    this.nuevo = true;
    this.texto.set(String(n).replace('.', ','));
  }

  listo(): void {
    if (this.ocupado() || this.error()) return;
    this.aceptar.emit(this.texto().replace(/,$/, ''));
  }

  @HostListener('document:keydown.escape')
  alEscape(): void {
    this.cerrar.emit();
  }
}
