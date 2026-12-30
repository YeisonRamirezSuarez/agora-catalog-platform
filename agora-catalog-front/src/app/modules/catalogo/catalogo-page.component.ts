import {afterNextRender, afterRenderEffect, Component, computed, DestroyRef, ElementRef, inject, Injector, input, signal, viewChild} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';

import {tamanos, version} from '@app/shared/utils/foto';
import {CatalogoStore} from './catalogo.store';
import {categoriasVisibles, FILTROS_VACIOS, leerFiltros, lineas, ORDENES, plural, textoPrecio} from './catalogo.util';
import {IconoComponent} from './icono.component';
import {TarjetaComponent, VacioComponent} from './piezas.component';

/**
 * Grupos de filtros: en computador van en la columna de la izquierda (10 categorías); en celular, en la hoja
 * «Filtrar y ordenar» (8). Lo que no filtra nada en este catálogo no se muestra.
 */
@Component({
  selector: 'cat-filtros',
  imports: [IconoComponent],
  host: {style: 'display:contents'},
  template: `
    @let f = store.filtros();
    @let total = store.categorias().length;
    <div class="f-group">
      <h3>Categoría @if (total > cuantas()) { <small>{{ lista().length === total ? total : lista().length + ' de ' + total }}</small> }</h3>
      @if (total > cuantas()) {
        <label class="f-find"><svg catIcono="search"></svg><span class="sr">Buscar una categoría</span>
          <input type="search" placeholder="Busca una categoría" autocomplete="off" enterkeyhint="search" [value]="buscar()" (input)="buscar.set($any($event.target).value)"></label>
      }
      @for (c of lista(); track c.id) {
        <label class="f-check"><input type="checkbox" [checked]="f.cats.includes(c.id)" (change)="toggleCat(c.id)">{{ c.nombre }} <small>({{ store.conteo().get(c.id) ?? 0 }})</small></label>
      } @empty {
        <p class="f-none">Ninguna categoría con «{{ buscar().trim() }}».</p>
      }
      @if (total > cuantas() && !buscar().trim()) {
        <button type="button" class="f-more" [attr.aria-expanded]="todas()" (click)="todas.set(!todas())">{{ todas() ? 'Ver menos' : 'Ver las ' + total + ' (A–Z)' }}<svg catIcono="chev"></svg></button>
      }
    </div>
    @if (store.tramos().length) {
      <div class="f-group">
        <h3>Precio</h3>
        <div class="f-pills" role="group" aria-label="Precio">
          @for (t of store.tramos(); track t.min) {
            <button type="button" class="f-pill" [attr.aria-pressed]="f.min === t.min && f.max === t.max" (click)="precio(t)">{{ textoPrecio(t.min, t.max) }}</button>
          }
        </div>
      </div>
    }
    @if (promos() || stock() || store.favoritos().size) {
      <div class="f-group">
        <h3>Mostrar</h3>
        <div class="f-pills" role="group" aria-label="Mostrar">
          @if (promos()) {
            <button type="button" class="f-pill" [attr.aria-pressed]="f.promo" (click)="store.filtrar({promo: !f.promo})">Promociones <small>{{ promos() }}</small></button>
          }
          @if (stock()) {
            <button type="button" class="f-pill" [attr.aria-pressed]="f.disp" (click)="store.filtrar({disp: !f.disp})">En stock <small>{{ disponibles() }}</small></button>
          }
          @if (store.favoritos().size) {
            <button type="button" class="f-pill" [attr.aria-pressed]="f.favs" (click)="store.filtrar({favs: !f.favs})">Mis favoritos <small>{{ store.favoritos().size }}</small></button>
          }
        </div>
      </div>
    }
  `
})
export class FiltrosComponent {
  readonly store = inject(CatalogoStore);
  readonly textoPrecio = textoPrecio;
  /** Categorías a la vista antes de «Ver las N». */
  readonly cuantas = input(8);
  readonly todas = signal(false);
  readonly buscar = signal('');
  readonly lista = computed(() => categoriasVisibles(this.store.categorias(),
    {q: this.buscar(), todas: this.todas(), cuantas: this.cuantas(), elegidas: this.store.filtros().cats}));
  readonly promos = computed(() => this.store.precios() ? this.store.enOferta().length : 0);
  readonly disponibles = computed(() => this.store.productos().filter(p => p.disponible).length);
  /** «En stock» solo cuando algo está agotado (o ya está puesto, para poder quitarlo). */
  readonly stock = computed(() => this.disponibles() < this.store.productos().length || this.store.filtros().disp);

