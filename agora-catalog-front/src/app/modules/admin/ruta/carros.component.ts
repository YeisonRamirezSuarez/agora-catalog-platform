import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {catchError, EMPTY, forkJoin, Subject, switchMap} from 'rxjs';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {ArcoComponent, OpcionArco} from '@app/shared/components/vitrina/arco.component';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {CuadroMosaico, MosaicoComponent} from '@app/shared/components/vitrina/mosaico.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, cop} from '../admin.service';
import {ListaPedidosComponent} from './lista-pedidos.component';
import {Carro, CarroDetalle, dia, repisas, RutaCarro, RutaService} from './ruta.service';

/** Carros de la venta en ruta: qué lleva cada uno y cuánto vale, y crear uno nuevo. */
@Component({
  selector: 'app-carros',
  imports: [PanelShellComponent, ArcoComponent, ListaPedidosComponent, MarcaAguaComponent, MosaicoComponent, FormsModule, RouterLink],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="Carros">
            <h1 class="font-display text-[26px] font-semibold leading-tight text-white">Carros</h1>
            <p class="ayuda mt-1 text-sm text-night-muted">Lo que lleva se descuenta solo con cada pedido.</p>
            @if (!cargando()) {
              <p class="ayuda mb-2 mt-4 font-semibold text-white">Elige el carro</p>
              <app-arco etiqueta="Carros" [opciones]="opciones()" [elegida]="elegido()" (elegir)="elegir($event)" />
              <section class="cesta" [attr.aria-label]="carro()?.nombre ?? 'Carro nuevo'">
                @if (carro(); as c) {
                  <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                    <span class="truncate font-display text-xl font-semibold">{{ c.nombre }}</span>
                    @if (!c.activo) { <span class="badge shrink-0 bg-wash text-muted">Inactivo</span> }
                    @else if (c.placa) { <span class="shrink-0 font-mono text-sm text-muted">{{ c.placa }}</span> }
                  </p>
                  @if (rutaActual(); as r) {
                    <p class="flex shrink-0 items-baseline justify-between gap-3 py-2">
                      <span class="text-muted">{{ tituloRuta(r) }}</span>
                      <span class="font-display text-2xl font-semibold"><span class="sr-only">Vendido </span>{{ cop(vendido()) }}</span>
                    </p>
                  }
                  @if (rutaActual()?.pedidos?.length) { <app-lista-pedidos etiqueta="Pedidos de la ruta" [pedidos]="rutaActual()!.pedidos" /> }
                  @else { <app-marca-agua icono="tienda" texto="Véndele a la primera tienda" /> }
                  @if (c.activo && c.productos) {
                    <a class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" routerLink="/admin/pedidos/nuevo" [queryParams]="{carro: c.id}" [attr.aria-label]="'Vender desde ' + c.nombre">Vender a una tienda</a>
                  } @else if (c.activo) {
                    <button type="button" class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" disabled>Vender a una tienda</button>
                  }
                  <a class="btn-link mt-1 inline-flex min-h-11 shrink-0 items-center justify-center" [routerLink]="['/admin/carros', c.id]" [attr.aria-label]="'Abrir ' + c.nombre">Abrir el carro</a>
                } @else {
                  <form class="flex min-h-0 flex-1 flex-col gap-3" (ngSubmit)="crear()">
                    <p class="shrink-0 border-b border-line pb-2 font-display text-xl font-semibold">Carro nuevo</p>
                    <div class="field"><label for="n-nom">Nombre</label>
                      <input class="input" id="n-nom" name="nombre" [(ngModel)]="nombre" placeholder="Carro sur" maxlength="60"></div>
                    <div class="field"><label for="n-pla">Placa (opcional)</label>
                      <input class="input" id="n-pla" name="placa" [(ngModel)]="placa" maxlength="15"></div>
                    <app-marca-agua texto="Dale un nombre y llénalo" />
                    <button class="btn btn-dark mt-auto min-h-14 w-full shrink-0 rounded-xl text-lg" [disabled]="!nombre.trim() || creando()">{{ creando() ? 'Creando…' : 'Agregar carro' }}</button>
                  </form>
                }
              </section>
            }
          </aside>

          <div class="mesa llena">
            <div class="sticky top-0 z-10 -mx-6 bg-white px-6 py-5">
              <div class="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 class="mr-auto truncate font-display text-3xl font-semibold">{{ carro()?.nombre ?? 'Tus carros' }}</h2>
                @if (carro(); as c) {
                  <button type="button" class="btn min-h-12 rounded-full px-5" (click)="elegir(0)">+ Carro nuevo</button>
                  @if (c.activo && c.productos) { <a class="btn min-h-12 rounded-full px-5" [routerLink]="['/admin/carros', c.id]" [queryParams]="{cargar: 1}">+ Agregar productos</a> }
                }
              </div>
              @if (carro(); as c) {
                @if (c.productos) { <p class="text-muted">{{ c.productos === 1 ? '1 producto' : c.productos + ' productos' }} · <b class="text-ink">{{ cop(c.valor) }}</b> a precio de catálogo</p> }
              }
              @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }
              @if (eliminado()) { <p class="alert-ok mt-3" role="status">«{{ eliminado() }}» eliminado. Sus pedidos siguen en el historial.</p> }
            </div>
            @if (carro(); as c) {
              @if (c.productos) {
                @if (repisas().length) { <app-mosaico class="crece" [cuadros]="cuadros()" /> }
                @else if (!error()) { <p class="text-muted">Cargando…</p> }
              } @else {
                <div class="grid justify-items-center gap-6 py-24 text-center">
                  <app-marca-agua texto="Llena el carro con lo que vas a llevar" class="!min-h-0" />
                  @if (c.activo) { <a class="btn btn-dark min-h-14 rounded-xl px-8 text-lg" [routerLink]="['/admin/carros', c.id]" [queryParams]="{cargar: 1}">Agregar productos</a> }
                </div>
              }
            } @else if (carros().length) {
              <div class="crece mosaico parejo" [style.--n]="carros().length < 4 ? carros().length : 3">
                @for (c of carros(); track c.id) {
                  <button type="button" class="cuadro sin-foto text-left" [class.opacity-60]="!c.activo" (click)="elegir(c.id)">
                    <span class="inicial-cuadro" aria-hidden="true">{{ c.nombre.charAt(c.nombre.lastIndexOf(' ') + 1).toUpperCase() }}</span>
                    <span class="rotulo-cuadro">
                      <span class="titulo-cuadro">{{ c.nombre }}</span>
                      <span class="pie-cuadro"><span>{{ !c.activo ? 'Inactivo' : !c.productos ? 'Vacío' : c.productos === 1 ? '1 producto' : c.productos + ' productos' }}</span>@if (c.productos) { <b>{{ cop(c.valor) }}</b> }</span>
                    </span>
                  </button>
                }
              </div>
            } @else if (cargando()) { <p class="text-muted">Cargando…</p> }
            @else { <app-marca-agua texto="Agrega tu primer carro" /> }
          </div>
        </div>
      } @else {
      <header>
        <h1 class="page-title text-white">Carros</h1>
        <p class="mt-1 max-w-2xl text-night-muted">Elige con cuál sales a vender.</p>
      </header>

      @if (error()) { <p class="alert-error mt-4" role="alert">{{ error() }}</p> }
      @if (eliminado()) { <p class="alert-ok mt-4" role="status">«{{ eliminado() }}» eliminado. Sus pedidos siguen en el historial.</p> }

      @if (carros().length) {
        <ul class="mt-4 grid min-h-[calc(100dvh-420px)] auto-rows-fr gap-3 sm:min-h-0 sm:grid-cols-2">
          @for (c of carros(); track c.id) {
            <li class="cuadro sin-foto carro-fila" [class.opacity-60]="!c.activo">
              <span class="inicial-cuadro" aria-hidden="true">{{ c.nombre.charAt(c.nombre.lastIndexOf(' ') + 1).toUpperCase() }}</span>
              <a class="tocar" [routerLink]="['/admin/carros', c.id]" [attr.aria-label]="'Abrir ' + c.nombre"></a>
              <div class="rotulo-cuadro">
                <span class="titulo-cuadro">{{ c.nombre }}</span>
                <span class="flex items-end justify-between gap-3">
                  <span class="min-w-0 leading-snug text-[#E5DBCB]">
                    {{ !c.activo ? 'Inactivo' : !c.productos ? 'Vacío' : c.productos === 1 ? '1 producto' : c.productos + ' productos' }}@if (c.placa) { · <span class="font-mono text-sm">{{ c.placa }}</span> }
                    @if (c.productos) { <b class="block text-lg tabular-nums text-white">{{ cop(c.valor) }}</b> }
                  </span>
                  @if (c.activo && c.productos) {
                    <a class="btn btn-luz min-h-12 shrink-0" routerLink="/admin/pedidos/nuevo" [queryParams]="{carro: c.id}" [attr.aria-label]="'Vender desde ' + c.nombre">Vender</a>
                  } @else if (c.activo) {
                    <a class="btn min-h-12 shrink-0 border-white/40 bg-transparent text-white hover:bg-white/10" [routerLink]="['/admin/carros', c.id]" [queryParams]="{cargar: 1}" [attr.aria-label]="'Llenar ' + c.nombre">Llenar</a>
                  }
                </span>
              </div>
            </li>
          }
        </ul>
      } @else if (cargando()) { <p class="mt-6 text-night-muted">Cargando…</p> }
      @else { <app-marca-agua class="noche my-10" texto="Agrega tu primer carro" /> }

      @if (!cargando()) {
        <details class="papel plegable mt-3" [open]="!carros().length">
          <summary>Carro nuevo</summary>
          <form class="mt-3 grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end" (ngSubmit)="crear()">
            <div class="field"><label for="n-nom">Nombre</label>
              <input class="input" id="n-nom" name="nombre" [(ngModel)]="nombre" placeholder="Carro sur" maxlength="60"></div>
            <div class="field"><label for="n-pla">Placa (opcional)</label>
              <input class="input" id="n-pla" name="placa" [(ngModel)]="placa" maxlength="15"></div>
            <button class="btn btn-dark min-h-12" [disabled]="!nombre.trim() || creando()">{{ creando() ? 'Creando…' : 'Agregar carro' }}</button>
          </form>
        </details>
      }
      }
    </app-panel-shell>
  `
})
export class CarrosComponent implements OnInit {

  private readonly api = inject(RutaService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly links = ADMIN_LINKS;
  readonly cop = cop;

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly carros = signal<Carro[]>([]);
  readonly cargando = signal(true);
  readonly creando = signal(false);
  readonly error = signal('');
  readonly eliminado = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('eliminado') ?? '');
  readonly escritorio = escritorio();
  nombre = '';
  placa = '';

  /** El carro elegido en la rueda; 0: uno nuevo. */
  readonly elegido = signal(0);
  /** Lo que lleva el carro elegido y la ruta en que va; null mientras llega. */
  readonly detalle = signal<CarroDetalle | null>(null);
  readonly rutaActual = signal<RutaCarro | null>(null);
  private readonly elegir$ = new Subject<number>();

  readonly carro = computed(() => this.carros().find(c => c.id === this.elegido()) ?? null);
  /** «Carro nuevo» va primero para quedar al lado del primer carro. */
  readonly opciones = computed<OpcionArco[]>(() => [{id: 0, nombre: 'Carro nuevo'}, ...this.carros().map(c => ({id: c.id, nombre: c.nombre, cuenta: c.productos}))]);
  readonly vendido = computed(() => (this.rutaActual()?.pedidos ?? []).filter(p => p.estado !== 'ANULADO').reduce((t, p) => t + p.total, 0));
  readonly repisas = computed(() => repisas(this.detalle()?.stock ?? []).map(r => ({
    ...r, foto: r.items.find(s => s.imagenThumbUrl)?.imagenThumbUrl ?? null, valor: r.items.reduce((t, s) => t + s.cantidad * s.precio, 0)
  })));

  readonly cuadros = computed<CuadroMosaico[]>(() => this.repisas().map(r => ({
    id: r.id, titulo: r.nombre, foto: r.foto, valor: cop(r.valor), detalle: r.items.length === 1 ? '1 producto' : r.items.length + ' productos',
    link: ['/admin/carros', this.elegido()], params: {categoria: r.id}
  })));

  constructor() {
    const sub = this.elegir$.pipe(switchMap(id => forkJoin([this.api.carro(id), this.api.rutas(id, 0, 1)]).pipe(
      catchError(err => {
        this.error.set(apiMessage(err));
        return EMPTY;
      })
    ))).subscribe(([c, rutas]) => {
      this.detalle.set(c);
      this.rutaActual.set(rutas.content.find(r => !r.cerradaAt) ?? null);
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  elegir(id: number): void {
    this.elegido.set(id);
    if (this.detalle()?.id === id) return;
    this.detalle.set(null);
    this.rutaActual.set(null);
    this.error.set('');
    if (id) this.elegir$.next(id);
  }

  tituloRuta(r: RutaCarro): string {
    const d = dia(r.iniciadaAt);
    return `Ruta ${r.numero} de ${d === 'Hoy' || d === 'Ayer' ? d.toLowerCase() : 'el ' + d.toLowerCase()}`;
  }

  ngOnInit(): void {
    this.api.carros().subscribe({
      next: c => {
        this.carros.set(c);
        this.cargando.set(false);
        // En computador se abre con el que ya está listo para vender.
        if (this.escritorio()) this.elegir((c.find(x => x.activo && x.productos) ?? c[0])?.id ?? 0);
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.cargando.set(false);
      }
    });
  }

  crear(): void {
    this.creando.set(true);
    this.error.set('');
    this.api.crearCarro({nombre: this.nombre, placa: this.placa, activo: true}).subscribe({
      // Recién creado está vacío: lo siguiente es cargarlo.
      next: c => void this.router.navigate(['/admin/carros', c.id], {queryParams: {cargar: 1}}),
      error: err => {
        this.creando.set(false);
        this.error.set(apiMessage(err));
      }
    });
  }
}
