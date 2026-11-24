import {Component, computed, input} from '@angular/core';

import {cop} from '../admin.service';
import {hora, numeroPedido, PedidoDia, Tablero} from './ruta.service';

const COLORES = ['#E0A43A', '#F6E7C8', '#DB8A5C', '#9CC2A0'];
/** Centro y radio de la grada de afuera, en el espacio del dibujo (400 × 232). */
const X = 200, Y = 206, FUERA = 164;

export interface MarcaDia {
  x: number;
  y: number;
  r: number;
  color: string;
  anulado: boolean;
  texto: string;
}

/** Los carros del día en el orden en que se dibujan sus gradas, de afuera hacia adentro. */
export function carrosDelDia(t: Tablero): string[] {
  return [...new Set([...t.rutas.map(r => r.carroNombre), ...t.pedidosDia.map(p => p.carroNombre)])];
}

export function colorCarro(i: number): string {
  return COLORES[i % COLORES.length];
}

/** Las horas que abarca el semicírculo: de 6 a 18, o más si se vendió antes o después. */
export function jornada(pedidos: PedidoDia[]): [number, number] {
  const horas = pedidos.map(p => new Date(p.createdAt).getHours());
  return [Math.min(6, ...horas), Math.max(18, ...horas.map(h => h + 1))];
}

export function radioGrada(i: number, gradas: number): number {
  return FUERA - i * Math.min(26, 66 / Math.max(1, gradas - 1));
}

function punto(horaDecimal: number, [desde, hasta]: [number, number], r: number): {x: number; y: number} {
  const a = Math.PI * (1 - (horaDecimal - desde) / (hasta - desde));
  return {x: X + r * Math.cos(a), y: Y - r * Math.sin(a)};
}

function horaDecimal(d: Date): number {
  return d.getHours() + d.getMinutes() / 60;
}

/** Cada pedido en la grada de su carro, a la hora en que se hizo y más grande entre más se vendió. */
export function marcasDia(t: Tablero): MarcaDia[] {
  const carros = carrosDelDia(t), horas = jornada(t.pedidosDia), mayor = Math.max(1, ...t.pedidosDia.map(p => p.total));
  return t.pedidosDia.map(p => {
    const i = carros.indexOf(p.carroNombre);
    return {
      ...punto(horaDecimal(new Date(p.createdAt)), horas, radioGrada(i, carros.length)),
      r: 5 + 6 * Math.sqrt(p.total / mayor), color: colorCarro(i), anulado: p.estado === 'ANULADO',
      texto: `${p.tiendaNombre}: ${cop(p.total)}, ${hora(p.createdAt)} (${numeroPedido(p.numero)})`
    };
  });
}

/**
 * El ágora del día: un teatro en semicírculo de la mañana a la tarde. Cada grada es un carro, cada
 * luz un pedido y en el centro va lo vendido.
 */
