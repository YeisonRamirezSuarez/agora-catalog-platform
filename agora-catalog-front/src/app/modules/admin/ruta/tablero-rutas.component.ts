import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {RouterLink} from '@angular/router';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {MosaicoComponent} from '@app/shared/components/vitrina/mosaico.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, cop} from '../admin.service';
import {AgoraDiaComponent} from './agora-dia.component';
import {CalleComponent} from './calle.component';
import {
  cuadrosVendidos, dia, fechaHora, fechaIso, hora, PedidoDia, RutaDia, RutaService, Tablero
} from './ruta.service';

/** La calle de una ruta: sus tiendas en el orden en que se les vendió. */
export interface CalleRuta {
  id: number;
  titulo: string;
  ruta: RutaDia | null;
  pedidos: PedidoDia[];
}

/** Primero las rutas en curso; al final, los pedidos que no quedaron en ninguna ruta. */
export function callesDelDia(t: Tablero | null): CalleRuta[] {
  if (!t) return [];
  const pedidos = [...t.pedidosDia].reverse(), ids = new Set(t.rutas.map(r => r.id));
  const calles: CalleRuta[] = [...t.rutas].sort((a, b) => Number(!!a.cerradaAt) - Number(!!b.cerradaAt))
    .map(r => ({id: r.id, titulo: r.carroNombre, ruta: r, pedidos: pedidos.filter(p => p.rutaId === r.id)}));
  const sueltos = pedidos.filter(p => p.rutaId === null || !ids.has(p.rutaId));
  return sueltos.length ? [...calles, {id: 0, titulo: 'Otros pedidos', ruta: null, pedidos: sueltos}] : calles;
}

/**
 * Tablero de la venta en ruta, día por día: cuánto se vendió, las rutas de cada carro, lo más
 * vendido y, en la calle de cada ruta, sus pedidos.
 */
