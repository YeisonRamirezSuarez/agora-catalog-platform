import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, input, output} from '@angular/core';

import {cop, UnidadVenta} from '../admin.service';
import {abrevUnidad} from './ruta.service';

/** Lo que una ficha necesita saber de un producto en una de sus presentaciones. */
export interface ItemFicha {
  productoId: number;
  codigo: string;
  nombre: string;
  presentacion: string | null;
  /** Cómo se llama la presentación, si no es `presentacion`. */
  etiqueta?: string | null;
  unidadVenta: UnidadVenta;
  precio: number;
  imagenThumbUrl: string | null;
}

/** Los productos que se llaman igual van en una sola ficha, con sus presentaciones para escoger. */
export function familias<T extends {nombre: string}>(items: T[]): T[][] {
  const grupos = new Map<string, T[]>();
  for (const s of items) {
    const k = s.nombre.trim().toLowerCase();
    grupos.set(k, [...grupos.get(k) ?? [], s]);
  }
  return [...grupos.values()];
}

/** El nombre de cada presentación; si dos quedan iguales, las distingue el código. */
export function etiquetas(items: Pick<ItemFicha, 'codigo' | 'presentacion' | 'etiqueta' | 'unidadVenta'>[]): string[] {
  const nombres = items.map(s => s.etiqueta || s.presentacion || 'Por ' + abrevUnidad(s.unidadVenta, null));
  return nombres.map((n, i) => nombres.indexOf(n) !== nombres.lastIndexOf(n) && items[i].codigo ? `${n} · ${items[i].codigo}` : n);
}

/**
 * Un producto para vender: la foto, el nombre y lo que se pide. Si viene en varias presentaciones, cada
 * una es un renglón con su precio y su propia cantidad: no hay que elegir primero y sumar después. Con
 * `accion`, en vez de sumar y restar lleva un botón con ese texto que abre el teclado.
 */
@Component({
  selector: 'app-ficha-venta',
  imports: [NgTemplateOutlet],
  host: {class: 'ficha', '[class.varias]': 'items().length > 1'},
  template: `
    <ng-template #cuanto let-s>
      @if (accion()) {
        <button type="button" class="opcion !min-h-10 shrink-0 font-semibold !text-ink" [attr.aria-label]="accion() + ' ' + completo(s)" (click)="escribir.emit(s)">{{ accion() }}</button>
      } @else if (puesto()(s); as n) {
        <span class="flex shrink-0 items-center">
          <button type="button" class="paso" [attr.aria-label]="'Quitar uno de ' + completo(s)" (click)="sumar.emit({item: s, delta: -1})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg></button>
          <button type="button" class="min-h-10 min-w-7 px-0.5 text-[17px] font-bold tabular-nums" [attr.aria-label]="'Cantidad de ' + completo(s) + ': ' + n" (click)="escribir.emit(s)">{{ n }}</button>
          <button type="button" class="paso lleno" [attr.aria-label]="'Sumar uno de ' + completo(s)" (click)="sumar.emit({item: s, delta: 1})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
        </span>
      } @else {
        <button type="button" class="paso" [attr.aria-label]="'Sumar uno de ' + completo(s)" (click)="sumar.emit({item: s, delta: 1})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
      }
    </ng-template>
    <ng-template #imagen let-s>
      @if (s.imagenThumbUrl) { <img [src]="s.imagenThumbUrl" alt="" loading="lazy" draggable="false"> }
      @else { <span aria-hidden="true">{{ s.nombre.charAt(0) }}</span> }
    </ng-template>

    @if (items().length > 1) {
      <div class="foto"><ng-container [ngTemplateOutlet]="imagen" [ngTemplateOutletContext]="{$implicit: conFoto()}" /></div>
      <div class="datos">
        <h3 class="line-clamp-2 text-[17px] font-semibold leading-tight">{{ items()[0].nombre }}</h3>
        <ul class="renglones" [attr.aria-label]="'Presentaciones de ' + items()[0].nombre">
          @for (s of items(); track s.productoId + '|' + s.presentacion; let i = $index) {
            <li [class.lleva]="!accion() && puesto()(s)">
              <span class="min-w-0 flex-1 leading-tight">
                <span class="block text-[15px]">{{ nombres()[i] }}</span>
                <span class="flex flex-wrap items-baseline gap-x-2">
                  <b class="text-[16px] tabular-nums">{{ cop(s.precio) }}</b>
                  @if (error()(s)) { <span class="text-sm font-medium text-danger" role="alert">{{ error()(s) }}</span> }
                  @else if (nota()(s) && (accion() || !puesto()(s))) { <span class="text-sm text-muted">{{ nota()(s) }}</span> }
                </span>
              </span>
              <ng-container [ngTemplateOutlet]="cuanto" [ngTemplateOutletContext]="{$implicit: s}" />
            </li>
          }
        </ul>
      </div>
    } @else if (items()[0]; as s) {
      <button type="button" class="foto" [attr.aria-label]="(accion() || 'Agregar') + ' ' + completo(s)" (click)="accion() ? escribir.emit(s) : sumar.emit({item: s, delta: 1})">
        <ng-container [ngTemplateOutlet]="imagen" [ngTemplateOutletContext]="{$implicit: s}" />
      </button>
      <div class="datos">
        <h3 class="line-clamp-2 text-[17px] font-semibold leading-tight">{{ s.nombre }}</h3>
        @if (s.etiqueta || s.presentacion) { <p class="text-sm text-muted">{{ s.etiqueta || s.presentacion }}</p> }
        <div class="mt-auto flex min-h-12 items-center justify-between gap-1.5">
          <p class="min-w-0 leading-tight">
            <span class="block text-[17px] font-bold tabular-nums">{{ cop(s.precio) }}</span>
            @if (error()(s)) { <span class="block text-sm font-medium text-danger" role="alert">{{ error()(s) }}</span> }
            @else if (nota()(s)) { <span class="block truncate text-sm text-muted">{{ nota()(s) }}</span> }
          </p>
          <ng-container [ngTemplateOutlet]="cuanto" [ngTemplateOutletContext]="{$implicit: s}" />
        </div>
      </div>
    }
  `
})
export class FichaVentaComponent<T extends ItemFicha> {

  readonly items = input.required<T[]>();
  /** Lo que ya lleva el pedido, el dato bajo el precio y el error de cada producto. */
  readonly puesto = input.required<(s: T) => string>();
  readonly nota = input.required<(s: T) => string>();
  readonly error = input<(s: T) => string>(() => '');
  readonly accion = input('');
  readonly sumar = output<{item: T; delta: number}>();
  readonly escribir = output<T>();

  readonly nombres = computed(() => etiquetas(this.items()));
  readonly conFoto = computed(() => this.items().find(s => s.imagenThumbUrl) ?? this.items()[0]);
  readonly cop = cop;

  completo(s: T): string {
    return s.nombre + (this.items().length > 1 ? ', ' + this.nombres()[this.items().indexOf(s)] : '');
  }
}
