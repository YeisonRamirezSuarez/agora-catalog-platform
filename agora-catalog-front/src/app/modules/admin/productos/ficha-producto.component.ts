import {Component, computed, input, output, signal} from '@angular/core';
import {RouterLink} from '@angular/router';

import {cop, Producto} from '../admin.service';
import {etiquetas} from '../ruta/ficha-venta.component';

/** Un producto del catálogo: los que se llaman igual van juntos y se escoge cuál cambiar. */
@Component({
  selector: 'app-ficha-producto',
  imports: [RouterLink],
  host: {class: 'ficha'},
  template: `
    @for (p of [actual()]; track p.id) {
      <a class="foto" tabindex="-1" aria-hidden="true" [routerLink]="['/admin/productos', p.id]">
        @if (p.imagenThumbUrl) { <img [src]="p.imagenThumbUrl" alt="" loading="lazy" [class.grayscale]="!p.disponible" [class.opacity-50]="!p.disponible"> }
        @else { <span [class.opacity-50]="!p.disponible">{{ p.nombre.charAt(0) }}</span> }
        @if (!p.disponible) { <b class="agotado">{{ p.imagenUrl ? 'Agotado' : 'Sin foto' }}</b> }
      </a>
      <div class="flex flex-1 flex-col gap-2 pt-3">
        <h3 class="line-clamp-2 text-[17px] font-semibold leading-tight">{{ p.nombre }}</h3>
        @if (items().length > 1) {
          <div class="flex flex-wrap gap-1.5" role="group" [attr.aria-label]="'Presentaciones de ' + p.nombre">
            @for (v of items(); track v.id; let i = $index) {
              <button type="button" class="opcion" [class.activa]="i === indice()" [class.line-through]="!v.disponible" [attr.aria-pressed]="i === indice()" (click)="elegida.set(i)">{{ nombres()[i] }}@if (nuevo()(v) !== null) {<b aria-label="precio sin guardar">•</b>}</button>
            }
          </div>
        }
        <p class="mt-auto flex items-center justify-between gap-2">
          <span class="min-w-0 truncate text-sm text-muted"><span class="font-mono">{{ p.codigo }}</span>@if (items().length === 1 && p.presentacion) { · {{ p.presentacion }} }</span>
          <a class="btn-link -my-2 inline-flex min-h-11 shrink-0 items-center" [routerLink]="['/admin/productos', p.id]" [attr.aria-label]="'Editar ' + completo()">Editar</a>
        </p>
        @if (p.precioOferta !== null) {
          <span class="badge self-start" [class]="p.ofertaVigente ? 'bg-ok-soft text-ok-ink' : 'bg-wash text-muted'">Oferta {{ cop(p.precioOferta) }}</span>
        }
        <div class="flex items-center gap-x-3 gap-y-1 lg:flex-col lg:items-stretch">
          <label class="flex min-w-0 flex-1 items-center gap-1.5 lg:flex-none">
            <span class="text-lg font-semibold text-muted" aria-hidden="true">$</span>
            <input class="input min-h-11 min-w-0 flex-1 px-3 text-[17px] font-bold tabular-nums" inputmode="numeric" [attr.aria-label]="'Precio de ' + completo()"
                   [class.!border-ink]="nuevo()(p) !== null" [value]="texto()(p)" (input)="precio.emit({producto: p, campo: $any($event.target)})">
          </label>
          <label class="inline-flex min-h-11 shrink-0 items-center gap-2 text-[15px] font-medium">
            <input type="checkbox" class="switch shrink-0" role="switch" [checked]="p.disponible" [disabled]="!p.disponible && !p.imagenUrl" [attr.title]="!p.disponible && !p.imagenUrl ? 'Súbele una foto para activarlo' : null" [attr.aria-label]="completo() + ' disponible'" (change)="disponible.emit({producto: p, evento: $event})">
            <span class="max-lg:sr-only">{{ p.disponible ? 'Disponible' : p.imagenUrl ? 'Agotado' : 'Sin foto' }}</span>
          </label>
        </div>
      </div>
    }
  `
})
export class FichaProductoComponent {

  readonly items = input.required<Producto[]>();
  /** El precio cambiado y todavía sin guardar, si lo hay. */
  readonly nuevo = input.required<(p: Producto) => number | null>();
  /** Lo que se lee en el campo del precio. */
  readonly texto = input.required<(p: Producto) => string>();
  readonly precio = output<{producto: Producto; campo: HTMLInputElement}>();
  readonly disponible = output<{producto: Producto; evento: Event}>();

  readonly elegida = signal(0);
  readonly indice = computed(() => Math.min(this.elegida(), this.items().length - 1));
  readonly actual = computed(() => this.items()[this.indice()]);
  readonly nombres = computed(() => etiquetas(this.items()));
  readonly completo = computed(() => this.actual().nombre + (this.items().length > 1 ? ', ' + this.nombres()[this.indice()] : ''));
  readonly cop = cop;
}
