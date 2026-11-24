import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {catchError, debounceTime, EMPTY, map, merge, Subject, switchMap} from 'rxjs';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {ArcoComponent, OpcionArco} from '@app/shared/components/vitrina/arco.component';
import {ConsolaComponent} from '@app/shared/components/vitrina/consola.component';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {PiezaComponent} from '@app/shared/components/vitrina/pieza.component';
import {TecladoComponent} from '@app/shared/components/vitrina/teclado.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, AdminService, Categoria, cop, Producto, UnidadVenta} from '../admin.service';
import {ListaPedidosComponent} from './lista-pedidos.component';
import {familias, FichaVentaComponent, ItemFicha} from './ficha-venta.component';
import {
  abrevUnidad, cantidad, CarroDetalle, CarroForm, dia, FRACCIONABLES, hora, leerCantidad, numeroPedido, Repisa, repisas, RutaCarro, RutaItem,
  RutaService, StockItem
} from './ruta.service';

/** Una línea de la carga que se está armando (la cantidad es el texto tal como se escribe). */
interface LineaCarga {
  clave: string;
  productoId: number;
  nombre: string;
  presentacion: string | null;
  etiqueta: string | null;
  fraccionable: boolean;
  texto: string;
}

/** Una opción para agregar a la carga: el producto en su presentación principal o en otra. */
interface Opcion extends ItemFicha {
  producto: Producto;
  etiqueta: string | null;
}

/** Las rutas de un mismo día, juntas. */
interface DiaDeRutas {
  dia: string;
  rutas: RutaCarro[];
}

const RUTAS_POR_PAGINA = 10;
const PRODUCTOS_POR_PAGINA = 24;
/** En computador una categoría completa cabe en una página: los que se llaman igual van en una sola ficha. */
const PRODUCTOS_POR_PAGINA_ESCRITORIO = 100;

