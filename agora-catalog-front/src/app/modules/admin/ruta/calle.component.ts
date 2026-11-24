import {Component, computed, input} from '@angular/core';
import {RouterLink} from '@angular/router';

import {cop} from '../admin.service';
import {hora, numeroPedido, PedidoDia, PedidoRuta} from './ruta.service';

/** Fachadas y toldos: combinaciones sobrias de la paleta. */
const PAREDES = ['#EFE7DA', '#E5DBCB', '#F3ECE0', '#DCD0BE'];
const TOLDOS = ['#1C1814', '#6E2A26', '#2F4A3C', '#7A6A55'];
const REMATES = ['M8 18H152V26H8Z', 'M14 26V16H48L80 4 112 16H146V26Z', 'M14 26V16H46V8H114V16H146V26Z', 'M14 26V18A66 14 0 0 1 146 18V26Z'];

/** El mismo nombre da siempre la misma fachada. */
export function semilla(nombre: string): number {
  return [...nombre.trim().toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7);
}

/** La calle del día: cada pedido es la tienda a la que se le vendió, más grande entre más compró. */
@Component({
  selector: 'app-calle',
  imports: [RouterLink],
  host: {style: 'display:block'},
  template: `
    <ol class="calle" [class.una]="unaFila()">
      @for (t of tiendas(); track t.id) {
        <li>
          <a class="tienda" [class.cerrada]="t.anulado" [routerLink]="['/admin/pedidos', t.id]" [attr.aria-label]="t.texto">
            <span class="acera">
              <svg viewBox="0 0 160 132" [style.width.%]="t.ancho" fill="none" stroke="#1C1814" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
                <path [attr.fill]="t.pared" d="M14 26H146V132H14Z"/>
                <path [attr.fill]="t.pared" [attr.d]="t.remate"/>
                <path [attr.fill]="t.toldo" d="M24 34H136V50H24Z"/>
                <path stroke="#F6F2EA" stroke-opacity=".75" d="M62 42H98"/>
                <g [attr.transform]="t.volteada ? 'matrix(-1 0 0 1 160 0)' : null">
                  <path fill="#3A3128" d="M26 84H86V116H26Z"/>
                  <path stroke="#F6F2EA" stroke-opacity=".5" d="M34 108 54 88M46 110 66 90"/>
                  <path fill="#FBF9F5" d="M22 116H90V122H22Z"/>
                  <path [attr.fill]="t.toldo" d="M102 84H134V132H102Z"/>
                  <path fill="#3A3128" d="M108 90H128V108H108Z"/>
                  <circle cx="108" cy="116" r="2" fill="#E0A43A" stroke="none"/>
                </g>
                @for (x of toldo; track x; let par = $even) {
                  <path [attr.fill]="par ? t.toldo : '#FBF9F5'" [attr.d]="'M' + x + ' 58h22v15a11 8 0 0 1-22 0z'"/>
                }
              </svg>
            </span>
            <span class="nombre-tienda">{{ t.nombre }}</span>
            <span class="dato-tienda"><b>{{ t.total }}</b> <span>{{ t.anulado ? 'anulado' : t.hora }}</span></span>
          </a>
        </li>
      }
    </ol>
  `
})
export class CalleComponent {

  readonly pedidos = input.required<(PedidoRuta | PedidoDia)[]>();
  /** Solo las que caben en una fila. */
  readonly unaFila = input(false);
  readonly toldo = [14, 36, 58, 80, 102, 124];

  readonly tiendas = computed(() => {
    const mayor = Math.max(1, ...this.pedidos().map(p => p.total));
    return this.pedidos().map(p => {
      const s = semilla(p.tiendaNombre), anulado = p.estado === 'ANULADO';
      return {
        id: p.id, nombre: p.tiendaNombre, anulado, total: cop(p.total), hora: hora(p.createdAt),
        ancho: Math.round(62 + 34 * Math.sqrt(p.total / mayor)),
        pared: PAREDES[s % 4], toldo: anulado ? '#A99D8D' : TOLDOS[(s >>> 3) % 4], volteada: (s >>> 6) % 2 === 1,
        remate: REMATES[(s >>> 8) % 4],
        texto: `Ver pedido ${numeroPedido(p.numero)} a ${p.tiendaNombre}: ${cop(p.total)}, ${hora(p.createdAt)}${anulado ? ', anulado' : ''}`
      };
    });
  });
}