  toggleCat(id: number): void {
    const cats = this.store.filtros().cats;
    this.store.filtrar({cats: cats.includes(id) ? cats.filter(c => c !== id) : [...cats, id]});
  }

  /** Tocar el tramo puesto lo quita. */
  precio(t: {min: number; max: number}): void {
    const f = this.store.filtros(), puesto = f.min === t.min && f.max === t.max;
    this.store.filtrar({min: puesto ? 0 : t.min, max: puesto ? 0 : t.max});
  }
}

/** Página de catálogo: búsqueda, filtros, orden y vista; todo vive en la URL para compartir una búsqueda. */
@Component({
  selector: 'cat-catalogo',
  imports: [RouterLink, IconoComponent, TarjetaComponent, VacioComponent, FiltrosComponent],
  host: {style: 'display:contents'},
  template: `
    @let n = store.negocio();
    @let f = store.filtros();
    <section class="cat-hero">
      @if (n.portadaUrl) { <img [srcset]="tamanos(n.portadaUrl)" sizes="100vw" [src]="version(n.portadaUrl, 1200)" alt=""> }
      <div class="cat-hero-in">
        <h1>
          @if (n.catalogoTitulo) {
            @for (l of lineas(n.catalogoTitulo); track $index) { @if (!$first) {<br>}{{ l }} }
            @if (n.catalogoAcento) { <em>@for (l of lineas(n.catalogoAcento); track $index) { @if (!$first) {<br>}{{ l }} }</em> }
          } @else { Nuestro catálogo }
        </h1>
        <p>{{ n.catalogoSubtitulo || plural(store.productos().length, 'producto') + ' de ' + n.nombre + '.' }}</p>
      </div>
    </section>
    <div class="cat-wrap">
      <nav class="crumbs" aria-label="Ruta">
        <a [routerLink]="store.base()"><svg catIcono="back"></svg>Inicio</a><span aria-hidden="true">/</span><span aria-current="page">Catálogo</span>
      </nav>
      @if (store.productos().length) {
        <div class="cat-tools">
          <form class="c-search" role="search" (submit)="$event.preventDefault(); buscador.blur()">
            <svg catIcono="search"></svg>
            <label class="sr" for="cq">Buscar productos</label>
            <input #buscador id="cq" type="search" [value]="f.q" [placeholder]="store.pistaBusqueda()" autocomplete="off" enterkeyhint="search"
                   (input)="store.filtrar({q: $any($event.target).value.trim()})">
            <button aria-label="Buscar"><svg catIcono="search"></svg></button>
          </form>
          <button type="button" class="btn filters-btn" (click)="store.hoja.set({tipo: 'filtros'})">
            <svg catIcono="filter"></svg>Filtrar<span>{{ store.activos() ? ' (' + store.activos() + ')' : '' }}</span>
          </button>
          <select class="c-select" aria-label="Ordenar" (change)="store.filtrar({orden: $any($event.target).value})">
            @for (o of ordenes; track o.valor) { <option [value]="o.valor" [selected]="o.valor === f.orden">{{ o.texto }}</option> }
          </select>
          <div class="view-tog" role="group" aria-label="Vista">
            <button type="button" aria-label="Cuadrícula" [attr.aria-pressed]="!f.lista" (click)="store.filtrar({lista: false})"><svg catIcono="grid"></svg></button>
            <button type="button" aria-label="Lista" [attr.aria-pressed]="f.lista" (click)="store.filtrar({lista: true})"><svg catIcono="list"></svg></button>
          </div>
        </div>
        <div #pastillas class="cat-chips" role="group" aria-label="Ver por categoría">
          <button type="button" class="cat-chip" [attr.aria-pressed]="todo()" (click)="store.ver('todo')">Todo <small>{{ store.productos().length }}</small></button>
          @if (store.favoritos().size) {
            <button type="button" class="cat-chip" [attr.aria-pressed]="f.favs" (click)="store.ver('favs')"><svg catIcono="heart"></svg>Mis favoritos <small>{{ store.favoritos().size }}</small></button>
          }
          @for (c of store.categorias(); track c.id) {
            <button type="button" class="cat-chip" [attr.aria-pressed]="f.cats.includes(c.id)" (click)="store.ver(c.id)">{{ c.nombre }} <small>{{ store.conteo().get(c.id) }}</small></button>
          }
        </div>
        <div class="cat-layout">
          <aside class="filters" aria-label="Filtros">
            <h2 class="sr">Filtros</h2>
            <div class="f-card"><cat-filtros [cuantas]="10" /></div>
            @if (store.hayWhatsapp()) {
              <div class="help-card">
                <h3>¿No encuentras algo en específico?</h3>
                <p>Escríbenos por WhatsApp y te ayudamos.</p>
                <a class="btn" [href]="store.hrefWhatsapp(msgBusco)" target="_blank" rel="noopener" (click)="elegirNumero($event, msgBusco)"><svg catIcono="wa"></svg>Hablar por WhatsApp</a>
              </div>
            }
          </aside>
          <div>
            <h2 class="sr">Productos</h2>
            <div class="res-head">
              <p id="rcount" aria-live="polite">{{ plural(store.resultados().length, 'producto') }}</p>
              <button type="button" class="orden-btn" (click)="store.hoja.set({tipo: 'filtros'})">Orden: <b>{{ ordenActual() }}</b></button>
              <div class="active-f">
                @for (c of chips(); track c.k) {
                  <button type="button" class="fchip" [attr.aria-label]="'Quitar el filtro ' + c.texto" (click)="quitar(c.k)">{{ c.texto }}<svg catIcono="x"></svg></button>
                }
              </div>
            </div>
            <div #grilla [class]="'grid' + (f.lista ? ' as-list' : '')">
              @for (p of store.visibles(); track p.id) { <cat-tarjeta [p]="p" /> }
              @if (store.resultados().length) {
                @if (mostrarPasos()) {
                  <aside class="how" [class.wide]="libres() > 1" [style.grid-column]="'span ' + (libres() || 1)" aria-label="Cómo pedir">
                    <h3>Pide en tres pasos</h3>
                    <ol>
                      <li>Elige tus productos y cuántos quieres.</li>
                      <li>Revisa la lista en «Mi&nbsp;pedido».</li>
                      <li>Envíala por WhatsApp: {{ n.nombreCorto || n.nombre }} te confirma total y domicilio.</li>
                    </ol>
                    <button type="button" class="btn how-btn" (click)="store.hoja.set({tipo: 'pedido'})"><svg catIcono="cart"></svg>Ver mi pedido</button>
                  </aside>
                }
              } @else {
                <div class="no-hits">
                  <b>{{ f.q ? 'No encontramos «' + f.q + '»' : 'Ningún producto con estos filtros' }}</b>
                  <span>{{ store.activos() ? 'Quita los filtros y mira en todo el catálogo' : 'Prueba con otra palabra' }}{{ store.hayWhatsapp() ? ', o pregúntanos por WhatsApp' : '' }}.</span>
                  <div class="no-hits-btns">
                    @if (store.activos()) {
                      <button type="button" class="btn" (click)="quitarFiltros()">Quitar filtros</button>
                    } @else {
                      <button type="button" class="btn" (click)="borrarBusqueda()">Borrar la búsqueda</button>
                    }
                    @if (store.hayWhatsapp()) {
                      <button type="button" class="btn" (click)="store.escribir(f.q ? 'Hola, busco ' + f.q + ' y no lo encontré en su catálogo. ¿Lo tienen?' : msgBusco)"><svg catIcono="wa"></svg>Preguntar por WhatsApp</button>
                    }
                  </div>
                </div>
              }
            </div>
            @if (store.visibles().length < store.resultados().length) {
              <div class="tanda">
                <p>Mostrando {{ store.visibles().length }} de {{ store.resultados().length }}</p>
                <button type="button" class="btn tanda-btn" (click)="verMas()">Ver más productos</button>
              </div>
            }
          </div>
        </div>
      } @else {
        <cat-vacio />
      }
    </div>
  `
})
export class CatalogoPageComponent {
  readonly store = inject(CatalogoStore);
  private readonly route = inject(ActivatedRoute);
  /** El botón de buscar del encabezado pide enfocar el buscador. */
  readonly enfocar = input(0);
  readonly lineas = lineas;
  readonly tamanos = tamanos;
  readonly version = version;
  readonly plural = plural;
  readonly ordenes = ORDENES;
  private readonly injector = inject(Injector);
  readonly msgBusco = 'Hola, busco un producto que no encontré en el catálogo.';
  private readonly grilla = viewChild<ElementRef<HTMLElement>>('grilla');
  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');
  private readonly pastillas = viewChild<ElementRef<HTMLElement>>('pastillas');
  /** Celdas vacías en la última fila de la cuadrícula. */
  readonly libres = signal(0);