/** Un carro: lo que lleva, agregar, cambiar o quitar productos, sus rutas por fecha y vaciarlo. */
@Component({
  selector: 'app-carro-detalle',
  imports: [NgTemplateOutlet, PanelShellComponent, FichaVentaComponent, ArcoComponent, ConsolaComponent, ListaPedidosComponent, MarcaAguaComponent, PiezaComponent, TecladoComponent, FormsModule, RouterLink],
  template: `
    <app-panel-shell vitrina ancho [consola]="!!carro()" [subtitle]="empresa()" [links]="links">
      @if (carro(); as c) {
      <ng-template #historial>
              <p class="mt-4 sala-suave lg:mt-0">Lo que cargó, vendió y le quedó al carro en cada salida.</p>
              @for (d of dias(); track d.dia) {
                <h2 class="mt-6 font-display text-2xl font-semibold sala-fuerte">{{ d.dia }}</h2>
                <div class="mt-3 grid items-start gap-3 xl:grid-cols-2">
                @for (r of d.rutas; track r.id) {
                  <article class="sombra-tiquete min-w-0"><div class="tiquete sm:px-6">
                    <header class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b-2 border-dashed border-line-strong pb-3">
                      <p class="font-display text-xl font-semibold">
                        Ruta {{ r.numero }}
                        <span class="font-sans text-base font-normal text-muted">{{ hora(r.iniciadaAt) }}@if (r.cerradaAt) { a {{ hora(r.cerradaAt) }} }</span>
                        @if (!r.cerradaAt) { <span class="badge ml-1 bg-ok-soft font-sans text-ok-ink">En curso</span> }
                      </p>
                      <p class="text-muted">{{ r.pedidos.length === 1 ? '1 pedido' : r.pedidos.length + ' pedidos' }}@if (r.pedidos.length) { · <b class="text-ink tabular-nums">{{ cop(vendidoEn(r)) }}</b> }</p>
                    </header>
                    @if (r.items.length) {
                      <table class="mt-3 w-full text-[15px]">
                        <thead>
                          <tr class="text-sm text-muted">
                            <th class="pb-1 text-left font-semibold">Producto</th>
                            @if (trae(r)) { <th class="w-14 pb-1 text-right font-semibold">Traía</th> }
                            <th class="w-14 pb-1 text-right font-semibold">Cargó</th>
                            <th class="w-16 pb-1 text-right font-semibold">Vendió</th>
                            <th class="w-14 pb-1 text-right font-semibold">{{ r.cerradaAt ? 'Quedó' : 'Lleva' }}</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (i of itemsDe(r); track $index) {
                            <tr class="border-t border-line align-top">
                              <td class="py-2 pr-2">
                                <span class="font-semibold">{{ i.nombre }}</span>
                                <span class="text-muted"> · {{ i.presentacion ?? abrevItem(i) }}</span>
                                @if (i.quitado) { <span class="block text-sm text-muted">{{ cant(i.quitado) }} se bajaron del carro</span> }
                              </td>
                              @if (trae(r)) { <td class="py-2 text-right tabular-nums">{{ i.traia ? cant(i.traia) : '—' }}</td> }
                              <td class="py-2 text-right tabular-nums">{{ i.cargado ? cant(i.cargado) : '—' }}</td>
                              <td class="py-2 text-right tabular-nums">{{ i.vendido ? cant(i.vendido) : '—' }}</td>
                              <td class="py-2 text-right font-semibold tabular-nums">{{ cant(i.queda) }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                      @if (r.items.length > CORTAS) {
                        <button type="button" class="btn-link mt-2 min-h-11" [attr.aria-expanded]="completas().has(r.id)" (click)="verItems(r.id)">
                          {{ completas().has(r.id) ? 'Ver menos productos' : 'Ver los ' + r.items.length + ' productos' }}
                        </button>
                      }
                    } @else {
                      <p class="mt-2 text-muted">Todavía no tiene productos.</p>
                    }
                    @if (r.pedidos.length) {
                      <button type="button" class="btn mt-3 w-full" [attr.aria-expanded]="abiertas().has(r.id)" (click)="verPedidos(r.id)">
                        {{ abiertas().has(r.id) ? 'Ocultar pedidos' : 'Ver pedidos (' + r.pedidos.length + ')' }}
                      </button>
                    }
                    @if (r.pedidos.length && abiertas().has(r.id)) {
                      <ul class="mt-2 divide-y divide-line">
                        @for (p of r.pedidos; track p.id) {
                          <li>
                            <a class="grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-3 py-2 no-underline hover:bg-wash"
                               [routerLink]="['/admin/pedidos', p.id]" [attr.aria-label]="'Ver pedido ' + numero(p.numero) + ' a ' + p.tiendaNombre">
                              <span class="min-w-0">
                                <span class="block truncate font-semibold">{{ p.tiendaNombre }}</span>
                                <span class="block text-sm text-muted">{{ numero(p.numero) }} · {{ hora(p.createdAt) }}@if (p.estado === 'ANULADO') { · anulado }</span>
                              </span>
                              <span class="font-semibold tabular-nums" [class.line-through]="p.estado === 'ANULADO'">{{ cop(p.total) }}</span>
                            </a>
                          </li>
                        }
                      </ul>
                      <p class="mt-2 flex justify-between border-t-2 border-ink pt-2">
                        <span class="font-semibold">Vendido en esta ruta</span>
                        <b class="tabular-nums">{{ cop(vendidoEn(r)) }}</b>
                      </p>
                    }
                  </div></article>
                }
                </div>
              } @empty {
                <app-marca-agua class="my-16" [class.noche]="!escritorio()" icono="calle" texto="Su primera salida se verá aquí" />
              }
              @if (hayMasRutas()) {
                <button type="button" class="btn btn-noche mt-4 w-full" [disabled]="cargandoRutas()" (click)="masRutas()">
                  {{ cargandoRutas() ? 'Cargando…' : 'Ver rutas anteriores' }}
                </button>
              }

              <section class="mt-10 grid gap-2 border-t border-white/15 pt-6">
                <h2 class="font-semibold sala-fuerte">Eliminar este carro</h2>
                @if (c.stock.length) {
                  <p class="sala-suave">Todavía lleva mercancía. Vacíalo primero («Vaciar carro») para poder eliminarlo.</p>
                } @else {
                  <p class="sala-suave">Desaparece de tus carros y de «Nuevo pedido». Los pedidos que hiciste desde él no se borran.</p>
                }
                <button type="button" class="btn btn-noche justify-self-start sala-peligro" [disabled]="!!c.stock.length || ocupado()" (click)="eliminar()">Eliminar carro</button>
              </section>
      </ng-template>
        @if (escritorio()) {
          <div class="puesto">
            <aside class="mando" aria-label="Carro">
              <div class="flex items-center justify-between gap-3">
                <a class="link-noche inline-flex min-h-11 items-center text-sm" routerLink="/admin/carros">← Carros</a>
                <button type="button" class="link-noche min-h-11 text-sm" (click)="abrirEditar()">Editar carro</button>
              </div>
              <h1 class="truncate font-display text-[26px] font-semibold leading-tight text-white">{{ c.nombre }}</h1>
              <p class="mt-1 text-sm text-night-muted">
                @if (c.placa) { <span class="font-mono">{{ c.placa }}</span> · }
                {{ c.productos === 1 ? '1 producto' : c.productos + ' productos' }} · {{ cop(c.valor) }}
                @if (!c.activo) { · <span class="badge bg-wash text-muted">Inactivo</span> }
              </p>
              @if (!c.activo) { <p class="mt-2 text-sm text-night-muted">Actívalo en «Editar carro» para agregarle productos.</p> }
              <div class="mt-4 flex gap-1 rounded-full bg-black/40 p-1" role="group" aria-label="Qué ver">
                <button type="button" class="placa flex-1 justify-center" [class.activa]="vista() === 'lleva'" [attr.aria-pressed]="vista() === 'lleva'" (click)="vista.set('lleva')">Lo que lleva</button>
                <button type="button" class="placa flex-1 justify-center" [class.activa]="vista() === 'rutas'" [attr.aria-pressed]="vista() === 'rutas'" (click)="vista.set('rutas')">Rutas</button>
              </div>
              @if (c.stock.length) {
                <p class="mb-2 mt-4 font-semibold text-white">Elige la categoría</p>
                <app-arco [opciones]="opcionesStock()" [elegida]="categoria()" (elegir)="elegirCategoria($event)" />
              }
              <section class="cesta" [class.sola]="!c.stock.length" aria-label="Ruta">
                <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                  @if (rutaActual(); as r) {
                    <span class="font-display text-xl font-semibold">Ruta {{ r.numero }} de {{ diaMin(r.iniciadaAt) }}</span>
                    <span class="shrink-0 text-sm text-muted">salió {{ hora(r.iniciadaAt) }}</span>
                  } @else { <span class="font-display text-xl font-semibold">Ruta</span> }
                </p>
                @if (rutaActual(); as r) {
                  <p class="flex shrink-0 items-baseline justify-between gap-3 py-2">
                    <span class="text-muted">{{ r.pedidos.length === 1 ? '1 pedido' : r.pedidos.length + ' pedidos' }}</span>
                    <span class="font-display text-2xl font-semibold"><span class="sr-only">Vendido </span>{{ cop(vendidoEn(r)) }}</span>
                  </p>
                }
                @if (rutaActual()?.pedidos?.length) {
                  <app-lista-pedidos etiqueta="Pedidos de la ruta" [pedidos]="rutaActual()!.pedidos" />
                } @else {
                  <app-marca-agua icono="tienda" texto="Véndele a la primera tienda" />
                }
                @if (!c.stock.length) {
                  <button type="button" class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" disabled>Vender a una tienda</button>
                } @else if (c.activo) {
                  <a class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" routerLink="/admin/pedidos/nuevo" [queryParams]="{carro: c.id}">Vender a una tienda</a>
                }
                @if (puedeNuevaRuta()) {
                  <button type="button" class="btn-link mt-1 min-h-11 shrink-0" [disabled]="!c.activo || ocupado()" (click)="nuevaRutaAbierta.set(true)">Empezar ruta nueva</button>
                }
              </section>
            </aside>

            <div class="mesa" id="repisas">
              <div class="sticky top-0 z-10 -mx-6 bg-white px-6 py-5">
                <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h2 class="mr-auto font-display text-3xl font-semibold">{{ vista() === 'rutas' ? 'Rutas' : titulo() }}</h2>
                  @if (vista() === 'lleva') {
                    @if (c.stock.length) {
                      <input class="input min-h-12 min-w-40 max-w-sm flex-1 rounded-full px-5" type="search" [placeholder]="'Buscar entre ' + c.stock.length + (c.stock.length === 1 ? ' producto' : ' productos')" aria-label="Buscar en el carro"
                             [value]="filtro()" (input)="filtro.set($any($event.target).value)">
                      <button type="button" class="btn min-h-12 rounded-full px-5" [disabled]="!c.activo" (click)="abrirCarga()">+ Agregar productos</button>
                    }
                  }
                </div>
                @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }
                @if (aviso()) { <p class="alert-ok mt-3" role="status">{{ aviso() }}</p> }
              </div>
              @if (vista() === 'lleva') {
                @for (r of mostradas(); track r.id) {
                  <section class="mb-10" [attr.aria-label]="r.nombre">
                    @if (mostradas().length > 1) { <h3 class="mb-4 font-display text-xl font-semibold">{{ r.nombre }}</h3> }
                    <div class="fichas venta">
                      @for (f of familias(r.items); track clave(f[0].productoId, f[0].presentacion)) {
                        <app-ficha-venta accion="Cambiar" [items]="f" [puesto]="lleva" [nota]="notaLleva" (escribir)="editarFila($event)" />
                      }
                    </div>
                  </section>
                } @empty {
                  @if (c.stock.length) { <p class="py-14 text-center text-muted">Nada coincide con «{{ filtro() }}».</p> }
                  @else {
                    <div class="grid justify-items-center gap-6 py-24 text-center">
                      <app-marca-agua texto="Llena el carro con lo que vas a llevar" />
                      <button type="button" class="btn btn-dark min-h-14 rounded-xl px-8 text-lg" [disabled]="!c.activo" (click)="abrirCarga()">Agregar productos</button>
                    </div>
                  }
                }
                @if (c.stock.length) {
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    @if (siguiente(); as sig) { <button type="button" class="btn min-h-12 px-6" (click)="elegirCategoria(sig.id)">Seguir con {{ sig.nombre }}</button> }
                    <button type="button" class="btn-link ml-auto min-h-11" [disabled]="ocupado()" (click)="descargar()">Vaciar carro</button>
                  </div>
                }
              } @else { <ng-container [ngTemplateOutlet]="historial" /> }
            </div>
          </div>
        } @else {
          <div class="min-w-0">
            <div class="-mt-2 flex items-center justify-between gap-4">
              <a class="link-noche inline-flex min-h-11 items-center text-sm" routerLink="/admin/carros">← Carros</a>
              <button type="button" class="link-noche min-h-11 text-sm" (click)="abrirEditar()">Editar carro</button>
            </div>
            <header>
                <h1 class="page-title text-white">{{ c.nombre }}</h1>
                <p class="mt-1 text-night-muted">
                  @if (c.placa) { <span class="font-mono">{{ c.placa }}</span> · }
                  {{ c.productos === 1 ? '1 producto' : c.productos + ' productos' }} · {{ cop(c.valor) }}
                  @if (rutaActual(); as r) { · <span class="whitespace-nowrap">ruta {{ r.numero }} de {{ diaMin(r.iniciadaAt) }}</span> }
                  @if (!c.activo) { · <span class="badge bg-wash text-muted">Inactivo</span> }
                </p>
            </header>

            @if (error()) { <p class="alert-error mt-4" role="alert">{{ error() }}</p> }
            @if (aviso()) { <p class="alert-ok sticky top-[60px] z-20 mt-4 shadow-lg" role="status">{{ aviso() }}</p> }

            <div class="mt-4 grid grid-cols-2 gap-2">
              <button type="button" class="btn btn-noche" [class.col-span-2]="!puedeNuevaRuta()" [disabled]="!c.activo" (click)="abrirCarga()">+ Agregar productos</button>
              @if (puedeNuevaRuta()) {
                <button type="button" class="btn btn-noche" [disabled]="!c.activo || ocupado()" (click)="nuevaRutaAbierta.set(true)">Empezar ruta nueva</button>
              }
            </div>
            @if (!c.activo) { <p class="mt-2 text-sm text-night-muted">El carro está inactivo: actívalo en «Editar carro» para agregarle productos.</p> }

            <div class="mt-3 flex gap-1 rounded-full bg-black/40 p-1" role="group" aria-label="Qué ver">
              <button type="button" class="placa flex-1 justify-center" [class.activa]="vista() === 'lleva'" [attr.aria-pressed]="vista() === 'lleva'" (click)="vista.set('lleva')">Lo que lleva</button>
              <button type="button" class="placa flex-1 justify-center" [class.activa]="vista() === 'rutas'" [attr.aria-pressed]="vista() === 'rutas'" (click)="vista.set('rutas')">Rutas</button>
            </div>

            @if (vista() === 'lleva') {
              @if (c.stock.length) {
                <div class="sticky top-14 z-10 -mx-4 bg-[#1A1611] px-4 py-3 sm:-mx-8 sm:px-8">
                  <input class="input min-h-12 rounded-full px-5" type="search" [placeholder]="'Buscar entre ' + c.stock.length + (c.stock.length === 1 ? ' producto' : ' productos')" aria-label="Buscar en el carro"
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
                      @for (f of familias(r.items); track clave(f[0].productoId, f[0].presentacion)) {
                        @if (f.length > 1) {
                          <app-ficha-venta accion="Cambiar" [items]="f" [puesto]="lleva" [nota]="notaLleva" (escribir)="editarFila($event)" />
                        } @else if (f[0]; as s) {
                        <app-pieza accion="Cambiar" [pasos]="false" [nombre]="s.nombre" [detalle]="s.etiqueta ?? s.presentacion" [foto]="s.imagenThumbUrl" [precio]="cop(s.precio)"
                                   [puesto]="cant(s.cantidad)" [nota]="queda(s)" (tocar)="editarFila(s)" />
                        }
                      }
                    </div>
                  </section>
                } @empty {
                  @if (c.stock.length) { <p class="py-14 text-center text-night-muted">Nada coincide con «{{ filtro() }}».</p> }
                  @else {
                    <div class="grid min-h-[44dvh] content-center">
                      <app-marca-agua class="noche" texto="Llena el carro con lo que vas a llevar" />
                    </div>
                  }
                }
              </div>
              @if (c.stock.length) {
                <button type="button" class="btn btn-noche mt-8" [disabled]="ocupado()" (click)="descargar()">Vaciar carro</button>
              }
            } @else {
              <ng-container [ngTemplateOutlet]="historial" />
            }
          </div>
        }

        <app-consola [opciones]="opcionesStock()" [elegida]="categoria()" (elegir)="elegirCategoria($event)">
          <span izq class="block leading-tight">
            <span class="block truncate text-xl font-bold tabular-nums text-white">{{ cop(vendidoHoy()) }}</span>
            <span class="block text-sm text-night-muted">vendido</span>
          </span>
          @if (c.stock.length && c.activo) {
            <a der class="btn btn-luz min-h-12 w-full max-w-[130px] px-2" routerLink="/admin/pedidos/nuevo" [queryParams]="{carro: c.id}">Vender</a>
          } @else {
            <button der type="button" class="btn btn-luz min-h-12 w-full max-w-[130px] px-2" [disabled]="!c.activo" (click)="abrirCarga()">Agregar</button>
          }
        </app-consola>
      } @else {
        @if (error()) { <p class="alert-error mt-6" role="alert">{{ error() }}</p> }
        @else { <p class="mt-6 text-night-muted">Cargando…</p> }
      }

      @if (fila(); as s) {
        <app-teclado [nombre]="s.nombre" [detalle]="(s.etiqueta ?? s.presentacion ? (s.etiqueta ?? s.presentacion) + ' · ' : '') + 'lleva ' + cant(s.cantidad) + ' ' + unidad(s)" [unidad]="unidad(s)"
                     [inicial]="texto(s.cantidad)" [fraccion]="fraccion(s)" [ocupado]="ocupado()" [fallo]="errorFila()" boton="Guardar" textoQuitar="Quitar del carro"
                     (aceptar)="guardarFila(s, $event)" (quitar)="quitarFila(s)" (cerrar)="fila.set(null)" />
      }

      <!-- Cargar productos: recorrer el catálogo por categorías o buscar, y armar la lista. -->
      @if (cargaAbierta()) {
        <div class="salon fixed inset-0 z-50 overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-label="Agregar productos">
          @if (escritorio()) {
            <div class="puesto entera">
              <aside class="mando" aria-label="Lo que vas a subir">
                <div class="mb-4 flex items-start justify-between gap-3">
                  <h2 class="min-w-0 font-display text-[26px] font-semibold leading-tight text-white">Agregar a {{ carro()?.nombre }}</h2>
                  <button type="button" class="btn btn-noche shrink-0" (click)="cerrarCarga()">Cancelar</button>
                </div>
                <p class="mb-2 font-semibold text-white">Elige la categoría</p>
                <app-arco [opciones]="opcionesCarga()" [elegida]="categoriaCarga()" (elegir)="elegirCategoriaCarga($event)" />
                <form class="cesta" (ngSubmit)="confirmarCarga()">
                  <p class="flex shrink-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                    <span class="font-display text-xl font-semibold">Vas a subir</span>
                    @if (lineas().length) { <span class="text-sm text-muted">{{ lineas().length === 1 ? '1 producto' : lineas().length + ' productos' }}</span> }
                  </p>
                  @if (errorCarga()) { <p class="alert-error mt-2 shrink-0" role="alert">{{ errorCarga() }}</p> }
                  @if (lineas().length) {
                    <ul class="min-h-0 flex-1 divide-y divide-line overflow-y-auto" aria-label="Productos a cargar">
                      @for (l of lineas(); track l.clave) {
                        <li class="flex items-center justify-between gap-3 py-1.5">
                          <span class="min-w-0 truncate font-semibold">{{ l.nombre }}@if (l.etiqueta) {<span class="font-normal text-muted"> {{ l.etiqueta }}</span>}</span>
                          <button type="button" class="btn min-w-14 shrink-0 px-3 tabular-nums" [class.!border-danger]="!valida(l)" [attr.aria-label]="'Cambiar cantidad de ' + l.nombre + ': ' + l.texto" (click)="tecleando.set(l)">{{ l.texto || '0' }}</button>
                        </li>
                      }
                    </ul>
                    <input class="input mt-2 shrink-0" name="nota" maxlength="200" [(ngModel)]="nota" placeholder="Nota (opcional)" aria-label="Nota (opcional)">
                  } @else { <app-marca-agua texto="Agrega productos al carro" /> }
                  <button class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" [disabled]="ocupado() || !lineas().length || !todasValidas()">{{ textoAgregar() }}</button>
                </form>
              </aside>
              <div class="mesa">
                <div class="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 py-5">
                  <h3 class="font-display text-3xl font-semibold">{{ busqueda().trim() ? 'Encontrados' : tituloCarga() }}</h3>
                  <input class="input min-h-12 w-full max-w-sm rounded-full px-5" type="search" placeholder="Buscar por nombre o código" aria-label="Buscar producto" autocomplete="off"
                         [value]="busqueda()" (input)="buscar($any($event.target).value)">
                </div>
                <div class="fichas venta" aria-label="Resultados">
                  @for (f of familias(opciones()); track f[0].productoId) {
                    <app-ficha-venta [items]="f" [puesto]="vaConCarga" [nota]="notaCarga" [error]="fallaCarga" (sumar)="sumarCarga($event.item, $event.delta)" (escribir)="tecleando.set(lineaDe($event))" />
                  }
                </div>
                @if (!opciones().length) { <p class="py-14 text-center text-muted">{{ buscando() ? 'Buscando…' : 'Ningún producto con ese nombre.' }}</p> }
                <div class="mt-8 flex flex-wrap gap-3">
                  @if (hayMasCarga()) { <button type="button" class="btn min-h-12 px-6" [disabled]="buscando()" (click)="traer(paginaCarga + 1)">{{ buscando() ? 'Cargando…' : 'Ver más productos' }}</button> }
                  @else if (siguienteCarga(); as sig) { <button type="button" class="btn min-h-12 px-6" (click)="elegirCategoriaCarga(sig.id)">Seguir con {{ sig.nombre }}</button> }
                </div>
              </div>
            </div>
          } @else {
            <header class="sticky top-0 z-20 bg-ink px-4 pb-3 pt-2 sm:px-8">
              <div class="flex items-center justify-between gap-3">
                <h2 class="min-w-0 truncate font-display text-xl font-semibold text-white sm:text-2xl">Agregar a {{ carro()?.nombre }}</h2>
                <button type="button" class="btn btn-noche shrink-0" (click)="cerrarCarga()">Cancelar</button>
              </div>
              <input class="input mt-2 min-h-12 rounded-full px-5" type="search" placeholder="Buscar por nombre o código" aria-label="Buscar producto" autocomplete="off"
                     [value]="busqueda()" (input)="buscar($any($event.target).value)">
            </header>
            <div class="px-4 pb-36 pt-4 sm:px-8">
              <h3 class="mb-3 font-display text-2xl font-semibold text-white">{{ busqueda().trim() ? 'Encontrados' : tituloCarga() }} <span class="font-sans text-base font-normal text-night-muted">{{ totalCarga() ?? '' }}</span></h3>
              <div class="repisas" aria-label="Resultados">
                @for (f of familias(opciones()); track f[0].productoId) {
                  @if (f.length > 1) {
                    <app-ficha-venta [items]="f" [puesto]="vaConCarga" [nota]="notaCarga" [error]="fallaCarga" (sumar)="sumarCarga($event.item, $event.delta)" (escribir)="tecleando.set(lineaDe($event))" />
                  } @else if (f[0]; as o) {
                  <app-pieza [nombre]="o.nombre" [detalle]="o.etiqueta" [foto]="o.imagenThumbUrl" [precio]="cop(o.precio)" [nota]="yaLleva(o)"
                             [puesto]="vaConCarga(o)" [error]="fallaCarga(o)"
                             (tocar)="sumarCarga(o, 1)" (sumar)="sumarCarga(o, $event)" (escribir)="tecleando.set(lineaDe(o))" />
                  }
                }
              </div>
              @if (!opciones().length) {
                <p class="py-14 text-center text-night-muted">{{ buscando() ? 'Buscando…' : 'Ningún producto con ese nombre.' }}</p>
              }
              @if (hayMasCarga()) {
                <button type="button" class="btn btn-noche mt-6 min-h-14 w-full rounded-2xl" [disabled]="buscando()" (click)="traer(paginaCarga + 1)">{{ buscando() ? 'Cargando…' : 'Ver más productos' }}</button>
              }
            </div>
            <app-consola [opciones]="opcionesCarga()" [elegida]="categoriaCarga()" (elegir)="elegirCategoriaCarga($event)">
              <span izq class="block leading-tight">
                <span class="block text-xl font-bold tabular-nums text-white">{{ lineas().length }}</span>
                <span class="block text-sm text-night-muted">{{ lineas().length === 1 ? 'producto' : 'productos' }}</span>
              </span>
              <button der type="button" class="btn btn-luz min-h-12 w-full max-w-[130px] px-2" [disabled]="!lineas().length" (click)="revisandoCarga.set(true)">Revisar</button>
            </app-consola>
          }
        </div>
        @if (revisandoCarga() && !escritorio()) {
          <div class="sombra-tiquete fixed inset-0 z-[55] flex items-end justify-center bg-black/70 px-2 pb-2 pt-6 lg:hidden" (click)="$event.target === $event.currentTarget ? revisandoCarga.set(false) : null">
            <div class="tiquete flex max-h-full w-full max-w-xl flex-col overflow-y-auto" role="dialog" aria-modal="true" aria-label="Revisar lo que vas a subir">
        <form class="contents" (ngSubmit)="confirmarCarga()">
          <p class="border-b-2 border-dashed border-line-strong pb-3 text-center font-display text-2xl font-semibold">Vas a subir</p>
          @if (errorCarga()) { <p class="alert-error mt-3" role="alert">{{ errorCarga() }}</p> }
          <ul class="min-h-24 divide-y divide-line" aria-label="Productos a cargar">
            @for (l of lineas(); track l.clave) {
              <li class="flex items-center justify-between gap-3 py-2">
                <span class="min-w-0">
                  <span class="block truncate font-semibold">{{ l.nombre }}</span>
                  @if (l.etiqueta) { <span class="block truncate text-sm text-muted">{{ l.etiqueta }}</span> }
                </span>
                <button type="button" class="btn min-w-16 shrink-0 px-3 text-lg tabular-nums" [class.!border-danger]="!valida(l)" [attr.aria-label]="'Cambiar cantidad de ' + l.nombre + ': ' + l.texto" (click)="tecleando.set(l)">{{ l.texto || '0' }}</button>
              </li>
            } @empty {
              <li class="py-8 text-center text-muted">Toca los productos que vas a subir al carro. Cada toque suma uno.</li>
            }
          </ul>
          @if (lineas().length) {
            <div class="field mt-2"><label for="c-not">Nota (opcional)</label>
              <input class="input" id="c-not" name="nota" maxlength="200" [(ngModel)]="nota" placeholder="Salida del lunes"></div>
          }
          <button class="btn btn-dark mt-4 min-h-14 shrink-0 rounded-2xl text-lg" [disabled]="ocupado() || !lineas().length || !todasValidas()">
            {{ textoAgregar() }}
          </button>
        </form>
              <button type="button" class="btn-link mt-2 min-h-11" (click)="revisandoCarga.set(false)">Seguir agregando</button>
            </div>
          </div>
        }
        @if (tecleando(); as l) {
          <app-teclado [nombre]="l.nombre" [detalle]="l.etiqueta ?? ''" [inicial]="l.texto" [fraccion]="l.fraccionable" [validar]="validarCarga" boton="Listo" textoQuitar="Quitar"
                       (aceptar)="escribirCarga(l, $event)" (quitar)="escribirCarga(l, '')" (cerrar)="tecleando.set(null)" />
        }
      }

      @if (nuevaRutaAbierta()) {
        <div class="sombra-tiquete fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-2 pb-2 pt-6 sm:items-center" (click)="$event.target === $event.currentTarget ? nuevaRutaAbierta.set(false) : null">
          <div class="tiquete grid max-h-full w-full max-w-md gap-4 overflow-y-auto sm:px-7" role="dialog" aria-modal="true" aria-label="Empezar ruta nueva">
            <h2 class="border-b-2 border-dashed border-line-strong pb-3 text-center font-display text-2xl font-semibold">Empezar ruta nueva</h2>
            @if (errorRuta()) { <p class="alert-error" role="alert">{{ errorRuta() }}</p> }
            @if (carro()?.stock?.length) {
              <p>De la ruta anterior le quedaron estos productos al carro:</p>
              <ul class="grid max-h-60 gap-1 overflow-y-auto rounded-xl bg-wash p-3">
                @for (s of carro()!.stock; track clave(s.productoId, s.presentacion)) {
                  <li class="flex justify-between gap-3">
                    <span class="min-w-0 truncate">{{ s.nombre }}@if (s.etiqueta ?? s.presentacion; as e) { <span class="text-muted"> · {{ e }}</span> }</span>
                    <span class="shrink-0 font-semibold tabular-nums">{{ cant(s.cantidad) }} {{ unidad(s) }}</span>
                  </li>
                }
              </ul>
              <p class="font-semibold">¿Los llevas en la ruta nueva?</p>
              <div class="grid gap-2">
                <button type="button" class="btn btn-dark min-h-14 rounded-2xl text-lg" [disabled]="ocupado()" (click)="empezarRuta(true)">Sí, siguen en el carro</button>
                <button type="button" class="btn min-h-12" [disabled]="ocupado()" (click)="empezarRuta(false)">No, bájalos del carro</button>
                <button type="button" class="btn-link min-h-11" (click)="nuevaRutaAbierta.set(false)">Cancelar</button>
              </div>
            } @else {
              <p class="text-muted">El carro está vacío: la ruta nueva empieza desde cero y enseguida le agregas lo que va a llevar.</p>
              <button type="button" class="btn btn-dark min-h-14 rounded-2xl text-lg" [disabled]="ocupado()" (click)="empezarRuta(true)">Empezar ruta</button>
              <button type="button" class="btn-link min-h-11" (click)="nuevaRutaAbierta.set(false)">Cancelar</button>
            }
          </div>
        </div>
      }

      @if (editando(); as f) {
        <div class="sombra-tiquete fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-2 pb-2 pt-6 sm:items-center" (click)="$event.target === $event.currentTarget ? editando.set(null) : null">
          <form class="tiquete grid max-h-full w-full max-w-md gap-4 overflow-y-auto sm:px-7" role="dialog" aria-modal="true" aria-label="Editar carro" (ngSubmit)="guardarCarro(f)">
            <h2 class="border-b-2 border-dashed border-line-strong pb-3 text-center font-display text-2xl font-semibold">Editar carro</h2>
            @if (errorEditar()) { <p class="alert-error" role="alert">{{ errorEditar() }}</p> }
            <div class="field"><label for="e-nom">Nombre</label><input class="input" id="e-nom" name="nombre" maxlength="60" [(ngModel)]="f.nombre"></div>
            <div class="field"><label for="e-pla">Placa</label><input class="input" id="e-pla" name="placa" maxlength="15" [(ngModel)]="f.placa"></div>
            <label class="inline-flex min-h-11 items-center gap-3 font-semibold">
              <input type="checkbox" class="switch" role="switch" name="activo" [(ngModel)]="f.activo">Activo
            </label>
            <button class="btn btn-dark min-h-14 rounded-2xl text-lg" [disabled]="ocupado() || !f.nombre.trim()">Guardar</button>
            <div class="flex items-center justify-between">
              <button type="button" class="btn-link min-h-11" (click)="editando.set(null)">Cancelar</button>
              <button type="button" class="btn-link min-h-11 !text-danger" (click)="eliminar()">Eliminar carro</button>
            </div>
          </form>
        </div>
      }
    </app-panel-shell>
  `
})
export class CarroDetalleComponent implements OnInit {