@Component({
  selector: 'app-tablero-rutas',
  imports: [NgTemplateOutlet, PanelShellComponent, AgoraDiaComponent, CalleComponent, MarcaAguaComponent, MosaicoComponent, RouterLink],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      <ng-template #dias>
        <div class="flex w-full items-center gap-2 sm:w-auto">
          <button type="button" class="btn btn-noche size-12 shrink-0 rounded-full p-0" aria-label="Día anterior" (click)="mover(-1)">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
          </button>
          <input class="input min-h-12 min-w-0 flex-1 rounded-full px-5 sm:w-48" type="date" aria-label="Día" [max]="hoy" [value]="fecha()"
                 (change)="irA($any($event.target).value)">
          <button type="button" class="btn btn-noche size-12 shrink-0 rounded-full p-0" aria-label="Día siguiente" [disabled]="fecha() >= hoy" (click)="mover(1)">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
          </button>
        </div>
      </ng-template>
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="El día">
            <div class="flex items-baseline justify-between gap-3">
              <h1 class="font-display text-[26px] font-semibold leading-tight text-white">Rutas</h1>
              @if (fecha() !== hoy) { <button type="button" class="link-noche min-h-11 text-sm" (click)="irA(hoy)">Ver hoy</button> }
            </div>
            <div class="en-noche mb-5 mt-3"><ng-container [ngTemplateOutlet]="dias" /></div>
            @if (tablero(); as t) {
              <app-agora-dia [tablero]="t" [hoy]="fecha() === hoy" [pegado]="true" />
            }
            <section class="cesta" [class.sola]="!tablero()" aria-label="Rutas del día">
              <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                <span class="font-display text-xl font-semibold">{{ titulo() }}</span>
                <a class="btn-link -my-2 inline-flex min-h-11 shrink-0 items-center text-sm" routerLink="/admin/carros">Ver los carros</a>
              </p>
              @if (tablero()?.rutas?.length) {
                <ul class="filas-altas" aria-label="Rutas del día">
                  @for (b of calles(); track b.id) {
                    @if (b.ruta; as r) {
                      <li>
                        <button type="button" class="fila-alta" (click)="verRuta(r.id)">
                          <span class="min-w-0 flex-1">
                            <span class="titulo-fila">{{ r.carroNombre }}</span>
                            <span class="block truncate text-sm text-muted">Ruta {{ r.numero }} · {{ r.pedidos === 1 ? '1 pedido' : r.pedidos + ' pedidos' }}</span>
                          </span>
                          <span class="shrink-0 text-right">
                            <b class="block tabular-nums">{{ cop(r.vendido) }}</b>
                            @if (!r.cerradaAt) { <span class="text-sm font-semibold text-ok-ink">En curso</span> }
                          </span>
                        </button>
                      </li>
                    }
                  }
                </ul>
              } @else if (tablero()) { <app-marca-agua icono="tienda" [texto]="fecha() === hoy ? 'Véndele a la primera tienda' : 'Un día sin rutas'" /> }
              @else { <span class="flex-1"></span> }
              @if (fecha() === hoy) {
                <a class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" routerLink="/admin/pedidos/nuevo">Vender a una tienda</a>
              }
            </section>
          </aside>

          <div class="mesa llena">
            @if (error()) { <p class="alert-error mt-5" role="alert">{{ error() }}</p> }
            @if (tablero(); as t) {
              @for (b of calles(); track b.id) {
                <section class="transition-opacity" [class.opacity-50]="cargando()" [attr.id]="'ruta-' + b.id" [attr.aria-label]="b.titulo">
                  <header class="sticky top-0 z-10 -mx-6 flex min-h-16 flex-wrap items-center gap-x-3 bg-white/95 px-6 py-3">
                    <h2 class="font-display text-[26px] font-semibold leading-tight">
                      @if (b.ruta && !b.ruta.carroEliminado) { <a class="inline-block py-1.5 no-underline hover:underline" [routerLink]="['/admin/carros', b.ruta.carroId]">{{ b.titulo }}</a> } @else { {{ b.titulo }} }
                    </h2>
                    @if (b.ruta; as r) {
                      <span class="text-muted">Ruta {{ r.numero }} · {{ salida(r) }}@if (r.cerradaAt) { a {{ hora(r.cerradaAt) }} }@if (r.carroEliminado) { · eliminado }</span>
                      @if (!r.cerradaAt) { <span class="badge bg-ok-soft text-ok-ink">En curso</span> }
                      <b class="ml-auto font-display text-[26px] font-semibold tabular-nums">{{ cop(r.vendido) }}</b>
                    }
                  </header>
                  @if (b.pedidos.length) { <app-calle class="pb-8" [pedidos]="b.pedidos" /> }
                  @else { <p class="pb-8 text-muted">Todavía sin pedidos.</p> }
                </section>
              } @empty { <app-marca-agua icono="calle" [texto]="fecha() === hoy ? 'Hoy todavía no sale ningún carro' : 'Ese día no salió ningún carro'" /> }
              @if (t.productos.length) {
                <section class="crece grid grid-rows-[auto_1fr] transition-opacity" [class.opacity-50]="cargando()" aria-labelledby="r-vendido">
                  <h2 id="r-vendido" class="mb-3 font-display text-[26px] font-semibold leading-tight">Lo más vendido</h2>
                  <app-mosaico [cuadros]="vendidos()" />
                </section>
              }
            } @else if (!error()) { <p class="pt-6 text-muted">Cargando…</p> }
          </div>
        </div>
      } @else {
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex w-full items-baseline justify-between gap-4 sm:w-auto">
          <h1 class="page-title text-white">Rutas</h1>
          @if (fecha() !== hoy) { <button type="button" class="link-noche min-h-11" (click)="irA(hoy)">Ver hoy</button> }
          @else { <b class="text-white">Hoy</b> }
        </div>
        <ng-container [ngTemplateOutlet]="dias" />
      </header>

      @if (error()) { <p class="alert-error mt-6" role="alert">{{ error() }}</p> }

      @if (tablero(); as t) {
        <div class="mt-5 grid gap-5 transition-opacity" [class.opacity-50]="cargando()">
          <app-agora-dia [tablero]="t" [hoy]="fecha() === hoy" />
          @for (b of calles(); track b.id) {
            <section class="papel min-w-0" [attr.aria-label]="b.titulo">
              <header class="mb-3 grid grid-cols-[1fr_auto] gap-x-3">
                <h2 class="font-display text-2xl font-semibold leading-tight">
                  @if (b.ruta && !b.ruta.carroEliminado) { <a class="-my-2 inline-block py-2 no-underline" [routerLink]="['/admin/carros', b.ruta.carroId]">{{ b.titulo }}</a> } @else { {{ b.titulo }} }
                </h2>
                @if (b.ruta; as r) {
                  <b class="text-right font-display text-2xl font-semibold leading-tight">{{ cop(r.vendido) }}</b>
                  <p class="text-muted" [class.col-span-2]="r.cerradaAt">Ruta {{ r.numero }} · {{ salida(r) }}@if (r.cerradaAt) { a {{ hora(r.cerradaAt) }} }@if (r.carroEliminado) { · eliminado }</p>
                  @if (!r.cerradaAt) { <span class="text-right text-[15px] font-semibold text-ok-ink">En curso</span> }
                }
              </header>
              @if (b.pedidos.length) { <app-calle [pedidos]="b.pedidos" /> }
              @else { <app-marca-agua class="py-4" icono="tienda" texto="Véndele a la primera tienda" /> }
            </section>
          } @empty { <app-marca-agua class="noche py-6" icono="calle" [texto]="fecha() === hoy ? 'Hoy todavía no sale ningún carro' : 'Ese día no salió ningún carro'" /> }
          @if (t.productos.length) {
            <section class="min-w-0" aria-labelledby="r-vendido">
              <h2 id="r-vendido" class="mb-3 font-display text-2xl font-semibold text-white">Lo más vendido</h2>
              <app-mosaico [cuadros]="vendidos()" />
            </section>
          }
        </div>
      } @else if (!error()) {
        <p class="mt-6 text-night-muted">Cargando…</p>
      }
      }
    </app-panel-shell>
  `
})
export class TableroRutasComponent implements OnInit {

  private readonly api = inject(RutaService);
  private readonly auth = inject(AuthService);
  readonly links = ADMIN_LINKS;
  readonly cop = cop;
  readonly hora = hora;
  readonly hoy = fechaIso(new Date());

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly fecha = signal(this.hoy);
  readonly tablero = signal<Tablero | null>(null);
  readonly error = signal('');
  readonly cargando = signal(false);
  readonly escritorio = escritorio();

  /** «Hoy», «Ayer» o «Lunes 9 de noviembre». */
  readonly titulo = computed(() => dia(this.fecha() + 'T12:00:00'));

  readonly vendidos = computed(() => cuadrosVendidos(this.tablero()?.productos ?? []));
  readonly calles = computed(() => callesDelDia(this.tablero()));

  /** Lleva a la calle de esa ruta. */
  verRuta(id: number): void {
    document.getElementById('ruta-' + id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  ngOnInit(): void {
    this.cargar();
  }

  irA(fecha: string): void {
    if (!fecha || fecha > this.hoy) return;
    this.fecha.set(fecha);
    this.cargar();
  }

  mover(dias: number): void {
    const d = new Date(this.fecha() + 'T12:00:00');
    d.setDate(d.getDate() + dias);
    this.irA(fechaIso(d));
  }

  /** La hora de salida; con el día si salió otro día (una ruta que sigue en curso desde antes). */
  salida(r: RutaDia): string {
    return fechaIso(new Date(r.iniciadaAt)) === this.fecha() ? hora(r.iniciadaAt) : 'salió el ' + fechaHora(r.iniciadaAt);
  }

  private cargar(): void {
    const fecha = this.fecha();
    this.cargando.set(true);
    this.error.set('');
    // Si mientras tanto se pasó a otro día, esta respuesta ya no sirve.
    this.api.tablero(fecha).subscribe({
      next: t => {
        if (fecha !== this.fecha()) return;
        this.tablero.set(t);
        this.cargando.set(false);
      },
      error: err => {
        if (fecha !== this.fecha()) return;
        this.tablero.set(null);
        this.cargando.set(false);
        this.error.set(apiMessage(err));
      }
    });
  }
}
