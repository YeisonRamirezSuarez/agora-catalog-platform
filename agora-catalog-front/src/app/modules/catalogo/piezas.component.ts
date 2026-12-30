import {afterNextRender, Component, computed, ElementRef, inject, Injector, input, linkedSignal, signal} from '@angular/core';

import {Producto} from './catalogo.models';
import {CatalogoStore} from './catalogo.store';
import {claveDe, cop, msgProducto, UNIDADES} from './catalogo.util';
import {IconoComponent} from './icono.component';

/** Foto del producto, o el ícono de foto si todavía no tiene o no cargó (sin señal, foto borrada). */
@Component({
  selector: 'cat-foto',
  imports: [IconoComponent],
  host: {'[class]': '"ph " + clase()'},
  template: `
    @if (src() && !fallo()) {
      <img [src]="src()" alt="" loading="lazy" decoding="async" style="background-position:center;background-size:cover"
           [style.background-image]="previa() ? 'url(' + previa() + ')' : null" (error)="fallo.set(true)">
    } @else {
      <span class="ph-none"><svg catIcono="photo"></svg></span>
    }
  `
})
export class FotoComponent {
  readonly src = input<string | null>(null);
  /** La miniatura, que el listado ya bajó: se ve al instante mientras llega `src`. */
  readonly previa = input<string | null>(null);
  readonly clase = input('');
  readonly fallo = linkedSignal({source: this.src, computation: () => false});
}

/** Catálogo todavía sin productos (un negocio que recién empieza): el visitante igual puede escribir o pasar. */
@Component({
  selector: 'cat-vacio',
  imports: [IconoComponent],
  host: {class: 'no-hits'},
  template: `
    <b>Estamos preparando el catálogo</b>
    <span>{{ store.hayWhatsapp() ? 'Escríbenos por WhatsApp y te contamos qué hay hoy.' : 'Pasa por el local y te contamos qué hay hoy.' }}</span>
    @if (store.hayWhatsapp()) {
      <button type="button" class="btn" (click)="store.escribir('Hola, vi su catálogo. ¿Qué productos tienen hoy?')"><svg catIcono="wa"></svg>Escribir por WhatsApp</button>
    }
  `
})
export class VacioComponent {
  readonly store = inject(CatalogoStore);
}

/** Precio con unidad y precio anterior tachado; sin precios visibles, "Pregunta el precio". */
@Component({
  selector: 'cat-precio',
  template: `
    @if (!store.precios()) {
      <span [class]="clase() + ' ask'">Pregunta el precio</span>
    } @else {
      <span [class]="clase()">{{ cop(p().precioFinal ?? 0) }}@if (unidad()) {<small> / {{ unidad() }}</small>}@if (p().ofertaVigente) {<s><span class="sr">Antes </span>{{ cop(p().precio ?? 0) }}</s>}</span>
    }
  `,
  host: {style: 'display:contents'}
})
export class PrecioComponent {
  readonly store = inject(CatalogoStore);
  readonly p = input.required<Producto>();
  readonly clase = input('price');
  readonly cop = cop;
  // La unidad es la de la presentación principal: "Media libra" no se vende "/ libra".
  readonly unidad = computed(() => this.p().variante || this.p().unidadVenta === 'UNIDAD' ? '' : UNIDADES[this.p().unidadVenta]);
}

/** Una sola etiqueta, en este orden: Agotado > Promo > Más vendido > Nuevo. Sin «Más vendido» donde todos lo son. */
@Component({
  selector: 'cat-etiqueta',
  template: `
    @if (!p().disponible) {
      <span class="tagb out">Agotado</span>
    } @else if (store.precios() && p().ofertaVigente) {
      <span class="tagb promo">Promo<span class="sr">, {{ p().descuento }}% menos</span></span>
    } @else if (masVendido() && p().destacado) {
      <span class="tagb best">Más vendido</span>
    } @else if (p().nuevo) {
      <span class="tagb new">Nuevo</span>
    }
  `,
  host: {style: 'display:contents'}
})
export class EtiquetaComponent {
  readonly store = inject(CatalogoStore);
  readonly p = input.required<Producto>();
  readonly masVendido = input(true);
}

/** Cantidad antes de agregar al pedido (1 a 99): con − y +, o escrita con el teclado numérico. */
@Component({
  selector: 'cat-cantidad',
  imports: [IconoComponent],
  template: `
    <div [class]="'qty ' + clase()" role="group" aria-label="Cantidad">
      <button type="button" aria-label="Uno menos" [attr.aria-disabled]="n() <= 1" (click)="cambiar(-1)"><svg catIcono="minus"></svg></button>
      <input #campo inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Cantidad" [value]="n()"
             (input)="escribir(campo)" (blur)="campo.value = '' + n()">
      <button type="button" aria-label="Uno más" [attr.aria-disabled]="n() >= 99" (click)="cambiar(1)"><svg catIcono="plus"></svg></button>
    </div>
  `,
  host: {style: 'display:contents'}
})
export class CantidadComponent {
  readonly clase = input('');
  readonly n = signal(1);

  cambiar(d: number): void {
    this.n.update(v => Math.min(99, Math.max(1, v + d)));
  }

  /** Solo dígitos y hasta 99; vacío o en 0 la cantidad no cambia, y al salir del campo vuelve a mostrarla. */
  escribir(campo: HTMLInputElement): void {
    campo.value = campo.value.replace(/\D/g, '').slice(0, 2);
    if (+campo.value >= 1) this.n.set(+campo.value);
  }
}

