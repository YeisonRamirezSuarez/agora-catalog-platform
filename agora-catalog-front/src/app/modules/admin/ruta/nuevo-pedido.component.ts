import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {debounceTime, Subject, switchMap} from 'rxjs';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {ArcoComponent, OpcionArco} from '@app/shared/components/vitrina/arco.component';
import {ConsolaComponent} from '@app/shared/components/vitrina/consola.component';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {PiezaComponent} from '@app/shared/components/vitrina/pieza.component';
import {TecladoComponent} from '@app/shared/components/vitrina/teclado.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {NegocioService} from '@app/core/services/negocio.service';
import {ADMIN_LINKS, cop} from '../admin.service';
import {familias, FichaVentaComponent} from './ficha-venta.component';
import {
  abrevUnidad, cantidad, Carro, CarroDetalle, enlaceWhatsapp, FRACCIONABLES, leerCantidad, numeroPedido, Repisa, repisas, RutaService,
  StockItem, telefonoValido, textoComprobante
} from './ruta.service';

/** Una línea del pedido que se está armando. */
interface Linea {
  item: StockItem;
  clave: string;
  cantidad: number | null;
  texto: string;
  precio: number;
  subtotal: number;
  error: string;
}

const ULTIMO_CARRO = 'agora.pedido.carro';
const ENVIAR_WHATSAPP = 'agora.pedido.whatsapp';

/**
 * Venderle a una tienda desde un carro: se elige el carro, se escribe el nombre de la tienda (solo
 * queda en el pedido), se marcan las cantidades de lo que hay en el carro y se confirma; si se marca,
 * el comprobante sale por WhatsApp al número que se escriba (o al contacto que se escoja en WhatsApp).
 */