  private readonly api = inject(RutaService);
  private readonly admin = inject(AdminService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly links = ADMIN_LINKS;
  readonly cop = cop;
  readonly cant = cantidad;
  readonly hora = hora;
  readonly numero = numeroPedido;

  readonly familias = familias;
  /** En computador se trabaja con el mando a la izquierda y los productos a la derecha. */
  readonly escritorio = escritorio();
  readonly lleva = (s: StockItem) => cantidad(s.cantidad);
  /** «Lleva 24 und», o «44 de 50 und» si ya se vendió algo: cabe junto al botón de la ficha. */
  readonly notaLleva = (s: StockItem) => {
    const subio = this.subio(s), hay = cantidad(s.cantidad), und = abrevUnidad(s.unidadVenta, s.presentacion);
    return subio > s.cantidad ? `${hay} de ${cantidad(subio)} ${und}` : `Lleva ${hay} ${und}`;
  };
  readonly vaConCarga = (o: Opcion) => this.lineaDe(o)?.texto ?? '';
  readonly notaCarga = (o: Opcion) => this.yaLleva(o).replace('El carro lleva', 'Lleva');
  readonly fallaCarga = (o: Opcion) => {
    const l = this.lineaDe(o);
    return l && !this.valida(l) ? 'Revisa la cantidad' : '';
  };

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly carro = signal<CarroDetalle | null>(null);
  /** Rutas ya traídas (de la más reciente a la más vieja) y si quedan más por traer. */
  readonly rutas = signal<RutaCarro[]>([]);
  readonly hayMasRutas = signal(false);
  readonly cargandoRutas = signal(false);
  private paginaRutas = 0;

  /** Las rutas agrupadas por día. */
  readonly dias = computed<DiaDeRutas[]>(() => {
    const dias: DiaDeRutas[] = [];
    for (const r of this.rutas()) {
      const d = dia(r.iniciadaAt);
      if (dias.at(-1)?.dia === d) dias.at(-1)!.rutas.push(r);
      else dias.push({dia: d, rutas: [r]});
    }
    return dias;
  });
  readonly rutaActual = computed(() => this.rutas().find(r => !r.cerradaAt) ?? null);
  /** Hay algo que cerrar: la ruta que va tiene productos o el carro lleva algo. */
  readonly puedeNuevaRuta = computed(() => !!this.carro()?.stock.length || !!this.rutaActual()?.items.length);

  /** Lo que vendió la ruta en curso. */
  readonly vendidoHoy = computed(() => {
    const r = this.rutaActual();
    return r ? this.vendidoEn(r) : 0;
  });

  // Lo que lleva, por repisas
  readonly vista = signal<'lleva' | 'rutas'>('lleva');
  readonly filtro = signal('');
  /** La categoría elegida en el arco; 0: todas. */
  readonly categoria = signal(0);

  readonly opcionesStock = computed<OpcionArco[]>(() => {
    const stock = this.carro()?.stock ?? [];
    return [{id: 0, nombre: 'Todo', cuenta: stock.length}, ...repisas(stock).map(r => ({id: r.id, nombre: r.nombre, cuenta: r.items.length}))];
  });

  readonly mostradas = computed<Repisa<StockItem>[]>(() => {
    const stock = this.carro()?.stock ?? [], q = this.filtro().trim().toLowerCase();
    if (q) {
      const items = stock.filter(s => (s.nombre + ' ' + (s.etiqueta ?? s.presentacion ?? '') + ' ' + s.codigo).toLowerCase().includes(q));
      return items.length ? [{id: -2, nombre: 'Encontrados', items}] : [];
    }
    // Si se quitó el último producto de la categoría elegida, se ven todas.
    const grupos = repisas(stock), elegida = grupos.filter(r => r.id === this.categoria());
    return elegida.length ? elegida : grupos;
  });

  readonly titulo = computed(() => {
    const vistas = this.mostradas();
    return vistas.length === 1 ? vistas[0].nombre : vistas.length ? 'Todo' : 'Lo que lleva';
  });

  /** La categoría que sigue a la elegida, para recorrer sin volver al arco. */
  readonly siguiente = computed(() => this.filtro().trim() ? null : this.despues(this.opcionesStock(), this.categoria()));
  readonly siguienteCarga = computed(() => this.busqueda().trim() ? null : this.despues(this.opcionesCarga(), this.categoriaCarga()));

  private despues(opciones: OpcionArco[], id: number): OpcionArco | null {
    return id ? opciones[opciones.findIndex(o => o.id === id) + 1] ?? null : null;
  }

  readonly enRieles = computed(() => !this.filtro().trim() && this.mostradas().length > 1);

  /** Lo que tenía disponible cada producto en la ruta en curso, para decir «de 60». */
  private readonly subidos = computed(() => new Map((this.rutaActual()?.items ?? [])
    .map(i => [this.clave(i.productoId ?? 0, i.presentacion), i.traia + i.cargado])));

  elegirCategoria(id: number): void {
    this.vista.set('lleva');
    this.filtro.set('');
    this.categoria.set(id);
    setTimeout(() => {
      const repisas = document.getElementById('repisas');
      if (this.escritorio()) repisas?.scrollTo({top: 0}); else repisas?.scrollIntoView({block: 'start'});
    });
  }

  private subio(s: StockItem): number {
    return this.subidos().get(this.clave(s.productoId, s.presentacion)) ?? 0;
  }

  /** «Quedan 50 de 60 unidades». */
  queda(s: StockItem): string {
    const subio = this.subio(s);
    return subio > s.cantidad ? `Quedan ${cantidad(s.cantidad)} de ${cantidad(subio)}` : `Lleva ${cantidad(s.cantidad)} ${this.unidad(s)}`;
  }

  // Historial: las rutas largas muestran primero lo que se vendió.
  readonly CORTAS = 8;
  readonly completas = signal<Set<number>>(new Set());

  verItems(rutaId: number): void {
    this.completas.update(s => {
      const n = new Set(s);
      if (!n.delete(rutaId)) n.add(rutaId);
      return n;
    });
  }

  /** Alguno venía de la ruta anterior. */
  trae(r: RutaCarro): boolean {
    return r.items.some(i => i.traia);
  }

  itemsDe(r: RutaCarro): RutaItem[] {
    return this.completas().has(r.id) ? r.items : [...r.items].sort((a, b) => b.vendido - a.vendido).slice(0, this.CORTAS);
  }

  // Ruta nueva
  readonly nuevaRutaAbierta = signal(false);
  readonly errorRuta = signal('');
  /** Rutas con la lista de pedidos abierta (cerradas de entrada). */
  readonly abiertas = signal<Set<number>>(new Set());

  verPedidos(rutaId: number): void {
    this.abiertas.update(s => {
      const n = new Set(s);
      if (!n.delete(rutaId)) n.add(rutaId);
      return n;
    });
  }
  readonly error = signal('');
  readonly aviso = signal('');
  readonly ocupado = signal(false);

  // Carga
  readonly cargaAbierta = signal(false);
  readonly busqueda = signal('');
  readonly buscando = signal(false);
  readonly resultados = signal<Producto[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  /** La categoría que se recorre en la carga; 0: todas. */
  readonly categoriaCarga = signal(0);
  readonly totalCarga = signal<number | null>(null);
  readonly hayMasCarga = signal(false);
  readonly revisandoCarga = signal(false);
  readonly tecleando = signal<LineaCarga | null>(null);
  paginaCarga = 0;

  readonly opcionesCarga = computed<OpcionArco[]>(() => {
    const con = this.categorias().filter(c => c.productos > 0);
    return [{id: 0, nombre: 'Todo', cuenta: con.reduce((t, c) => t + c.productos, 0)}, ...con.map(c => ({id: c.id, nombre: c.nombre, cuenta: c.productos}))];
  });
  readonly tituloCarga = computed(() => this.categoriaCarga() ? this.opcionesCarga().find(o => o.id === this.categoriaCarga())?.nombre ?? '' : 'Todo el catálogo');
  readonly lineas = signal<LineaCarga[]>([]);
  readonly errorCarga = signal('');
  private readonly buscar$ = new Subject<void>();
  private readonly traer$ = new Subject<number>();
  nota = '';

  // Cambiar la cantidad de un producto del carro (una fila a la vez).
  readonly fila = signal<StockItem | null>(null);
  readonly errorFila = signal('');

  // Editar
  readonly editando = signal<CarroForm | null>(null);
  readonly errorEditar = signal('');

  private id = 0;

  /** Cada producto encontrado, en su presentación principal y en las otras. */
  readonly opciones = computed<Opcion[]>(() => this.resultados().flatMap(p => {
    const comun = {producto: p, productoId: p.id, codigo: p.codigo, nombre: p.nombre, unidadVenta: p.unidadVenta, imagenThumbUrl: p.imagenThumbUrl};
    return [
      {...comun, presentacion: null, etiqueta: p.presentacion, precio: p.precio},
      ...p.presentaciones.map(v => ({...comun, presentacion: v.nombre, etiqueta: v.nombre, precio: v.precio}))
    ];
  }));

  readonly textoAgregar = computed(() => {
    const n = this.lineas().length;
    return this.ocupado() ? 'Guardando…' : !n ? 'Agregar' : n === 1 ? 'Agregar 1 producto' : `Agregar ${n} productos`;
  });

  constructor() {
    const sub = merge(this.buscar$.pipe(debounceTime(250), map(() => 0)), this.traer$).pipe(
      switchMap(page => this.admin.productos({q: this.busqueda().trim(), categoria: this.categoriaCarga() || null, disponible: null, page}, this.escritorio() ? PRODUCTOS_POR_PAGINA_ESCRITORIO : PRODUCTOS_POR_PAGINA).pipe(
        catchError(err => {
          this.buscando.set(false);
          this.errorCarga.set(apiMessage(err));
          return EMPTY;
        })
      ))
    ).subscribe(pg => {
      this.resultados.update(rs => pg.page ? [...rs, ...pg.content] : pg.content);
      this.paginaCarga = pg.page;
      this.totalCarga.set(pg.totalElements);
      this.hayMasCarga.set(pg.page < pg.totalPages - 1);
      this.buscando.set(false);
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  ngOnInit(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.carro(this.id).subscribe({
      next: c => {
        this.carro.set(c);
        // En computador se empieza por la primera categoría: cabe en pantalla y se sigue con la próxima.
        if (this.escritorio()) this.categoria.set(Number(this.route.snapshot.queryParamMap.get('categoria')) || (this.opcionesStock()[1]?.id ?? 0));
        if (this.route.snapshot.queryParamMap.get('cargar') && c.activo) this.abrirCarga();
      },
      error: err => this.error.set(apiMessage(err, 'No encontramos este carro.'))
    });
    this.cargarRutas();
  }

  clave(productoId: number, presentacion: string | null): string {
    return productoId + '|' + (presentacion ?? '').toLowerCase();
  }

  fraccion(s: StockItem): boolean {
    return !s.presentacion && FRACCIONABLES.includes(s.unidadVenta);
  }

  unidad(s: StockItem): string {
    if (s.presentacion) return s.cantidad === 1 ? 'unidad' : 'unidades';
    const nombres: Record<UnidadVenta, [string, string]> = {
      UNIDAD: ['unidad', 'unidades'], LIBRA: ['libra', 'libras'], KILO: ['kilo', 'kilos'],
      GRAMOS: ['gramos', 'gramos'], PAQUETE: ['paquete', 'paquetes'], CAJA: ['caja', 'cajas']
    };
    return nombres[s.unidadVenta][s.cantidad === 1 ? 0 : 1];
  }

  /** La plata de los pedidos de la ruta (sin los anulados). */
  vendidoEn(r: RutaCarro): number {
    return r.pedidos.filter(p => p.estado !== 'ANULADO').reduce((t, p) => t + p.total, 0);
  }

  abrevItem(i: RutaItem): string {
    return abrevUnidad(i.unidadVenta, i.presentacion);
  }

  /** «hoy», «ayer» o «lunes 9 de noviembre», para la frase de la ruta en curso. */
  diaMin(iso: string): string {
    const d = dia(iso);
    return d === 'Hoy' || d === 'Ayer' ? d.toLowerCase() : 'el ' + d.toLowerCase();
  }

  /** Vuelve a traer las rutas desde la más reciente (después de cargar, vender o quitar). */
  cargarRutas(): void {
    this.paginaRutas = 0;
    this.api.rutas(this.id, 0, RUTAS_POR_PAGINA).subscribe({
      next: pg => {
        this.rutas.set(pg.content);
        this.hayMasRutas.set(pg.totalPages > 1);
      },
      error: () => undefined
    });
  }

  masRutas(): void {
    this.cargandoRutas.set(true);
    this.api.rutas(this.id, this.paginaRutas + 1, RUTAS_POR_PAGINA).subscribe({
      next: pg => {
        this.paginaRutas = pg.page;
        this.rutas.update(rs => [...rs, ...pg.content]);
        this.hayMasRutas.set(pg.page < pg.totalPages - 1);
        this.cargandoRutas.set(false);
      },
      error: () => this.cargandoRutas.set(false)
    });
  }

  // ---- Ruta nueva ----

  empezarRuta(llevarSobrante: boolean): void {
    this.ocupado.set(true);
    this.errorRuta.set('');
    this.api.nuevaRuta(this.id, llevarSobrante).subscribe({
      next: c => {
        this.carro.set(c);
        this.ocupado.set(false);
        this.nuevaRutaAbierta.set(false);
        this.cargarRutas();
        // Lo normal al empezar una ruta es subirle mercancía: se abre la carga de una vez.
        this.abrirCarga();
        this.aviso.set(llevarSobrante ? 'Empezaste una ruta nueva. Lo que sobró sigue en el carro.'
          : 'Empezaste una ruta nueva. Lo que sobró se bajó del carro.');
      },
      error: err => {
        this.ocupado.set(false);
        this.errorRuta.set(apiMessage(err));
      }
    });
  }

  // ---- Carga ----

  abrirCarga(): void {
    this.lineas.set([]);
    this.busqueda.set('');
    this.resultados.set([]);
    this.nota = '';
    this.errorCarga.set('');
    this.categoriaCarga.set(0);
    this.revisandoCarga.set(false);
    this.cargaAbierta.set(true);
    if (this.categorias().length) this.empezarCarga();
    else this.admin.categorias().subscribe({next: c => { this.categorias.set(c); this.empezarCarga(); }, error: () => this.empezarCarga()});
    // Quita ?cargar=1 para que recargar la página no vuelva a abrir el formulario.
    void this.router.navigate([], {queryParams: {}, replaceUrl: true});
  }

  /** Igual que el carro: en computador, por la primera categoría. */
  private empezarCarga(): void {
    if (this.escritorio()) this.categoriaCarga.set(this.opcionesCarga()[1]?.id ?? 0);
    this.traer(0);
  }

  cerrarCarga(): void {
    this.cargaAbierta.set(false);
  }

  buscar(q: string): void {
    this.busqueda.set(q);
    // La búsqueda es en todo el catálogo, no solo en la categoría que se está viendo.
    this.categoriaCarga.set(0);
    this.buscando.set(true);
    this.buscar$.next();
  }

  elegirCategoriaCarga(id: number): void {
    this.busqueda.set('');
    this.categoriaCarga.set(id);
    this.resultados.set([]);
    this.traer(0);
  }

  traer(page: number): void {
    this.buscando.set(true);
    this.traer$.next(page);
  }

  lineaDe(o: Opcion): LineaCarga | null {
    const clave = this.clave(o.producto.id, o.presentacion);
    return this.lineas().find(l => l.clave === clave) ?? null;
  }

  yaLleva(o: Opcion): string {
    const clave = this.clave(o.producto.id, o.presentacion);
    const s = this.carro()?.stock.find(x => this.clave(x.productoId, x.presentacion) === clave);
    return s ? `El carro lleva ${cantidad(s.cantidad)}` : '';
  }

  /** Suma o resta uno; en cero se quita de la lista. */
  sumarCarga(o: Opcion, delta: number): void {
    const l = this.lineaDe(o);
    if (!l) {
      if (delta > 0) this.agregar(o);
      return;
    }
    const n = Math.round(((leerCantidad(l.texto) ?? 0) + delta) * 1000) / 1000;
    if (n <= 0) this.quitar(l); else this.cambiarTexto(l, String(n).replace('.', ','));
  }

  /** Lo que llega del teclado: vacío o cero lo quita. */
  escribirCarga(l: LineaCarga, texto: string): void {
    if (leerCantidad(texto)) this.cambiarTexto(l, texto); else this.quitar(l);
    this.tecleando.set(null);
  }

  readonly validarCarga = (texto: string) => {
    const l = this.tecleando(), n = leerCantidad(texto);
    if (n === null) return 'Escribe una cantidad.';
    return l && !l.fraccionable && !Number.isInteger(n) ? 'Este producto va en cantidades enteras.' : '';
  };

  agregar(o: Opcion): void {
    const clave = this.clave(o.producto.id, o.presentacion);
    this.lineas.update(ls => [...ls, {
      clave, productoId: o.producto.id, nombre: o.producto.nombre, presentacion: o.presentacion,
      etiqueta: o.presentacion ?? o.producto.presentacion,
      fraccionable: !o.presentacion && FRACCIONABLES.includes(o.producto.unidadVenta), texto: '1'
    }]);
  }

  cambiarTexto(l: LineaCarga, texto: string): void {
    this.lineas.update(ls => ls.map(x => x.clave === l.clave ? {...x, texto} : x));
  }

  quitar(l: LineaCarga): void {
    this.lineas.update(ls => ls.filter(x => x.clave !== l.clave));
  }

  valida(l: LineaCarga): boolean {
    const n = leerCantidad(l.texto);
    return n !== null && n > 0 && (l.fraccionable || Number.isInteger(n));
  }

  todasValidas(): boolean {
    return this.lineas().every(l => this.valida(l));
  }

  confirmarCarga(): void {
    if (!this.todasValidas()) {
      this.errorCarga.set('Revisa las cantidades marcadas: deben ser mayores que cero, y enteras salvo en libras y kilos.');
      return;
    }
    const items = this.lineas().map(l => ({productoId: l.productoId, presentacion: l.presentacion, cantidad: leerCantidad(l.texto)!}));
    this.ocupado.set(true);
    this.errorCarga.set('');
    this.api.cargar(this.id, items, this.nota).subscribe({
      next: c => {
        this.carro.set(c);
        this.ocupado.set(false);
        this.cargaAbierta.set(false);
        this.vista.set('lleva');
        this.aviso.set(items.length === 1 ? 'Agregaste 1 producto al carro.' : `Agregaste ${items.length} productos al carro.`);
        this.cargarRutas();
      },
      error: err => {
        this.ocupado.set(false);
        this.errorCarga.set(apiMessage(err));
      }
    });
  }

  // ---- Sumar, restar o quitar un producto ----

  editarFila(s: StockItem): void {
    this.fila.set(s);
    this.errorFila.set('');
    this.aviso.set('');
  }

  guardarFila(s: StockItem, texto: string): void {
    const n = leerCantidad(texto);
    if (n === null) { this.errorFila.set('Escribe una cantidad.'); return; }
    if (!this.fraccion(s) && !Number.isInteger(n)) { this.errorFila.set('Este producto va en cantidades enteras.'); return; }
    if (n === s.cantidad) { this.fila.set(null); return; }
    this.cambiarCantidad(s, n);
  }

  quitarFila(s: StockItem): void {
    this.cambiarCantidad(s, 0);
  }

  private cambiarCantidad(s: StockItem, n: number): void {
    this.ocupado.set(true);
    this.errorFila.set('');
    const antes = s.cantidad;
    this.api.ajustar(this.id, [{productoId: s.productoId, presentacion: s.presentacion, cantidad: n}], '').subscribe({
      next: c => {
        this.carro.set(c);
        this.ocupado.set(false);
        this.fila.set(null);
        this.aviso.set(n === 0 ? `Quitaste «${s.nombre}» del carro.`
          : n < antes ? `Le restaste ${cantidad(antes - n)} a «${s.nombre}». Quedan ${cantidad(n)}.`
          : `Le sumaste ${cantidad(n - antes)} a «${s.nombre}». Quedan ${cantidad(n)}.`);
        this.cargarRutas();
      },
      error: err => {
        this.ocupado.set(false);
        this.errorFila.set(apiMessage(err));
      }
    });
  }

  /** 2,5 para escribir en el campo (sin separador de miles). */
  texto(n: number): string {
    return cantidad(n).replace(/\./g, '');
  }

  // ---- Descargue ----

  descargar(): void {
    const c = this.carro();
    if (!c || !confirm(`¿Vaciar «${c.nombre}»? Todo lo que lleva vuelve al local.`)) return;
    this.ocupado.set(true);
    this.error.set('');
    this.api.descargar(this.id, '').subscribe({
      next: act => {
        this.carro.set(act);
        this.ocupado.set(false);
        this.aviso.set('Carro vaciado.');
        this.cargarRutas();
      },
      error: err => {
        this.ocupado.set(false);
        this.error.set(apiMessage(err));
      }
    });
  }

  // ---- Editar ----

  abrirEditar(): void {
    const c = this.carro();
    if (!c) return;
    this.errorEditar.set('');
    this.editando.set({nombre: c.nombre, placa: c.placa ?? '', activo: c.activo});
  }

  guardarCarro(f: CarroForm): void {
    this.ocupado.set(true);
    this.api.actualizarCarro(this.id, f).subscribe({
      next: c => {
        this.carro.set(c);
        this.ocupado.set(false);
        this.editando.set(null);
        this.aviso.set('Carro guardado.');
      },
      error: err => {
        this.ocupado.set(false);
        this.errorEditar.set(apiMessage(err));
      }
    });
  }

  eliminar(): void {
    const c = this.carro();
    if (!c || !confirm(`¿Eliminar «${c.nombre}»? Los pedidos que hiciste desde él se conservan.`)) return;
    this.ocupado.set(true);
    this.api.eliminarCarro(this.id).subscribe({
      next: () => void this.router.navigate(['/admin/carros'], {queryParams: {eliminado: c.nombre}}),
      error: err => {
        this.ocupado.set(false);
        // Desde «Editar carro» el error va en la ventana; desde la página, arriba.
        if (this.editando()) this.errorEditar.set(apiMessage(err)); else this.error.set(apiMessage(err));
      }
    });
  }
}