@Component({
  selector: 'app-agora-dia',
  template: `
    <svg class="block w-full overflow-visible" [attr.viewBox]="pegado() ? '8 0 384 206' : '0 0 400 232'" role="img" [attr.aria-label]="resumen()">
      <defs>
        <radialGradient id="agora-luz" gradientUnits="userSpaceOnUse" cx="200" cy="206" r="186">
          <stop offset="0" stop-color="#3A3026"/><stop offset=".5" stop-color="#2A231C"/><stop offset="1" stop-color="#1C1814"/>
        </radialGradient>
      </defs>
      <path d="M14 206A186 186 0 0 1 386 206Z" fill="url(#agora-luz)" stroke="#6B5F50" stroke-width="1.5"/>
      <path d="M8 206H392" stroke="#F6F2EA" stroke-opacity=".55" stroke-width="1.5"/>
      @for (g of gradas(); track g.nombre) {
        <path [attr.d]="arco(g.r)" fill="none" stroke="#15120D" stroke-width="13"/>
        <path [attr.d]="arco(g.r)" fill="none" [attr.stroke]="g.color" stroke-opacity=".38" stroke-width="1.5"/>
      }
      @for (h of horas(); track h.texto) {
        <line [attr.x1]="h.x1" [attr.y1]="h.y1" [attr.x2]="h.x2" [attr.y2]="h.y2" stroke="#6B5F50" stroke-width="1.5"/>
        <text [attr.x]="h.x" [attr.y]="h.y" [attr.text-anchor]="h.ancla" fill="#D8CEBF" [attr.font-size]="pegado() ? 15 : 14" font-weight="500">{{ h.texto }}</text>
      }
      @if (ahora(); as n) {
        <line [attr.x1]="n.x1" [attr.y1]="n.y1" [attr.x2]="n.x2" [attr.y2]="n.y2" stroke="#FFF1CF" stroke-width="2" stroke-dasharray="3 4"/>
      }
      @for (m of marcas(); track $index) {
        <circle [attr.cx]="m.x" [attr.cy]="m.y" [attr.r]="m.r" [attr.fill]="m.anulado ? '#1C1814' : m.color" [attr.stroke]="m.anulado ? m.color : '#1C1814'" stroke-width="2"><svg:title>{{ m.texto }}</svg:title></circle>
      }
      <text class="font-display" x="200" y="172" text-anchor="middle" fill="#fff" font-weight="600" [attr.font-size]="total().length > 9 ? 27 : 34">{{ total() }}</text>
      <text x="200" y="194" text-anchor="middle" fill="#D8CEBF" font-size="15">{{ tablero().pedidos === 1 ? '1 pedido' : tablero().pedidos + ' pedidos' }}</text>
    </svg>
  `
})
export class AgoraDiaComponent {

  readonly tablero = input.required<Tablero>();
  /** Dibuja la hora actual. */
  readonly hoy = input(false);
  /** De su base nace la tarjeta del mando: se corta en la línea del suelo. */
  readonly pegado = input(false);

  readonly marcas = computed(() => marcasDia(this.tablero()));
  readonly total = computed(() => cop(this.tablero().vendido));
  readonly gradas = computed(() => carrosDelDia(this.tablero()).map((nombre, i, todos) => ({nombre, color: colorCarro(i), r: radioGrada(i, todos.length)})));

  readonly horas = computed(() => {
    const j = jornada(this.tablero().pedidosDia), lista = [];
    for (let h = Math.ceil(j[0] / 3) * 3; h <= j[1]; h += 3) {
      const dentro = punto(h, j, 180), fuera = punto(h, j, 186), rotulo = punto(h, j, 194);
      const borde = h === j[0] || h === j[1];
      if (borde && this.pegado()) continue;
      lista.push({
        ancla: borde || Math.abs(rotulo.x - X) < 25 ? 'middle' : rotulo.x < X ? 'end' : 'start',
        x1: dentro.x, y1: dentro.y, x2: fuera.x, y2: fuera.y,
        x: borde ? (h === j[0] ? 30 : 370) : rotulo.x, y: borde ? 226 : rotulo.y + 3, texto: `${h % 12 || 12} ${h % 24 < 12 ? 'a' : 'p'}. m.`
      });
    }
    return lista;
  });

  readonly ahora = computed(() => {
    const j = jornada(this.tablero().pedidosDia), h = horaDecimal(new Date());
    if (!this.hoy() || h < j[0] || h > j[1]) return null;
    const a = punto(h, j, 84), b = punto(h, j, 180);
    return {x1: a.x, y1: a.y, x2: b.x, y2: b.y};
  });

  readonly resumen = computed(() => {
    const t = this.tablero();
    return `Vendido: ${this.total()} en ${t.pedidos === 1 ? '1 pedido' : t.pedidos + ' pedidos'}` + (this.gradas().length ? `, con ${this.gradas().map(g => g.nombre).join(' y ')}.` : '.');
  });

  arco(r: number): string {
    return `M${X - r} ${Y}A${r} ${r} 0 0 1 ${X + r} ${Y}`;
  }
}