@Component({
  selector: 'app-nuevo-pedido',
  imports: [NgTemplateOutlet, PanelShellComponent, FichaVentaComponent, ArcoComponent, ConsolaComponent, MarcaAguaComponent, PiezaComponent, TecladoComponent, FormsModule, RouterLink],
  template: `
    <app-panel-shell vitrina consola ancho [subtitle]="empresa()" [links]="links">
      <ng-template #laTienda>
              <div class="relative grid content-start gap-1">
                <label for="p-tienda" class="font-semibold text-ink-soft">¿A qué tienda le vendes?</label>
                <input class="w-full border-0 border-b-2 border-line-strong bg-transparent px-0 py-1 font-display text-[26px] font-semibold leading-tight text-ink placeholder:text-faint focus:border-ink focus:outline-none focus:ring-0"
                       id="p-tienda" autocomplete="off" maxlength="80" placeholder="Nombre de la tienda"
                       [value]="tiendaTexto()" (input)="escribirTienda($any($event.target).value)"
                       (focus)="mostrarSugerencias.set(true)" (blur)="ocultarSugerencias()">
                @if (mostrarSugerencias() && sugerencias().length) {
                  <ul class="card absolute inset-x-0 top-full z-20 mt-1 grid gap-0.5 p-1 shadow-2xl" aria-label="Tiendas de pedidos anteriores">
                    @for (t of sugerencias(); track t) {
                      <li>
                        <button type="button" class="min-h-12 w-full rounded-lg px-3 py-2 text-left text-base font-semibold hover:bg-wash" (mousedown)="elegirTienda(t)">{{ t }}</button>
                      </li>
                    }
                  </ul>
                }
              </div>
      </ng-template>
      <ng-template #elCarro>
              <select class="input" id="p-carro" [value]="carroId() ?? ''" [disabled]="!!editandoId()" (change)="elegirCarro(+$any($event.target).value)">
                  @if (!carroId()) { <option value="">Elige el carro</option> }
                  @for (c of carros(); track c.id) {
                    <option [value]="c.id" [selected]="c.id === carroId()">{{ c.nombre }}{{ c.productos ? '' : ' (vacío)' }}</option>
                  }
                </select>      </ng-template>
      <ng-template #losCarros>
        <div class="grid auto-rows-fr gap-3 sm:grid-cols-2">
          @for (c of carros(); track c.id) {
            <button type="button" class="cuadro sin-foto carro-fila lg:min-h-[260px]" (click)="elegirCarro(c.id)">
              <span class="inicial-cuadro" aria-hidden="true">{{ c.nombre.charAt(c.nombre.lastIndexOf(' ') + 1).toUpperCase() }}</span>
              <span class="rotulo-cuadro text-left">
                <span class="titulo-cuadro">{{ c.nombre }}</span>
                <span class="pie-cuadro"><span>{{ !c.productos ? 'Vacío' : c.productos === 1 ? '1 producto' : c.productos + ' productos' }}</span>@if (c.productos) { <b>{{ cop(c.valor) }}</b> }</span>
              </span>
            </button>
          }
        </div>
      </ng-template>

      @if (!cargandoCarros() && !carros().length) {
        <div class="mx-auto max-w-2xl lg:py-10">
          <h1 class="page-title text-white">Nuevo pedido</h1>
          @if (error()) { <p class="alert-error mt-4" role="alert">{{ error() }}</p> }
          <div class="grid min-h-[56dvh] content-center justify-items-center gap-6">
            <app-marca-agua class="noche" texto="Crea un carro y llénalo para vender" />
            <a class="btn btn-luz min-h-14 px-8 text-lg" routerLink="/admin/carros">Ir a Carros</a>
          </div>
        </div>
      } @else if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="Pedido">
            @if (editandoId()) {
              <a class="link-noche inline-flex min-h-11 items-center text-sm" [routerLink]="['/admin/pedidos', editandoId()]">← Volver al comprobante</a>
              <h1 class="font-display text-2xl font-semibold text-white">Editar pedido {{ numeroOriginal() }}</h1>
              <p class="mb-4 text-sm text-night-muted">Lo que quites vuelve al carro y lo que agregues se descuenta.</p>
            } @else { <h1 class="sr-only">Nuevo pedido</h1> }
            <div class="en-noche grid gap-3">
              <ng-container [ngTemplateOutlet]="laTienda" />
              <div class="flex items-center gap-3"><label for="p-carro" class="shrink-0 text-night-muted">Sale del carro</label><ng-container [ngTemplateOutlet]="elCarro" /></div>
            </div>
            @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }

            @if (carro() && items().length) {
              <p class="mb-2 mt-5 font-semibold text-white">Elige la categoría</p>
              <app-arco [opciones]="opciones()" [elegida]="categoria()" (elegir)="elegirCategoria($event)" />
              <section class="cesta" aria-label="Tu pedido">
                <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                  <span class="font-display text-xl font-semibold">Tu pedido</span>
                  @if (lineas().length) { <span class="text-sm text-muted">{{ lineas().length === 1 ? '1 producto' : lineas().length + ' productos' }}</span> }
                </p>
                @if (lineas().length) {
                <ul class="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                  @for (l of lineas(); track l.clave) {
                    <li class="grid grid-cols-[1fr_auto] items-center gap-x-3 py-1.5">
                      <span class="min-w-0">
                        <span class="block truncate font-semibold">{{ l.item.nombre }}</span>
                        <button type="button" class="btn-link min-h-8 text-left text-sm" [attr.aria-label]="'Cambiar cantidad de ' + l.item.nombre + ' ' + (l.item.etiqueta ?? l.item.presentacion ?? '')" (click)="tecleando.set(l.item)">{{ l.texto }} {{ abrev(l.item) }}@if (l.item.etiqueta ?? l.item.presentacion; as e) { · {{ e }} } × {{ cop(l.precio) }}</button>
                      </span>
                      <span class="font-semibold tabular-nums">{{ cop(l.subtotal) }}</span>
                    </li>
                  }
                </ul>
                } @else {
                  <app-marca-agua texto="Agrega productos a tu pedido" />
                }
                <button type="button" class="btn btn-dark mt-3 min-h-14 w-full shrink-0 justify-between rounded-xl px-5 text-lg" [disabled]="!lineas().length" (click)="revisar()"><span>Revisar pedido</span><span class="tabular-nums">{{ cop(total()) }}</span></button>
              </section>
            }
          </aside>

          <div class="mesa" id="repisas">
            @if (carro(); as c) {
              @if (items().length) {
                <div class="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 py-5">
                  <h2 class="font-display text-3xl font-semibold">{{ titulo() }}</h2>
                  <input class="input min-h-12 w-full max-w-sm rounded-full px-5" type="search" [placeholder]="'Buscar entre ' + items().length + (items().length === 1 ? ' producto' : ' productos')" aria-label="Buscar en el carro"
                         [value]="filtro()" (input)="filtro.set($any($event.target).value)">
                </div>
              }
              @for (r of mostradas(); track r.id) {
                <section class="mb-10" [attr.aria-label]="r.nombre">
                  @if (mostradas().length > 1) { <h3 class="mb-4 font-display text-xl font-semibold">{{ r.nombre }}</h3> }
                  <div class="fichas venta">
                    @for (f of familias(r.items); track clave(f[0])) {
                      <app-ficha-venta [items]="f" [puesto]="puesto" [nota]="hay" [error]="falla" (sumar)="sumar($event.item, $event.delta)" (escribir)="tecleando.set($event)" />
                    }
                  </div>
                </section>
              } @empty {
                <div class="grid justify-items-center gap-6 py-24">
                  <app-marca-agua [icono]="items().length ? 'etiqueta' : 'canasta'" [texto]="items().length ? 'Nada coincide con «' + filtro() + '»' : 'Llena ' + c.nombre + ' para vender'" />
                  @if (!items().length) { <a class="btn btn-dark min-h-14 rounded-xl px-8 text-lg" [routerLink]="['/admin/carros', c.id]">Agregar productos</a> }
                </div>
              }
              @if (siguiente(); as sig) {
                <button type="button" class="btn min-h-12 px-6" (click)="elegirCategoria(sig.id)">Seguir con {{ sig.nombre }}</button>
              }
            } @else if (carroId()) { <p class="py-14 text-center text-muted">Cargando…</p> }
            @else {
              <h2 class="py-6 font-display text-3xl font-semibold">¿Con qué carro sales?</h2>
              <ng-container [ngTemplateOutlet]="losCarros" />
              <app-marca-agua class="mt-6" icono="calle" texto="Elige y sal a vender" />
            }
          </div>
        </div>
      } @else {
          @if (editandoId()) {
            <a class="link-noche -mt-2 inline-flex min-h-11 items-center text-sm" [routerLink]="['/admin/pedidos', editandoId()]">← Volver al comprobante</a>
            <h1 class="page-title text-white">Editar pedido {{ numeroOriginal() }}</h1>
            <p class="mt-1 max-w-2xl text-night-muted">Al guardar, lo que quites vuelve al carro y lo que agregues se descuenta.</p>
          } @else { <h1 class="sr-only">Nuevo pedido</h1> }
          @if (error()) { <p class="alert-error my-4" role="alert">{{ error() }}</p> }
          <div class="papel grid gap-x-4 gap-y-3 sm:mt-4 sm:grid-cols-[1fr_220px]" [class.mt-4]="editandoId()">
            <ng-container [ngTemplateOutlet]="laTienda" />
            <div class="flex items-center gap-3 sm:grid sm:content-start sm:gap-1"><label for="p-carro" class="shrink-0 font-semibold text-ink-soft">Sale del carro</label><ng-container [ngTemplateOutlet]="elCarro" /></div>
          </div>
            @if (carro(); as c) {
              @if (items().length) {
                <div class="sticky top-14 z-20 -mx-4 bg-[#1A1611] px-4 py-3 sm:-mx-8 sm:px-8">
                  <input class="input min-h-12 rounded-full px-5" type="search" [placeholder]="'Buscar entre ' + items().length + (items().length === 1 ? ' producto' : ' productos')" aria-label="Buscar en el carro"
                         [value]="filtro()" (input)="filtro.set($any($event.target).value)">
                </div>
              }

              <div id="repisas" class="scroll-mt-32">
                @for (r of mostradas(); track r.id) {
                  <section class="mt-5" [attr.aria-label]="r.nombre">
                    <div class="mb-3 flex items-baseline justify-between gap-3">
                      <h2 class="font-display text-2xl font-semibold text-white">{{ r.nombre }} <span class="font-sans text-base font-normal text-night-muted">{{ r.items.length }}</span></h2>
                      @if (enRieles() && r.items.length > 2) {
                        <button type="button" class="link-noche min-h-11 text-sm" (click)="elegirCategoria(r.id)">Ver todos</button>
                      }
                    </div>
                    <div [class]="enRieles() ? 'riel' : 'repisas'">
                      @for (f of familias(r.items); track clave(f[0])) {
                        @if (f.length > 1) {
                          <app-ficha-venta [items]="f" [puesto]="puesto" [nota]="hay" [error]="falla" (sumar)="sumar($event.item, $event.delta)" (escribir)="tecleando.set($event)" />
                        } @else if (f[0]; as s) {
                        <app-pieza [nombre]="s.nombre" [detalle]="s.etiqueta ?? s.presentacion" [foto]="s.imagenThumbUrl" [precio]="cop(s.precio)"
                                   [nota]="(editandoId() ? 'Hasta ' : 'Quedan ') + cant(disponible(s)) + ' ' + abrev(s)" [puesto]="texto(s)" [error]="errorDe(s)"
                                   (tocar)="sumar(s, 1)" (sumar)="sumar(s, $event)" (escribir)="tecleando.set(s)" />
                        }
                      }
                    </div>
                  </section>
                } @empty {
                  <div class="grid min-h-[40dvh] content-center justify-items-center gap-6">
                    <app-marca-agua class="noche" [icono]="items().length ? 'etiqueta' : 'canasta'" [texto]="items().length ? 'Nada coincide con «' + filtro() + '»' : 'Llena ' + c.nombre + ' para vender'" />
                    @if (!items().length) { <a class="btn btn-luz min-h-14 px-8 text-lg" [routerLink]="['/admin/carros', c.id]">Agregar productos</a> }
                  </div>
                }
                @if (siguiente(); as sig) {
                  <button type="button" class="btn btn-noche mt-8 min-h-14 w-full rounded-2xl text-lg" (click)="elegirCategoria(sig.id)">Seguir con {{ sig.nombre }}</button>
                }
              </div>
            } @else if (!carroId()) {
              <h2 class="mb-3 mt-6 font-display text-2xl font-semibold text-white">¿Con qué carro sales?</h2>
              <ng-container [ngTemplateOutlet]="losCarros" />
            }
      }

      @if (carro() && !escritorio()) {
        <app-consola [opciones]="opciones()" [elegida]="categoria()" (elegir)="elegirCategoria($event)">
          <span izq class="block leading-tight">
            <span class="block truncate text-xl font-bold tabular-nums text-white">{{ cop(total()) }}</span>
            <span class="block text-sm text-night-muted">{{ lineas().length === 1 ? '1 producto' : lineas().length + ' productos' }}</span>
          </span>
          <button der type="button" class="btn btn-luz min-h-12 w-full max-w-[130px] px-2" [disabled]="!lineas().length" (click)="revisar()">Revisar</button>
        </app-consola>
      }

      @if (tecleando(); as s) {
        <app-teclado [nombre]="s.nombre" [detalle]="(s.etiqueta ?? s.presentacion ? (s.etiqueta ?? s.presentacion) + ' · ' : '') + cop(s.precio)" [unidad]="'Hay ' + cant(disponible(s)) + ' ' + abrev(s)"
                     [inicial]="texto(s)" [fraccion]="fraccion(s)" [validar]="validarTexto" boton="Listo" textoQuitar="Quitar del pedido"
                     (aceptar)="escribir(s, $event); tecleando.set(null)" (quitar)="escribir(s, ''); tecleando.set(null)" (cerrar)="tecleando.set(null)" />
      }

      @if (revisando()) {
        <div class="sombra-tiquete fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-2 pb-2 pt-6 sm:items-center" (click)="$event.target === $event.currentTarget ? revisando.set(false) : null">
          <form class="tiquete flex max-h-full w-full max-w-xl flex-col gap-4 overflow-y-auto [&>*]:shrink-0 sm:px-8"
                role="dialog" aria-modal="true" aria-label="Revisar pedido" (ngSubmit)="confirmar()">
            <div class="border-b-2 border-dashed border-line-strong pb-3 text-center">
              <h2 class="font-display text-3xl font-semibold leading-tight">{{ tiendaTexto().trim() }}</h2>
              <p class="mt-1 text-sm text-muted">Desde {{ carro()?.nombre }}. Cambia el precio de una línea si a esta tienda le cobras distinto.</p>
            </div>
            @if (errorConfirmar()) { <p class="alert-error" role="alert">{{ errorConfirmar() }}</p> }

            <ul class="grid divide-y divide-line">
              @for (l of lineas(); track l.clave) {
                <li class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2.5">
                  <span class="min-w-0">
                    <span class="block font-semibold leading-tight">{{ l.item.nombre }}</span>
                    <span class="block text-sm text-muted">{{ cant(l.cantidad ?? 0) }} {{ abrev(l.item) }}@if (l.item.etiqueta ?? l.item.presentacion; as e) { · {{ e }}}</span>
                  </span>
                  <span class="text-right text-lg font-semibold tabular-nums">{{ cop(l.subtotal) }}</span>
                  <label class="col-span-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                    Precio c/u
                    <input class="input w-32 text-right tabular-nums" inputmode="numeric"
                           [attr.aria-label]="'Precio de ' + l.item.nombre" [class.border-ink]="l.precio !== l.item.precio"
                           [value]="miles(l.precio)" (input)="cambiarPrecio(l, $any($event.target).value)">
                    @if (l.precio !== l.item.precio) {
                      <button type="button" class="btn-link min-h-11 text-sm" (click)="cambiarPrecio(l, '' + l.item.precio)">catálogo {{ cop(l.item.precio) }}</button>
                    }
                  </label>
                </li>
              }
            </ul>

            <div class="flex items-baseline justify-between border-t-2 border-ink pt-3">
              <span class="text-lg font-semibold">Total</span>
              <span class="font-display text-4xl font-semibold tabular-nums">{{ cop(total()) }}</span>
            </div>

            <div class="field"><label for="p-not">Notas (opcional)</label>
              <input class="input" id="p-not" name="notas" maxlength="300" [(ngModel)]="notas" placeholder="Paga el viernes, dejar con el vecino…"></div>

            <div class="grid gap-3">
              <label class="inline-flex min-h-11 items-center gap-3 font-semibold">
                <input type="checkbox" class="switch" role="switch" name="whatsapp" [ngModel]="enviarWhatsapp()" (ngModelChange)="marcarWhatsapp($event)">
                Enviar el comprobante por WhatsApp
              </label>
              @if (enviarWhatsapp()) {
                <div class="field">
                  <label for="p-tel">Número de WhatsApp (opcional)</label>
                  <input class="input" id="p-tel" name="telefono" type="tel" inputmode="tel" maxlength="20" autocomplete="off"
                         placeholder="300 123 4567" [(ngModel)]="telefono" [class.border-danger]="!telefonoOk()">
                  <p class="hint">{{ telefonoOk() ? 'Con número se abre ese chat con el texto. Vacío, mandas el voucher a quien escojas.' : 'Revisa el número: deben ser 10 dígitos.' }}</p>
                </div>
              }
            </div>

            <button class="btn btn-dark min-h-14 rounded-2xl text-lg" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : editandoId() ? 'Guardar cambios' : 'Confirmar pedido' }}</button>
            <button type="button" class="btn-link min-h-11" (click)="revisando.set(false)">Seguir agregando</button>
          </form>
        </div>
      }
    </app-panel-shell>
  `
})
export class NuevoPedidoComponent implements OnInit {