  constructor() {
    const sub = this.route.queryParams.subscribe(q => {
      this.store.filtros.set(this.store.validos(leerFiltros(q)));
      // ?p=<id>: link de un producto compartido; abre su hoja, o avisa si el negocio ya no lo muestra.
      const id = Number(q['p']);
      if (!id || this.store.hoja()?.tipo === 'producto') return;
      if (this.store.porId().has(id)) this.store.hoja.set({tipo: 'producto', id});
      else this.store.avisar('Ese producto no está disponible por ahora');
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());

    // La tarjeta "Pide en tres pasos" llena los huecos de la última fila; se recalcula al cambiar el ancho.
    const medir = () => {
      const el = this.grilla()?.nativeElement;
      if (!el) return;
      const cols = getComputedStyle(el).gridTemplateColumns.split(' ').length;
      this.libres.set((cols - this.store.visibles().length % cols) % cols);
    };
    const ro = new ResizeObserver(medir);
    afterRenderEffect(() => {
      this.store.visibles();
      const el = this.grilla()?.nativeElement;
      if (el) {
        ro.observe(el);
        medir();
      }
    });
    afterRenderEffect(() => {
      if (this.enfocar()) this.buscador()?.nativeElement.focus({preventScroll: true});
    });
    // La pastilla puesta queda a la vista aunque se haya elegido en otra parte (el inicio o la hoja de filtros).
    afterRenderEffect(() => {
      this.store.filtros();
      const fila = this.pastillas()?.nativeElement, el = fila?.querySelector<HTMLElement>('[aria-pressed=true]');
      if (fila && el && (el.offsetLeft < fila.scrollLeft || el.offsetLeft + el.offsetWidth > fila.scrollLeft + fila.clientWidth)) {
        fila.scrollLeft = el.offsetLeft - 16;
      }
    });
    inject(DestroyRef).onDestroy(() => ro.disconnect());
  }

  readonly mostrarPasos = computed(() => this.store.pedidos() && this.store.hayWhatsapp() && !this.store.filtros().lista
    && this.libres() > 0 && this.store.visibles().length === this.store.resultados().length);

  readonly todo = computed(() => {
    const f = this.store.filtros();
    return !f.cats.length && !f.favs && !f.col;
  });

  readonly ordenActual = computed(() => ORDENES.find(o => o.valor === this.store.filtros().orden)?.texto);

  readonly chips = computed(() => {
    const f = this.store.filtros(), L: {k: string; texto: string}[] = [];
    const col = this.store.data()?.colecciones.find(c => c.id === f.col);
    if (col) L.push({k: 'col', texto: col.nombre});
    for (const id of f.cats) {
      const c = this.store.categorias().find(x => x.id === id);
      if (c) L.push({k: `cat:${id}`, texto: c.nombre});
    }
    if (f.promo) L.push({k: 'promo', texto: 'Promociones'});
    if (f.mas) L.push({k: 'mas', texto: 'Más pedidos'});
    if (f.disp) L.push({k: 'disp', texto: 'En stock'});
    if (f.favs) L.push({k: 'favs', texto: 'Mis favoritos'});
    if (f.min || f.max) L.push({k: 'precio', texto: textoPrecio(f.min, f.max)});
    return L;
  });

  quitar(k: string): void {
    const f = this.store.filtros();
    if (k.startsWith('cat:')) this.store.filtrar({cats: f.cats.filter(c => c !== +k.slice(4))});
    else if (k === 'precio') this.store.filtrar({min: 0, max: 0});
    else if (k === 'col') this.store.filtrar({col: 0});
    else this.store.filtrar({[k]: false});
  }

  /** El foco pasa al primer producto nuevo: con teclado o lector de pantalla se sigue desde ahí. */
  verMas(): void {
    const primero = this.store.visibles().length;
    this.store.verMas();
    afterNextRender(() => this.grilla()?.nativeElement.querySelectorAll<HTMLElement>('.pc-hit')[primero]?.focus(), {injector: this.injector});
  }

  /** Sin resultados: se quitan los filtros y se conserva lo escrito. El foco no va al buscador: en el celular abriría el teclado encima de la lista. */
  quitarFiltros(): void {
    const {q, orden, lista} = this.store.filtros();
    this.store.filtrar({...FILTROS_VACIOS, q, orden, lista});
    afterNextRender(() => this.grilla()?.nativeElement.querySelector<HTMLElement>('.pc-hit, .no-hits .btn')?.focus(), {injector: this.injector});
  }

  borrarBusqueda(): void {
    this.store.filtrar({q: ''});
    this.buscador()?.nativeElement.focus();
  }

  elegirNumero(e: Event, mensaje: string): void {
    if (this.store.whatsapps().length > 1) {
      e.preventDefault();
      this.store.escribir(mensaje);
    }
  }
}
