import {Component, computed, effect, ElementRef, input, output, signal, untracked, viewChild} from '@angular/core';

/** Una opción del arco: una categoría y cuántos productos tiene. */
export interface OpcionArco {
  id: number;
  nombre: string;
  cuenta?: number;
}

/** Grados de cada gajo cuando la rueda gira: a la vista caben cinco. */
const PASO = 36;

/** Cada arco nombra sus degradados: puede haber más de uno en la página. */
let cuantos = 0;

/** El nombre en una o dos líneas que caben en un gajo. */
export function lineasArco(nombre: string): string[] {
  const corta = (t: string) => t.length > 12 ? t.slice(0, 11).trimEnd() + '…' : t;
  if (nombre.length <= 10 || !nombre.includes(' ')) return [corta(nombre)];
  const palabras = nombre.split(/\s+/);
  let primera = palabras.shift()!;
  while (palabras.length > 1 && (primera + ' ' + palabras[0]).length <= 11) primera += ' ' + palabras.shift();
  return [corta(primera), corta(palabras.join(' '))];
}

/** Un gajo de corona circular centrado hacia arriba. */
function sector(r: number, R: number, grados: number): string {
  const a = (grados / 2 - .7) * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a);
  return `M${-R * x} ${R * y}A${R} ${R} 0 0 1 ${R * x} ${R * y}L${r * x} ${r * y}A${r} ${r} 0 0 0 ${-r * x} ${r * y}Z`;
}

/**
 * El arco de categorías: un semicírculo de gajos que se gira con el dedo (o la rueda del ratón) y se
 * toca. El gajo del centro es el elegido; si caben todos, la rueda se queda quieta.
 */
@Component({
  selector: 'app-arco',
  template: `
    <svg #svg class="arco" [class.girando]="girando()" viewBox="-202 -204 404 204"
         role="radiogroup" [attr.aria-label]="etiqueta()"
         (pointerdown)="bajar($event)" (pointermove)="mover($event)" (pointerup)="soltar()" (pointercancel)="soltar()"
         (wheel)="rueda($event)" (keydown)="tecla($event)">
      <defs>
        <radialGradient [attr.id]="noche" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="192">
          <stop offset=".35" stop-color="#15120D"/><stop offset=".85" stop-color="#2F271F"/><stop offset="1" stop-color="#3A332B"/>
        </radialGradient>
        <radialGradient [attr.id]="oro" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="198">
          <stop offset=".35" stop-color="#E4DACA"/><stop offset="1" stop-color="#FFFDF9"/>
        </radialGradient>
      </defs>
      <circle r="201" fill="#1C1814" stroke="#4A4038"/>
      @for (m of marcas(); track $index) {
        <line [attr.transform]="'rotate(' + m.angulo + ')'" y1="-200" [attr.y2]="m.elegida ? -191 : -195"
              [attr.stroke]="m.elegida ? '#F6F2EA' : '#6B5F50'" [attr.stroke-width]="m.elegida ? 5 : 2"/>
      }
      @for (o of opciones(); track o.id; let i = $index) {
        <g class="gajo" role="radio" [class.elegido]="i === centro()" [attr.aria-checked]="o.id === elegida()"
           [attr.aria-label]="o.cuenta === undefined ? o.nombre : o.nombre + ', ' + o.cuenta" [attr.tabindex]="i === centro() ? 0 : -1"
           [style.transform]="'rotate(' + angulo(i) + 'deg)'" [style.opacity]="visible(i) ? 1 : 0"
           [style.pointer-events]="visible(i) ? null : 'none'" (click)="tocar(i)">
          <path [attr.d]="i === centro() ? gajoElegido() : gajo()" [style.fill]="i === centro() ? 'url(#' + oro + ')' : 'url(#' + noche + ')'"/>
          <g class="rotulo" [style.transform]="'translate(0px, -130px) rotate(' + -angulo(i) + 'deg)'">
            @for (l of lineas(o.nombre); track $index; let j = $index; let n = $count) {
              <text [attr.font-size]="l.length > 9 ? 13 : 15" [attr.y]="(j - (n - 1) / 2) * 17 + (o.cuenta === undefined ? 5 : -3)">{{ l }}</text>
            }
            @if (o.cuenta !== undefined) { <text class="n" [attr.y]="lineas(o.nombre).length * 8.5 + 7">{{ o.cuenta }}</text> }
          </g>
        </g>
      }
      <circle r="64" fill="#1C1814" stroke="#6B5F50"/>
      <image href="assets/images/brand/icon-white.svg" x="-21" y="-50" width="42" height="42"/>
    </svg>
  `
})
export class ArcoComponent {