  private readonly api = inject(RutaService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly links = ADMIN_LINKS;
  readonly cop = cop;
  readonly cant = cantidad;
  readonly familias = familias;

  /** En computador se trabaja con el mando a la izquierda y los productos a la derecha. */
  readonly escritorio = escritorio();
  readonly puesto = (s: StockItem) => this.texto(s);
  readonly hay = (s: StockItem) => `Hay ${cantidad(this.disponible(s))} ${this.abrev(s)}`;
  readonly falla = (s: StockItem) => this.errorDe(s);

  private readonly negocio = inject(NegocioService);
  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly carros = signal<Carro[]>([]);
  readonly cargandoCarros = signal(true);
  readonly carroId = signal<number | null>(null);
  readonly carro = signal<CarroDetalle | null>(null);
  readonly filtro = signal('');
  readonly error = signal('');

  readonly tiendaTexto = signal('');
  readonly sugerencias = signal<string[]>([]);
  readonly mostrarSugerencias = signal(false);
  private readonly buscarTienda$ = new Subject<string>();

  /** Cantidad escrita por producto (clave -> texto) y precio cambiado a mano (clave -> precio). */
  readonly cantidades = signal<Map<string, string>>(new Map());
  readonly precios = signal<Map<string, number>>(new Map());

  readonly revisando = signal(false);
  readonly guardando = signal(false);
  readonly errorConfirmar = signal('');
  notas = '';

  /** Mandar el comprobante por WhatsApp al confirmar (se recuerda la última elección) y a qué número. */
  readonly enviarWhatsapp = signal(this.leerWhatsapp());
  telefono = '';

  /** Editando un pedido ya hecho: su id, su número y lo que tenía cada producto (clave -> cantidad). */
  readonly editandoId = signal<number | null>(null);
  readonly numeroOriginal = signal('');
  private readonly originales = signal<Map<string, number>>(new Map());
  /** Productos del pedido que ya no están en el carro (se vendieron todos): se siguen pudiendo editar. */
  private readonly delPedido = signal<StockItem[]>([]);

  /** Lo que se puede poner en el pedido: lo del carro y, al editar, lo que ya tenía el pedido. */
  readonly items = computed<StockItem[]>(() => {
    const stock = this.carro()?.stock ?? [];
    const enStock = new Set(stock.map(s => this.clave(s)));
    return [...stock, ...this.delPedido().filter(s => !enStock.has(this.clave(s)))];
  });

  readonly visibles = computed(() => {
    const q = this.normal(this.filtro());
    const stock = this.items();
    return q ? stock.filter(s => this.normal(s.nombre + ' ' + s.codigo + ' ' + (s.etiqueta ?? s.presentacion ?? '')).includes(q)) : stock;
  });

  /** La categoría elegida en el arco; 0: todas. */
  readonly categoria = signal(0);
  readonly tecleando = signal<StockItem | null>(null);

  readonly opciones = computed<OpcionArco[]>(() => [
    {id: 0, nombre: 'Todo', cuenta: this.items().length},
    ...repisas(this.items()).map(r => ({id: r.id, nombre: r.nombre, cuenta: r.items.length}))
  ]);

  /** Las repisas a la vista: lo que se busca, la categoría elegida o todas. */
  readonly mostradas = computed<Repisa<StockItem>[]>(() => {
    if (this.filtro().trim()) return this.visibles().length ? [{id: -2, nombre: 'Encontrados', items: this.visibles()}] : [];
    return repisas(this.items()).filter(r => !this.categoria() || r.id === this.categoria());
  });

  readonly titulo = computed(() => this.filtro().trim() ? 'Encontrados' : this.opciones().find(o => o.id === this.categoria())?.nombre ?? 'Todo');

  /** Con todas las categorías a la vista, cada repisa se desliza de lado; con una sola, se ve completa. */
  readonly enRieles = computed(() => !this.filtro().trim() && !this.categoria() && this.mostradas().length > 1);

  /** La categoría que sigue a la elegida, para recorrer el carro sin volver al arco. */
  readonly siguiente = computed(() => {
    const i = this.opciones().findIndex(o => o.id === this.categoria());
    return this.categoria() && !this.filtro().trim() ? this.opciones()[i + 1] ?? null : null;
  });

  readonly lineas = computed<Linea[]>(() => this.items().flatMap(item => {
    const clave = this.clave(item);
    const texto = this.cantidades().get(clave);
    if (!texto) return [];
    const n = leerCantidad(texto);
    const precio = this.precios().get(clave) ?? item.precio;
    return [{
      item, clave, texto, precio, cantidad: n,
      subtotal: n === null ? 0 : Math.round(n * precio),
      error: this.validar(item, n)
    }];
  }));

  readonly total = computed(() => this.lineas().reduce((t, l) => t + l.subtotal, 0));

  constructor() {
    const sub = this.buscarTienda$.pipe(
      debounceTime(250),
      switchMap(q => this.api.nombresTiendas(q))
    ).subscribe({
      // Si lo escrito ya es exactamente una sugerencia, no hace falta mostrarla.
      next: ns => this.sugerencias.set(ns.filter(n => n !== this.tiendaTexto().trim())),
      error: () => this.sugerencias.set([])
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  /** En computador se empieza por la primera categoría: cabe en pantalla y se sigue con la próxima. */
  private empezar(): void {
    if (this.escritorio()) this.categoria.set(this.opciones()[1]?.id ?? 0);
  }

  ngOnInit(): void {
    const editar = Number(this.route.snapshot.paramMap.get('id'));
    if (editar) {
      this.cargarParaEditar(editar);
      return;
    }
    this.api.carros().subscribe({
      next: cs => {
        const activos = cs.filter(c => c.activo);
        this.carros.set(activos);
        this.cargandoCarros.set(false);
        // El carro de la URL (desde el detalle del carro), si no el último usado, si no el único que haya.
        const pedido = Number(this.route.snapshot.queryParamMap.get('carro')) || this.leerUltimo();
        const elegido = activos.find(c => c.id === pedido) ?? (activos.length === 1 ? activos[0] : null);
        if (elegido) this.elegirCarro(elegido.id);
      },
      error: err => {
        this.cargandoCarros.set(false);
        this.error.set(apiMessage(err));
      }
    });
  }

  elegirCarro(id: number): void {
    if (!id) return;
    this.carroId.set(id);
    this.cantidades.set(new Map());
    this.precios.set(new Map());
    this.filtro.set('');
    this.categoria.set(0);
    this.carro.set(null);
    try { localStorage.setItem(ULTIMO_CARRO, String(id)); } catch { /* sin almacenamiento: no se recuerda */ }
    this.api.carro(id).subscribe({
      next: c => {
        this.carro.set(c);
        this.empezar();
      },
      error: err => this.error.set(apiMessage(err))
    });
  }

  /** Llena la pantalla con el pedido: su carro (fijo), su tienda, sus cantidades y sus precios. */
  private cargarParaEditar(id: number): void {
    this.editandoId.set(id);
    this.api.pedido(id).subscribe({
      next: p => {
        if (p.carroEliminado) {
          this.error.set('El carro de este pedido ya se eliminó: el pedido no se puede editar.');
          this.cargandoCarros.set(false);
          return;
        }
        this.numeroOriginal.set(numeroPedido(p.numero));
        this.tiendaTexto.set(p.tiendaNombre);
        this.notas = p.notas ?? '';
        this.carroId.set(p.carroId);
        this.carros.set([{id: p.carroId, nombre: p.carroNombre, placa: null, activo: true, productos: 1, valor: 0}]);
        this.cargandoCarros.set(false);
        const cantidades = new Map<string, string>(), originales = new Map<string, number>(), precios = new Map<string, number>();
        const propios: StockItem[] = [];
        for (const i of p.items) {
          if (i.productoId === null) continue;
          const item: StockItem = {productoId: i.productoId, codigo: '', nombre: i.productoNombre, presentacion: i.presentacion, etiqueta: i.etiqueta,
            unidadVenta: i.unidadVenta, cantidad: 0, precio: i.precioSugerido, imagenThumbUrl: null};
          const k = this.clave(item);
          originales.set(k, (originales.get(k) ?? 0) + i.cantidad);
          cantidades.set(k, cantidad(originales.get(k)!).replace(/\./g, ''));
          precios.set(k, i.precioUnitario);
          propios.push(item);
        }
        this.originales.set(originales);
        this.delPedido.set(propios);
        this.api.carro(p.carroId).subscribe({
          next: c => {
            this.carro.set(c);
            // El precio con que se vendió se conserva: solo queda marcado si difiere del de catálogo.
            const ajustados = new Map<string, number>();
            for (const s of this.items()) {
              const k = this.clave(s), cobrado = precios.get(k);
              if (cobrado !== undefined && cobrado !== s.precio) ajustados.set(k, cobrado);
            }
            this.precios.set(ajustados);
            this.cantidades.set(cantidades);
            this.empezar();
          },
          error: err => this.error.set(apiMessage(err))
        });
      },
      error: err => {
        this.cargandoCarros.set(false);
        this.error.set(apiMessage(err, 'No encontramos este pedido.'));
      }
    });
  }

  /** Cuánto se puede poner de un producto: lo que queda en el carro más lo que ya tenía este pedido. */
  disponible(s: StockItem): number {
    return s.cantidad + (this.originales().get(this.clave(s)) ?? 0);
  }

  // ---- Tienda ----

  escribirTienda(texto: string): void {
    this.tiendaTexto.set(texto);
    this.mostrarSugerencias.set(true);
    if (texto.trim()) this.buscarTienda$.next(texto.trim()); else this.sugerencias.set([]);
  }

  elegirTienda(nombre: string): void {
    this.tiendaTexto.set(nombre);
    this.sugerencias.set([]);
    this.mostrarSugerencias.set(false);
  }

  ocultarSugerencias(): void {
    // Después del mousedown de una sugerencia.
    setTimeout(() => this.mostrarSugerencias.set(false), 150);
  }

  // ---- Cantidades ----

  elegirCategoria(id: number): void {
    this.filtro.set('');
    this.categoria.set(id);
    const repisas = document.getElementById('repisas');
    if (this.escritorio()) repisas?.scrollTo({top: 0}); else repisas?.scrollIntoView({block: 'start'});
  }

  readonly validarTexto = (texto: string) => {
    const s = this.tecleando();
    return s ? this.validar(s, leerCantidad(texto)) : '';
  };

  clave(s: StockItem): string {
    return s.productoId + '|' + (s.presentacion ?? '').toLowerCase();
  }

  texto(s: StockItem): string {
    return this.cantidades().get(this.clave(s)) ?? '';
  }

  fraccion(s: StockItem): boolean {
    return !s.presentacion && FRACCIONABLES.includes(s.unidadVenta);
  }

  abrev(s: StockItem): string {
    return abrevUnidad(s.unidadVenta, s.presentacion);
  }

  errorDe(s: StockItem): string {
    return this.lineas().find(l => l.clave === this.clave(s))?.error ?? '';
  }

  sumar(s: StockItem, delta: number): void {
    const actual = leerCantidad(this.texto(s)) ?? 0;
    const nueva = Math.max(0, Math.round((actual + delta) * 1000) / 1000);
    this.escribir(s, nueva ? cantidad(nueva).replace(/\./g, '') : '');
  }

  escribir(s: StockItem, texto: string): void {
    const m = new Map(this.cantidades());
    if (texto.trim()) m.set(this.clave(s), texto); else m.delete(this.clave(s));
    this.cantidades.set(m);
  }

  // ---- Revisar y confirmar ----

  revisar(): void {
    if (!this.tiendaTexto().trim()) {
      this.error.set('Escribe el nombre de la tienda antes de revisar el pedido.');
      document.getElementById('p-tienda')?.focus();
      return;
    }
    const conError = this.lineas().find(l => l.error);
    if (conError) {
      this.error.set(`Revisa «${conError.item.nombre}»: ${conError.error.toLowerCase()}`);
      return;
    }
    this.error.set('');
    this.errorConfirmar.set('');
    this.revisando.set(true);
  }

  miles(n: number): string {
    return cop(n).slice(1);
  }

  cambiarPrecio(l: Linea, texto: string): void {
    const digitos = texto.replace(/\D/g, '');
    const m = new Map(this.precios());
    const precio = digitos ? Math.min(Number(digitos), 999_999_999) : 0;
    if (precio === l.item.precio) m.delete(l.clave); else m.set(l.clave, precio);
    this.precios.set(m);
  }

  // ---- WhatsApp ----

  telefonoOk(): boolean {
    return telefonoValido(this.telefono);
  }

  marcarWhatsapp(si: boolean): void {
    this.enviarWhatsapp.set(si);
    try { localStorage.setItem(ENVIAR_WHATSAPP, si ? '1' : '0'); } catch { /* sin almacenamiento: no se recuerda */ }
  }

  private leerWhatsapp(): boolean {
    try { return localStorage.getItem(ENVIAR_WHATSAPP) === '1'; } catch { return false; }
  }

  confirmar(): void {
    const carroId = this.carroId();
    if (!carroId) return;
    const whatsapp = this.enviarWhatsapp();
    if (whatsapp && !this.telefonoOk()) {
      this.errorConfirmar.set('Revisa el número de WhatsApp: deben ser 10 dígitos, o déjalo vacío para escoger el contacto.');
      return;
    }
    // La pestaña de WhatsApp se abre ya, con el toque: abierta después de guardar, el navegador la bloquearía.
    // Sin número no hace falta: el voucher se manda desde el comprobante.
    const ventana = whatsapp && this.telefono.trim() ? window.open('', '_blank') : null;
    this.guardando.set(true);
    this.errorConfirmar.set('');
    const editando = this.editandoId();
    const datos = {
      tiendaNombre: this.tiendaTexto().trim(),
      notas: this.notas.trim() || null,
      items: this.lineas().map(l => ({
        productoId: l.item.productoId, presentacion: l.item.presentacion, cantidad: l.cantidad!,
        // Al editar el precio va siempre: el de catálogo pudo cambiar desde que se hizo el pedido.
        precioUnitario: editando || l.precio !== l.item.precio ? l.precio : null
      }))
    };
    (editando ? this.api.editarPedido(editando, datos) : this.api.crearPedido({carroId, ...datos})).subscribe({
      next: p => {
        const queryParams: Record<string, string | number> = editando ? {editado: 1} : {nuevo: 1};
        if (whatsapp) {
          const enlace = enlaceWhatsapp(textoComprobante(p, this.negocio.negocio()?.nombre ?? this.empresa(), cop), this.telefono);
          // Si el navegador no dejó abrir la pestaña, el comprobante abre la ventana de WhatsApp con el número.
          if (ventana) ventana.location.href = enlace; else Object.assign(queryParams, {whatsapp: 1, tel: this.telefono});
        }
        void this.router.navigate(['/admin/pedidos', p.id], {queryParams});
      },
      error: err => {
        ventana?.close();
        this.guardando.set(false);
        this.errorConfirmar.set(apiMessage(err));
        // Otro pedido pudo descontar del carro mientras tanto: se trae el stock al día.
        this.api.carro(carroId).subscribe({next: c => this.carro.set(c), error: () => undefined});
      }
    });
  }

  private validar(s: StockItem, n: number | null): string {
    if (n === null || n <= 0) return 'Escribe una cantidad mayor que cero';
    if (!this.fraccion(s) && !Number.isInteger(n)) return 'Va en cantidades enteras';
    if (n > this.disponible(s)) return `Solo puedes poner hasta ${cantidad(this.disponible(s))} ${this.abrev(s)}`;
    return '';
  }

  private leerUltimo(): number {
    try { return Number(localStorage.getItem(ULTIMO_CARRO)) || 0; } catch { return 0; }
  }

  private normal(s: string): string {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }
}
