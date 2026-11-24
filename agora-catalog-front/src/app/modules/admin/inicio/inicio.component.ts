import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import QRCode from 'qrcode';

import {NegocioService} from '@app/core/services/negocio.service';
import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {CuadroMosaico, MosaicoComponent} from '@app/shared/components/vitrina/mosaico.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, AdminService, Dashboard, Estadisticas} from '../admin.service';
import {AgoraDiaComponent} from '../ruta/agora-dia.component';
import {CalleComponent} from '../ruta/calle.component';
import {Carro, cuadrosVendidos, fechaIso, RutaService, Tablero} from '../ruta/ruta.service';

/** Inicio del panel: cómo va el catálogo hoy y el link público con su QR. */
@Component({
  selector: 'app-inicio',
  imports: [NgTemplateOutlet, PanelShellComponent, AgoraDiaComponent, CalleComponent, MarcaAguaComponent, MosaicoComponent, RouterLink],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      <ng-template #grafico let-e>
              <div class="flex h-36 items-end gap-[3px] border-b-2 border-line-strong" role="img" [attr.aria-label]="resumenDias()">
                @for (d of e.porDia; track d.fecha) {
                  <div class="min-h-[2px] flex-1 rounded-t-full barra" [style.height.%]="d.visitas / maxVisitas() * 100"
                       [title]="fechaCorta(d.fecha) + ': ' + d.visitas + (d.visitas === 1 ? ' visita' : ' visitas')"></div>
                }
              </div>
              <div class="mt-1 flex justify-between text-sm sala-suave"><span>{{ fechaCorta(e.porDia[0].fecha) }}</span><span>Hoy</span></div>
      </ng-template>
      <ng-template #escaparate>
        <section class="escaparate" [class.!bg-[#2A231C]]="!escritorio()" aria-labelledby="estd-h">
          <h2 id="estd-h" class="font-display text-[19px] font-semibold leading-tight">Tu catálogo en los últimos {{ est()?.dias ?? 30 }} días</h2>
          @if (est(); as e) {
            @if (e.visitas || e.pedidos || e.whatsapp) {
            <dl class="grid grid-cols-3 gap-3">
              @for (t of totales(); track t.texto) {
                <div class="flex flex-col-reverse justify-end">
                  <dt class="text-sm leading-tight sala-suave">{{ t.texto }}</dt>
                  <dd class="font-display text-[34px] font-semibold leading-none">{{ t.valor }}</dd>
                </div>
              }
            </dl>
            @if (maxVisitas()) { <div><ng-container [ngTemplateOutlet]="grafico" [ngTemplateOutletContext]="{$implicit: e}" /></div> }
            } @else { <p class="sala-suave">Comparte tu link y mira quién entra.</p> }
          }
          @if (conRuta() || !escritorio()) {
            <div class="flex items-center gap-4">
              @if (qr()) { <img [src]="qr()" alt="Código QR del catálogo" width="140" height="140" class="shrink-0 rounded-xl bg-white"> }
              <div class="grid min-w-0 gap-2">
                <button type="button" class="btn min-h-11 border-transparent bg-[#F6F2EA] text-ink" (click)="copiar()">{{ copiado() ? 'Copiado' : 'Copiar el link' }}</button>
                @if (qr()) { <a class="btn-link inline-flex min-h-11 items-center justify-center" [href]="qr()" [download]="archivoQr()">Descargar QR</a> }
              </div>
            </div>
          }
          <input class="input en-escaparate" readonly [value]="link()" aria-label="Link público" (focus)="$any($event.target).select()">
          <ul class="grid grid-cols-2 gap-x-5 text-sm max-lg:text-[15px]" aria-label="Tu catálogo en cifras">
            @for (c of conteos(); track c.texto) {
              <li>
                @if (c.params) { <a class="btn-link inline-flex min-h-11 items-center" routerLink="/admin/productos" [queryParams]="c.params">{{ c.valor }} {{ c.breve }}</a> }
                @else { <span class="inline-flex min-h-11 items-center sala-suave">{{ c.valor }} {{ c.breve }}</span> }
              </li>
            }
          </ul>
        </section>
      </ng-template>
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="Hoy">
            <h1 class="truncate font-display text-[26px] font-semibold leading-tight text-white">Hola, {{ nombre() }}</h1>
            <p class="ayuda mb-5 mt-1 text-sm text-night-muted">{{ conRuta() ? 'Así va la venta de hoy.' : 'Así va tu catálogo hoy.' }}</p>
            @if (conRuta()) {
              @if (tablero(); as t) { <app-agora-dia [tablero]="t" [hoy]="true" [pegado]="true" /> }
              <section class="cesta" [class.sola]="!tablero()" aria-label="Salir a vender">
                <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                  <span class="font-display text-xl font-semibold">¿Con cuál carro sales?</span>
                </p>
                @if (carros().length) {
                  <div class="filas-altas" role="radiogroup" aria-label="Carro">
                    @for (c of carros(); track c.id) {
                      <div>
                        <button type="button" class="fila-alta" role="radio" [attr.aria-checked]="c.id === carro()?.id" (click)="carroId.set(c.id)">
                          <span class="min-w-0 flex-1">
                            <span class="titulo-fila">{{ c.nombre }}</span>
                            <span class="block text-sm text-muted">{{ !c.productos ? 'Vacío' : c.productos === 1 ? '1 producto' : c.productos + ' productos' }}</span>
                          </span>
                          <span class="punto" aria-hidden="true"></span>
                        </button>
                      </div>
                    }
                  </div>
                } @else { <app-marca-agua icono="tienda" texto="Véndele a la primera tienda" /> }
                @if (carro(); as c) {
                  @if (c.productos) {
                    <a class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" routerLink="/admin/pedidos/nuevo" [queryParams]="{carro: c.id}">Vender a una tienda</a>
                    <a class="btn-link mt-1 inline-flex min-h-11 shrink-0 items-center justify-center" [routerLink]="['/admin/carros', c.id]" [queryParams]="{cargar: 1}">Agregarle productos</a>
                  } @else {
                    <a class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" [routerLink]="['/admin/carros', c.id]" [queryParams]="{cargar: 1}">Llenar el carro</a>
                  }
                } @else {
                  <a class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" routerLink="/admin/pedidos/nuevo">Vender a una tienda</a>
                  <a class="btn-link mt-1 inline-flex min-h-11 shrink-0 items-center justify-center" routerLink="/admin/carros">Llenar un carro</a>
                }
              </section>
            } @else if (conRuta() === false && qr()) {
              <section class="cesta sola !mt-0" aria-label="Código QR">
                <p class="shrink-0 border-b border-line pb-2 font-display text-xl font-semibold">Tu link público</p>
                <div class="grid min-h-0 flex-1 place-content-center"><img [src]="qr()" alt="Código QR del catálogo" width="280" height="280" class="max-w-full"></div>
                <button type="button" class="btn btn-dark min-h-14 w-full shrink-0 rounded-xl text-lg" (click)="copiar()">{{ copiado() ? 'Copiado' : 'Copiar el link' }}</button>
                <a class="btn-link mt-1 inline-flex min-h-11 shrink-0 items-center justify-center" [href]="qr()" [download]="archivoQr()">Descargar QR</a>
              </section>
            }
          </aside>

          <div class="mesa llena">
            @if (error()) { <p class="alert-error mt-5" role="alert">{{ error() }}</p> }
            @if (conRuta()) {
              <section aria-labelledby="calle-h">
                <div class="flex min-h-20 items-center justify-between gap-4">
                  <h2 id="calle-h" class="font-display text-[30px] font-semibold leading-tight">Tu calle de hoy</h2>
                  <a class="btn min-h-12 rounded-full px-5" routerLink="/admin/rutas">Ver las rutas</a>
                </div>
                @if (tablero()?.pedidosDia?.length) { <app-calle [pedidos]="tablero()!.pedidosDia" [unaFila]="true" /> }
                @else { <div class="calle-vacia"><app-marca-agua icono="tienda" texto="Aquí se abre tu calle" class="!min-h-0" /></div> }
              </section>
            }
            <div class="crece grid grid-rows-[minmax(0,1fr)] gap-6 pt-7 xl:grid-cols-[minmax(0,1fr)_360px]">
              <section class="grid min-w-0 grid-rows-[auto_1fr]" aria-labelledby="fotos-h">
                @if (fotos().length) {
                  <h2 id="fotos-h" class="mb-3 font-display text-[26px] font-semibold leading-tight">{{ vendidos().length ? 'Lo más vendido hoy' : 'Productos más vistos' }}</h2>
                  <app-mosaico [cuadros]="fotos()" />
                } @else if (d(); as d) {
                  <h2 id="fotos-h" class="mb-3 font-display text-[26px] font-semibold leading-tight">Tu catálogo</h2>
                  <app-marca-agua icono="etiqueta" texto="Comparte tu link y mira quién entra" />
                }
              </section>
              @if (d()) {
                <ng-container [ngTemplateOutlet]="escaparate" />
              }
            </div>
            @if (vendidos().length && vistos().length) {
              <section class="pt-8" aria-labelledby="vis-h">
                <h2 id="vis-h" class="mb-3 font-display text-[26px] font-semibold leading-tight">Productos más vistos</h2>
                <app-mosaico [cuadros]="vistos()" />
              </section>
            }
          </div>
        </div>
      } @else {
      <header>
        <h1 class="page-title text-white">Hola, {{ nombre() }}</h1>
        <p class="mt-1 text-night-muted">{{ tablero() ? 'Así va la venta de hoy.' : 'Así va tu catálogo hoy.' }}</p>
      </header>

      @if (error()) { <p class="alert-error mt-6" role="alert">{{ error() }}</p> }

      <div class="mt-5 grid gap-6">
        @if (tablero(); as t) {
          <section aria-label="La venta de hoy">
            <app-agora-dia [tablero]="t" [hoy]="true" />
            <div class="mx-auto mt-4 grid max-w-xl grid-cols-2 gap-2">
              <a class="btn btn-luz col-span-2 min-h-14 rounded-2xl text-lg" routerLink="/admin/pedidos/nuevo">Vender a una tienda</a>
              <a class="btn btn-noche min-h-12" routerLink="/admin/carros">Llenar un carro</a>
              <a class="btn btn-noche min-h-12" routerLink="/admin/rutas">Ver las rutas</a>
            </div>
          </section>
          @if (t.pedidosDia.length) {
            <section class="papel min-w-0" aria-labelledby="calle-h">
              <h2 id="calle-h" class="mb-3 font-display text-2xl font-semibold">Tu calle de hoy</h2>
              <app-calle [pedidos]="t.pedidosDia" [unaFila]="true" />
            </section>
          }
        }
        @if (fotos().length) {
          <section aria-labelledby="fotos-h">
            <h2 id="fotos-h" class="mb-3 font-display text-2xl font-semibold text-white">{{ vendidos().length ? 'Lo más vendido hoy' : 'Productos más vistos' }}</h2>
            <app-mosaico [cuadros]="fotos()" />
          </section>
        }
        @if (d()) { <ng-container [ngTemplateOutlet]="escaparate" /> }
        @else if (!error()) { <p class="text-night-muted">Cargando…</p> }
        @if (vendidos().length && vistos().length) {
          <section aria-labelledby="vis-h">
            <h2 id="vis-h" class="mb-3 font-display text-2xl font-semibold text-white">Productos más vistos</h2>
            <app-mosaico [cuadros]="vistos()" />
          </section>
        }
      </div>
      }
    </app-panel-shell>
  `
})
export class InicioComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  private readonly negocio = inject(NegocioService);
  private readonly ruta = inject(RutaService);
  readonly links = ADMIN_LINKS;
  /** La venta de hoy; solo con el módulo de venta en ruta. */
  readonly tablero = signal<Tablero | null>(null);
  /** null: todavía no se sabe si el negocio vende en ruta. */
  readonly conRuta = signal<boolean | null>(null);
  readonly escritorio = escritorio();
  /** Los carros con los que se puede salir, primero los que ya llevan productos. */
  readonly carros = signal<Carro[]>([]);
  readonly carroId = signal(0);
  readonly carro = computed<Carro | null>(() => this.carros().find(c => c.id === this.carroId()) ?? this.carros()[0] ?? null);
  readonly vendidos = computed(() => cuadrosVendidos((this.tablero()?.productos ?? []).slice(0, 5)));
  readonly vistos = computed<CuadroMosaico[]>(() => (this.est()?.masVistos ?? []).map(p => ({
    id: p.id, titulo: p.nombre, foto: p.imagenThumbUrl, detalle: p.vistas === 1 ? '1 vista' : p.vistas + ' vistas', link: ['/admin/productos', p.id]
  })));
  readonly fotos = computed(() => this.vendidos().length ? this.vendidos() : this.vistos());
  readonly d = signal<Dashboard | null>(null);
  readonly est = signal<Estadisticas | null>(null);
  /** Lo que se ve en la repisa del catálogo; sin parámetros, no lleva a ningún lado. */
  readonly conteos = computed(() => {
    const d = this.d();
    return d ? [
      {texto: 'Productos', breve: d.productos === 1 ? 'producto' : 'productos', valor: d.productos, params: {}},
      {texto: 'Agotados', breve: d.agotados === 1 ? 'agotado' : 'agotados', valor: d.agotados, params: {disponible: 'false'}},
      {texto: 'Ofertas', breve: d.ofertasVigentes === 1 ? 'oferta' : 'ofertas', valor: d.ofertasVigentes, params: null},
      {texto: 'Sin foto', breve: 'sin foto', valor: d.sinFoto, params: {}}
    ] : [];
  });
  readonly maxVisitas = computed(() => Math.max(0, ...(this.est()?.porDia ?? []).map(d => d.visitas)));
  readonly totales = computed(() => {
    const e = this.est();
    return e ? [{texto: 'Visitas', valor: e.visitas}, {texto: 'Pedidos enviados', valor: e.pedidos}, {texto: 'Clics a WhatsApp', valor: e.whatsapp}] : [];
  });
  readonly resumenDias = computed(() => {
    const e = this.est();
    return e ? `Visitas por día en los últimos ${e.dias} días: ${e.visitas} en total, máximo ${this.maxVisitas()} en un día.` : '';
  });
  readonly error = signal('');
  readonly qr = signal('');
  readonly copiado = signal(false);

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly nombre = computed(() => (this.auth.usuario()?.nombre ?? '').split(' ')[0]);
  readonly link = computed(() => this.d() ? location.origin + this.d()!.linkPublico : '');
  readonly archivoQr = computed(() => `qr-${this.d()?.linkPublico.split('/').pop() ?? 'catalogo'}.png`);

  ngOnInit(): void {
    this.api.dashboard().subscribe({
      next: d => {
        this.d.set(d);
        QRCode.toDataURL(this.link(), {width: 640, margin: 2, color: {dark: '#1C1814', light: '#FFFFFF'}})
          .then(url => this.qr.set(url), () => this.qr.set(''));
      },
      error: err => this.error.set(apiMessage(err))
    });
    // Si fallan, el inicio sigue sirviendo sin ellas.
    this.negocio.cargarModulos().subscribe({
      next: m => {
        this.conRuta.set(m.has('VENTA_RUTA'));
        if (m.has('VENTA_RUTA')) {
          this.ruta.tablero(fechaIso(new Date())).subscribe({next: t => this.tablero.set(t), error: () => undefined});
          if (this.escritorio()) this.ruta.carros().subscribe({
            next: c => this.carros.set(c.filter(x => x.activo).sort((a, b) => Number(!!b.productos) - Number(!!a.productos))), error: () => undefined
          });
        }
        if (m.has('ESTADISTICAS')) this.api.estadisticas(30).subscribe({next: e => this.est.set(e), error: () => undefined});
      },
      error: () => this.conRuta.set(false)
    });
  }

  /** "2026-10-19" -> "19 oct". */
  fechaCorta(fecha: string): string {
    return new Date(fecha + 'T12:00:00').toLocaleDateString('es-CO', {day: 'numeric', month: 'short'}).replace('.', '');
  }

  copiar(): void {
    navigator.clipboard?.writeText(this.link()).then(() => this.copiado.set(true), () => undefined);
  }
}