/** − n + de lo que ya está en el pedido: cambia la cantidad ahí mismo y, con una unidad, el − es la papelera. */
@Component({
  selector: 'cat-en-pedido',
  imports: [IconoComponent],
  template: `
    <div [class]="'qty ' + clase()" role="group" [attr.aria-label]="'Cantidad de ' + nombre() + ' en tu pedido'">
      <button type="button" [attr.aria-label]="n() === 1 ? 'Quitar ' + nombre() + ' del pedido' : 'Uno menos'" (click)="store.setCantidad(clave(), n() - 1)">
        <svg [catIcono]="n() === 1 ? 'trash' : 'minus'"></svg>
      </button>
      <output>{{ n() }} <ng-content /></output>
      <button type="button" aria-label="Uno más" [disabled]="n() >= 99" (click)="store.setCantidad(clave(), n() + 1)"><svg catIcono="plus"></svg></button>
    </div>
  `,
  host: {style: 'display:contents'}
})
export class EnPedidoComponent {
  readonly store = inject(CatalogoStore);
  readonly clave = input.required<string>();
  readonly nombre = input.required<string>();
  readonly clase = input('');
  readonly n = computed(() => this.store.cantidad(this.clave()));
}

/** Tarjeta de producto del inicio y de la página de catálogo. */
@Component({
  selector: 'cat-tarjeta',
  imports: [IconoComponent, FotoComponent, PrecioComponent, EtiquetaComponent, EnPedidoComponent],
  host: {'[class]': '"pc" + (p().disponible ? "" : " out")', role: 'article'},
  template: `
    @if (tieneEtiqueta()) {
      <span class="pc-badge"><cat-etiqueta [p]="p()" [masVendido]="masVendido()" /></span>
    }
    <button type="button" class="heart" [attr.aria-pressed]="store.esFavorito(p().id)"
            [attr.aria-label]="'Guardar ' + p().nombre + ' en favoritos'" (click)="store.toggleFavorito(p().id)">
      <svg catIcono="heart"></svg>
    </button>
    <button type="button" class="pc-hit" (click)="store.hoja.set({tipo: 'producto', id: p().id})">
      <cat-foto [src]="p().imagenThumbUrl ?? p().imagenUrl" />
      <span class="pc-body">
        <span class="pc-name">{{ p().nombre }}</span>
        @if (p().descripcion) { <span class="pc-desc">{{ p().descripcion }}</span> } @else { <span></span> }
        <span class="pc-foot">
          <cat-precio [p]="p()" />
          @if (p().presentacion) { <span class="pres">{{ p().presentacion }}@if (p().presentaciones.length) { y {{ p().presentaciones.length }} más}</span> }
        </span>
      </span>
    </button>
    @if (!store.pedidos()) {
      @if (store.hayWhatsapp() && p().disponible) {
        <div class="buy">
          <a class="btn ask-wa" [href]="store.hrefWhatsapp(msg())" target="_blank" rel="noopener" (click)="preguntar($event)">
            <svg catIcono="wa"></svg>Preguntar
          </a>
        </div>
      }
    } @else if (p().disponible) {
      <div class="buy" (click)="seguirFoco($event)">
        @if (enPedido() && !p().presentaciones.length) {
          <cat-en-pedido [clave]="clave()" [nombre]="p().nombre" clase="paso"><small>en el pedido</small></cat-en-pedido>
        } @else {
          <button type="button" class="add" [attr.aria-label]="'Agregar ' + p().nombre + (p().presentaciones.length ? ': elige la presentación' : ' al pedido')" (click)="agregar()">
            <svg catIcono="cart"></svg>Agregar
          </button>
        }
      </div>
    } @else {
      <div class="buy"><span class="soon">Agotado por ahora</span></div>
    }
  `
})
export class TarjetaComponent {
  readonly store = inject(CatalogoStore);
  readonly p = input.required<Producto>();
  /** En «Nuestros favoritos» del inicio todos son los más vendidos: la etiqueta no dice nada. */
  readonly masVendido = input(true);
  readonly msg = computed(() => msgProducto(this.p()));
  readonly clave = computed(() => claveDe(this.p()));
  readonly enPedido = computed(() => this.store.cantidad(this.clave()));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  readonly tieneEtiqueta = computed(() => {
    const p = this.p();
    return !p.disponible || (this.store.precios() && !!p.ofertaVigente) || (this.masVendido() && p.destacado) || p.nuevo;
  });

  /** Con otras presentaciones se abre su hoja para elegir cuál; si no, se agrega una unidad. */
  agregar(): void {
    if (this.p().presentaciones.length) this.store.hoja.set({tipo: 'producto', id: this.p().id});
    else this.store.agregar(this.p(), 1);
  }

  /** «Agregar» y − n + se reemplazan: con teclado (un clic sin puntero) el foco pasa al botón que queda en su lugar. */
  seguirFoco(e: MouseEvent): void {
    if (e.detail) return;
    afterNextRender(() => {
      if (document.activeElement === document.body) this.host.nativeElement.querySelector<HTMLElement>('.buy button:last-child')?.focus();
    }, {injector: this.injector});
  }

  /** Con varios números, primero se elige a cuál escribir. */
  preguntar(e: Event): void {
    if (this.store.whatsapps().length > 1) {
      e.preventDefault();
      this.store.escribir(this.msg());
    }
  }
}
