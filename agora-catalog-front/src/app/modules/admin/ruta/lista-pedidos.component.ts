import {Component, input} from '@angular/core';
import {RouterLink} from '@angular/router';

import {cop} from '../admin.service';
import {hora, numeroPedido, PedidoDia, PedidoRuta} from './ruta.service';

/** Los pedidos en la tarjeta del mando: a quién y cuánto. Con `detalle`, también el carro y la hora. */
@Component({
  selector: 'app-lista-pedidos',
  imports: [RouterLink],
  host: {style: 'display:contents'},
  template: `
    <ul class="min-h-0 flex-1 divide-y divide-line overflow-y-auto" [attr.aria-label]="etiqueta()">
      @for (p of pedidos(); track p.id) {
        <li>
          <a class="flex min-h-11 items-center justify-between gap-3 no-underline hover:bg-wash" [routerLink]="['/admin/pedidos', p.id]" [attr.aria-label]="'Ver pedido ' + numero(p.numero) + ' a ' + p.tiendaNombre">
            <span class="min-w-0">
              <span class="block truncate">{{ p.tiendaNombre }}@if (p.estado === 'ANULADO') { <span class="text-sm text-muted">anulado</span>}</span>
              @if (detalle()) { <span class="block truncate pb-1 text-sm text-muted">@if (carro(p); as c) {{{ c }} · }{{ hora(p.createdAt) }}</span> }
            </span>
            <span class="shrink-0 font-semibold tabular-nums" [class.line-through]="p.estado === 'ANULADO'">{{ cop(p.total) }}</span>
          </a>
        </li>
      }
    </ul>
  `
})
export class ListaPedidosComponent {

  readonly pedidos = input.required<(PedidoRuta | PedidoDia)[]>();
  readonly etiqueta = input('Pedidos');
  readonly detalle = input(false);
  readonly cop = cop;
  readonly hora = hora;
  readonly numero = numeroPedido;

  carro(p: PedidoRuta | PedidoDia): string {
    return 'carroNombre' in p ? p.carroNombre : '';
  }
}