  readonly opciones = input.required<OpcionArco[]>();
  readonly elegida = input<number>(0);
  readonly etiqueta = input('Categorías');
  readonly elegir = output<number>();
  /** Se tocó un gajo, en vez de girar. */
  readonly tocado = output<void>();
  /** Con seis o más opciones el arco da la vuelta completa. */
  readonly circular = computed(() => this.opciones().length > 5);
  /** Con cinco o menos no gira: se reparten todo el semicírculo. */
  readonly paso = computed(() => this.circular() ? PASO : 180 / Math.max(1, this.opciones().length));

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  /** Posición del arco en gajos; con decimales mientras se gira. */
  readonly pos = signal(0);
  readonly girando = signal(false);
  readonly centro = computed(() => this.ajustar(Math.round(this.pos())));
  /** Una marca por categoría en el borde: dónde va el giro entre todas. */
  readonly marcas = computed(() => !this.circular() ? [] : this.opciones().map((_, i, t) => ({
    angulo: t.length > 1 ? 168 * i / (t.length - 1) - 84 : 0, elegida: i === this.centro()
  })));
  readonly lineas = lineasArco;
  readonly noche = `arco-noche-${++cuantos}`;
  readonly oro = `arco-oro-${cuantos}`;
  readonly gajo = computed(() => sector(66, 188, this.paso()));
  readonly gajoElegido = computed(() => sector(66, 196, this.paso()));

  private inicio: {angulo: number; pos: number} | null = null;
  private arrastro = false;
  private ultimaRueda = 0;

  constructor() {
    effect(() => {
      const i = Math.max(0, this.opciones().findIndex(o => o.id === this.elegida()));
      // Lo elegido desde aquí ya está en el centro: no devuelve la rueda.
      if (i !== untracked(this.centro)) this.pos.set(i);
    });
  }

  angulo(i: number): number {
    const n = this.opciones().length;
    if (!this.circular()) return (i + .5) * this.paso() - 90;
    const d = i - this.pos();
    return (d - Math.round(d / n) * n) * PASO;
  }

  visible(i: number): boolean {
    return !this.circular() || Math.abs(this.angulo(i)) < 92;
  }

  tocar(i: number): void {
    // El clic que llega al soltar un giro no es un toque.
    if (this.arrastro) return;
    this.pos.set(this.circular() ? this.pos() + this.angulo(i) / PASO : i);
    this.emitir();
    this.tocado.emit();
  }

  bajar(e: PointerEvent): void {
    this.inicio = {angulo: this.anguloDe(e), pos: this.pos()};
    this.arrastro = false;
  }

  mover(e: PointerEvent): void {
    if (!this.inicio || !this.circular()) return;
    const giro = ((this.anguloDe(e) - this.inicio.angulo + 540) % 360) - 180;
    if (!this.arrastro && Math.abs(giro) < 5) return;
    if (!this.arrastro) this.svg().nativeElement.setPointerCapture(e.pointerId);
    this.arrastro = true;
    this.girando.set(true);
    const antes = this.centro();
    this.pos.set(this.inicio.pos - giro / PASO);
    if (this.centro() !== antes) navigator.vibrate?.(8);
  }

  soltar(): void {
    this.inicio = null;
    if (!this.arrastro) return;
    this.girando.set(false);
    this.pos.set(Math.round(this.pos()));
    this.emitir();
    // El clic llega después de soltar.
    setTimeout(() => this.arrastro = false);
  }

  rueda(e: WheelEvent): void {
    e.preventDefault();
    if (e.timeStamp - this.ultimaRueda < 160) return;
    this.ultimaRueda = e.timeStamp;
    this.girar(Math.sign(e.deltaY));
  }

  tecla(e: KeyboardEvent): void {
    const delta = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
    if (delta) this.girar(delta);
    else if (e.key === 'Enter' || e.key === ' ') this.emitir();
    else return;
    e.preventDefault();
    setTimeout(() => this.svg().nativeElement.querySelector<SVGGElement>('.gajo.elegido')?.focus());
  }

  private girar(delta: number): void {
    const pos = Math.round(this.pos()) + delta;
    if (!this.circular() && this.ajustar(pos) !== pos) return;
    this.pos.set(pos);
    this.emitir();
  }

  private emitir(): void {
    const o = this.opciones()[this.centro()];
    if (o) this.elegir.emit(o.id);
  }

  private ajustar(i: number): number {
    const n = this.opciones().length;
    return this.circular() ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
  }

  private anguloDe(e: PointerEvent): number {
    const r = this.svg().nativeElement.getBoundingClientRect();
    return Math.atan2(e.clientY - r.bottom, e.clientX - r.left - r.width / 2) * 180 / Math.PI;
  }
}
