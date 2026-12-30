import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {debounceTime, Subject} from 'rxjs';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {ArcoComponent, OpcionArco} from '@app/shared/components/vitrina/arco.component';
import {ConsolaComponent} from '@app/shared/components/vitrina/consola.component';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, AdminService, Categoria, cop, FiltroProductos, Pagina, Producto} from '../admin.service';
import {familias} from '../ruta/ficha-venta.component';
import {FichaProductoComponent} from './ficha-producto.component';

const POR_PAGINA = 20;
/** En computador una categoría completa cabe en una página: los que se llaman igual van en una sola ficha. */
const POR_PAGINA_ESCRITORIO = 60;

/** Listado de productos: buscar, filtrar, encender o apagar disponible y editar precios rápido. */
@Component({
  selector: 'app-productos',
  imports: [PanelShellComponent, FichaProductoComponent, ArcoComponent, ConsolaComponent, MarcaAguaComponent, RouterLink],
  template: `
    <app-panel-shell vitrina consola ancho [subtitle]="empresa()" [links]="links">
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="Catálogo">
            <h1 class="font-display text-[26px] font-semibold leading-tight text-white">Productos</h1>
            <p class="mt-1 text-sm text-night-muted">{{ resumen() }}</p>
            <div class="en-noche mt-4 flex items-center gap-3">
              <label for="f-disp" class="shrink-0">Mostrar</label>
              <select class="input" id="f-disp" (change)="filtrarDisponible($any($event.target).value)">
                <option value="" [selected]="filtro().disponible === null">Todos</option>
                <option value="true" [selected]="filtro().disponible === true">Disponibles</option>
                <option value="false" [selected]="filtro().disponible === false">Agotados</option>
              </select>
            </div>
            <p class="mb-2 mt-5 font-semibold text-white">Elige la categoría</p>
            <app-arco [opciones]="opciones()" [elegida]="filtro().categoria ?? 0" (elegir)="filtrar({categoria: $event || null, q: ''})" />
            <section class="cesta" aria-label="Precios sin guardar">
              <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                <span class="font-display text-xl font-semibold">Precios nuevos</span>
                @if (cambios().size) { <button type="button" class="btn-link text-sm" (click)="descartar()">Descartar</button> }
              </p>
              @if (cambios().size) {
                <ul class="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                  @for (c of cambios().values(); track c.producto.id) {
                    <li class="flex items-center justify-between gap-3 py-2">
                      <span class="min-w-0 truncate font-semibold">{{ c.producto.nombre }}@if (c.producto.presentacion) {<span class="font-normal text-muted"> {{ c.producto.presentacion }}</span>}</span>
                      <span class="shrink-0 text-right leading-tight tabular-nums"><s class="block text-sm text-muted">{{ cop(c.producto.precio) }}</s><b>{{ cop(c.precio) }}</b></span>
                    </li>
                  }
                </ul>
              } @else { <app-marca-agua icono="etiqueta" texto="Cambia los precios que quieras" /> }
              <button type="button" class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" [disabled]="guardando() || !cambios().size" (click)="guardarPrecios()">
                {{ guardando() ? 'Guardando…' : cambios().size === 1 ? 'Guardar 1 precio' : cambios().size ? 'Guardar ' + cambios().size + ' precios' : 'Guardar precios' }}
              </button>
            </section>
          </aside>

          <div class="mesa" id="productos">
            <div class="sticky top-0 z-10 -mx-6 bg-white px-6 py-5">
              <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 class="mr-auto font-display text-3xl font-semibold">{{ titulo() }}</h2>
                <input class="input min-h-12 min-w-40 max-w-sm flex-1 rounded-full px-5" type="search" placeholder="Buscar nombre o código" aria-label="Buscar productos"
                       [value]="filtro().q" (input)="buscar$.next($any($event.target).value)">
                <a class="btn min-h-12 rounded-full px-5" routerLink="/admin/productos/nuevo">+ Nuevo producto</a>
              </div>
              @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }
              @if (aviso()) { <p class="alert-ok mt-3" role="status">{{ aviso() }}</p> }
            </div>
            <div class="fichas">
              @for (f of grupos(); track f[0].id) {
                <app-ficha-producto [items]="f" [nuevo]="nuevoPrecio" [texto]="textoPrecio" (focusout)="vacio.set(null)" (precio)="cambiarPrecio($event.producto, $event.campo)" (disponible)="disponible($event.producto, $event.evento)" />
              } @empty {
                <app-marca-agua class="col-span-full py-16" icono="etiqueta" [texto]="textoVacio()" />
              }
            </div>
            <div class="mt-8 flex flex-wrap items-center gap-3">
              @if (pagina(); as pg) {
                @if (pg.totalPages > 1) {
                  <nav class="flex items-center gap-3" aria-label="Paginación">
                    <button type="button" class="btn min-h-12" [disabled]="pg.page === 0" (click)="irA(pg.page - 1)">Anterior</button>
                    <span class="text-muted">{{ pg.page * pg.size + 1 }} a {{ pg.page * pg.size + pg.content.length }} de {{ pg.totalElements }}</span>
                    <button type="button" class="btn min-h-12" [disabled]="pg.page >= pg.totalPages - 1" (click)="irA(pg.page + 1)">Siguiente</button>
                  </nav>
                }
              }
              @if (siguiente(); as sig) { <button type="button" class="btn min-h-12 px-6" (click)="filtrar({categoria: sig.id})">Seguir con {{ sig.nombre }}</button> }
            </div>
          </div>
        </div>
      } @else {
          <header>
            <h1 class="page-title text-white">Productos</h1>
            <p class="mt-1 text-night-muted">{{ resumen() }}</p>
          </header>

          @if (error()) { <p class="alert-error mt-5" role="alert">{{ error() }}</p> }
          @if (aviso()) { <p class="alert-ok mt-5" role="status">{{ aviso() }}</p> }

          <div class="sticky top-14 z-20 -mx-4 mt-3 bg-[#1A1611] px-4 py-3 sm:-mx-8 sm:px-8">
            <div class="grid grid-cols-[1fr_142px] gap-2 sm:grid-cols-[1fr_200px]">
              <input class="input min-h-12 rounded-full px-5" type="search" placeholder="Buscar nombre o código" aria-label="Buscar productos"
                     [value]="filtro().q" (input)="buscar$.next($any($event.target).value)">
              <select class="input min-h-12 rounded-full px-4" aria-label="Disponibilidad" (change)="filtrarDisponible($any($event.target).value)">
                <option value="" [selected]="filtro().disponible === null">Todos</option>
                <option value="true" [selected]="filtro().disponible === true">Disponibles</option>
                <option value="false" [selected]="filtro().disponible === false">Agotados</option>
              </select>
            </div>
          </div>

          <div class="lista-fichas mt-3">
            @for (f of grupos(); track f[0].id) {
              <app-ficha-producto [items]="f" [nuevo]="nuevoPrecio" [texto]="textoPrecio" (focusout)="vacio.set(null)" (precio)="cambiarPrecio($event.producto, $event.campo)" (disponible)="disponible($event.producto, $event.evento)" />
            } @empty {
              <app-marca-agua class="noche py-10" icono="etiqueta" [texto]="textoVacio()" />
            }
          </div>

          @if (pagina(); as pg) {
            @if (pg.totalPages > 1) {
              <nav class="mt-8 flex items-center justify-between gap-3" aria-label="Paginación">
                <button type="button" class="btn btn-noche min-h-12" [disabled]="pg.page === 0" (click)="irA(pg.page - 1)">Anterior</button>
                <span class="text-center text-night-muted">{{ pg.page * pg.size + 1 }} a {{ pg.page * pg.size + pg.content.length }} de {{ pg.totalElements }}</span>
                <button type="button" class="btn btn-noche min-h-12" [disabled]="pg.page >= pg.totalPages - 1" (click)="irA(pg.page + 1)">Siguiente</button>
              </nav>
            }
          }

          @if (cambios().size) {
            <div class="papel sticky bottom-[calc(7rem+var(--piso))] z-30 mt-6 flex flex-wrap items-center justify-between gap-3 !py-3" role="region" aria-label="Precios sin guardar">
              <span class="font-semibold">{{ cambios().size === 1 ? '1 precio sin guardar' : cambios().size + ' precios sin guardar' }}</span>
              <div class="flex gap-2">
                <button type="button" class="btn" (click)="descartar()">Descartar</button>
                <button type="button" class="btn btn-dark" [disabled]="guardando()" (click)="guardarPrecios()">{{ guardando() ? 'Guardando…' : 'Guardar precios' }}</button>
              </div>
            </div>
          }
      }

      <app-consola [opciones]="opciones()" [elegida]="filtro().categoria ?? 0" (elegir)="filtrar({categoria: $event || null})">
        <span izq class="block leading-tight">
          <span class="block text-xl font-bold tabular-nums text-white">{{ pagina()?.totalElements ?? '' }}</span>
          <span class="block text-sm text-night-muted">productos</span>
        </span>
        <a der class="btn btn-luz min-h-12 w-full max-w-[130px] px-2" routerLink="/admin/productos/nuevo" aria-label="+ Nuevo producto">+ Nuevo</a>
      </app-consola>
    </app-panel-shell>
  `
})
export class ProductosComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly links = ADMIN_LINKS;
  readonly cop = cop;

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly categorias = signal<Categoria[]>([]);
  readonly pagina = signal<Pagina<Producto> | null>(null);
  readonly filtro = signal<FiltroProductos>({q: '', categoria: null, disponible: null, page: 0});
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardando = signal(false);
  /** Precios editados en la lista y no guardados todavía (por id del producto). */
  readonly cambios = signal<Map<number, {producto: Producto; precio: number}>>(new Map());
  readonly nuevoPrecio = (p: Producto) => this.cambios().get(p.id)?.precio ?? null;
  /** El producto cuyo precio se está borrando: el campo queda vacío hasta salir de él. */
  readonly vacio = signal<number | null>(null);
  readonly textoPrecio = (p: Producto) => this.vacio() === p.id ? '' : this.miles(this.nuevoPrecio(p) ?? p.precio);
  /** En computador se trabaja con el mando a la izquierda y los productos a la derecha. */
  readonly escritorio = escritorio();
  readonly grupos = computed(() => familias(this.pagina()?.content ?? []));
  readonly buscar$ = new Subject<string>();

  readonly opciones = computed<OpcionArco[]>(() => {
    const cs = this.categorias();
    return [{id: 0, nombre: 'Todo', cuenta: cs.reduce((t, c) => t + c.productos, 0)}, ...cs.map(c => ({id: c.id, nombre: c.nombre, cuenta: c.productos}))];
  });
  readonly hayFiltros = computed(() => !!(this.filtro().q || this.filtro().categoria || this.filtro().disponible !== null));
  readonly resumen = computed(() => {
    const n = this.pagina()?.totalElements;
    return n === undefined ? '' : `${n} ${n === 1 ? 'producto' : 'productos'}` + (this.hayFiltros() ? '' : ' en tu catálogo');
  });

  readonly titulo = computed(() => this.filtro().q ? 'Encontrados' : this.opciones().find(o => o.id === (this.filtro().categoria ?? 0))?.nombre ?? 'Todo');
  readonly textoVacio = computed(() => this.cargando() ? 'Cargando…' : this.hayFiltros() ? 'Nada coincide con tu búsqueda' : 'Crea tu primer producto');

  /** La categoría que sigue a la elegida, para recorrer el catálogo sin volver al arco. */
  readonly siguiente = computed(() => {
    const os = this.opciones(), id = this.filtro().categoria, pg = this.pagina();
    if (!id || this.filtro().q || (pg && pg.page < pg.totalPages - 1)) return null;
    return os[os.findIndex(o => o.id === id) + 1] ?? null;
  });

  constructor() {
    // En computador se abre en la primera categoría: la búsqueda va en todo el catálogo.
    const sub = this.buscar$.pipe(debounceTime(300)).subscribe(q => this.filtrar(this.escritorio() && q ? {q, categoria: null} : {q}));
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    this.filtro.set({
      q: q.get('q') ?? '', categoria: Number(q.get('categoria')) || null,
      disponible: q.get('disponible') === 'true' ? true : q.get('disponible') === 'false' ? false : null,
      page: Math.max(0, Number(q.get('page')) || 0)
    });
    const abrir = () => {
      const primera = this.categorias().find(c => c.productos > 0);
      if (this.escritorio() && primera && !this.hayFiltros() && !this.filtro().page) this.filtro.update(f => ({...f, categoria: primera.id}));
      this.cargar();
    };
    this.api.categorias().subscribe({next: c => { this.categorias.set(c); abrir(); }, error: abrir});
  }

  filtrar(cambio: Partial<FiltroProductos>): void {
    this.filtro.update(f => ({...f, ...cambio, page: 0}));
    this.anotarFiltros();
    this.cargar();
    if (this.escritorio()) this.arriba();
  }

  filtrarDisponible(valor: string): void {
    this.filtrar({disponible: valor === '' ? null : valor === 'true'});
  }

  irA(page: number): void {
    this.filtro.update(f => ({...f, page}));
    this.anotarFiltros();
    this.cargar();
    this.arriba();
  }

  private arriba(): void {
    (this.escritorio() ? document.getElementById('productos') : window)?.scrollTo({top: 0});
  }

  miles(n: number): string {
    return cop(n).slice(1);
  }

  cambiarPrecio(p: Producto, input: HTMLInputElement): void {
    const digitos = input.value.replace(/\D/g, '');
    const precio = digitos ? Math.min(Number(digitos), 999_999_999) : 0;
    this.vacio.set(digitos ? null : p.id);
    const next = new Map(this.cambios());
    if (digitos && precio !== p.precio) next.set(p.id, {producto: p, precio}); else next.delete(p.id);
    this.cambios.set(next);
    // La vista no reescribe el campo si el texto final es el mismo de antes («21.500a»).
    input.value = this.textoPrecio(p);
  }

  descartar(): void {
    this.cambios.set(new Map());
    this.cargar();
  }

  guardarPrecios(): void {
    this.guardando.set(true);
    this.error.set('');
    const cambios = [...this.cambios()].map(([id, {precio}]) => ({id, precio}));
    this.api.cambiarPrecios(cambios).subscribe({
      next: () => {
        this.aviso.set(cambios.length === 1 ? 'Precio guardado.' : `${cambios.length} precios guardados.`);
        this.cambios.set(new Map());
        this.guardando.set(false);
        this.cargar();
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.guardando.set(false);
      }
    });
  }

  disponible(p: Producto, e: Event): void {
    const input = e.target as HTMLInputElement, valor = input.checked;
    this.api.setDisponible(p.id, valor).subscribe({
      next: actualizado => this.pagina.update(pg => pg && {...pg, content: pg.content.map(x => x.id === p.id ? actualizado : x)}),
      error: err => {
        input.checked = !valor;
        this.error.set(apiMessage(err));
      }
    });
  }

  /**
   * Los filtros quedan en la URL: volver del formulario deja la lista donde estaba. Solo cuando la persona los cambia:
   * hecha al llegar datos, esta navegación cancela la de un toque que ya va en camino («+ Nuevo»).
   */
  private anotarFiltros(): void {
    const f = this.filtro();
    void this.router.navigate([], {
      queryParams: {q: f.q || null, categoria: f.categoria, disponible: f.disponible, page: f.page || null},
      replaceUrl: true
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.api.productos(this.filtro(), this.escritorio() ? POR_PAGINA_ESCRITORIO : POR_PAGINA).subscribe({
      next: pg => {
        this.pagina.set(pg);
        this.cargando.set(false);
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.cargando.set(false);
      }
    });
  }
}
