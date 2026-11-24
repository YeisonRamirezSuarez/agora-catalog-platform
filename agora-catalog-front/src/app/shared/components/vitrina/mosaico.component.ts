import {Component, computed, input} from '@angular/core';
import {Params, RouterLink} from '@angular/router';

/** Un cuadro del mosaico: la foto llena el cuadro y lo escrito va encima. */
export interface CuadroMosaico {
  id: string | number;
  titulo: string;
  detalle: string;
  valor?: string;
  foto: string | null;
  link?: unknown[];
  params?: Params;
}

/**
 * Qué tamaño lleva cada cuadro para que cuatro columnas queden llenas: el primero grande y, si sobran
 * puestos, los siguientes anchos. Con menos de cinco, todos iguales en una fila.
 */
export function tamanos(n: number): ('grande' | 'ancho' | '')[] {
  if (n < 5) return Array(n).fill('');
  const anchos = Math.ceil((n + 3) / 4) * 4 - 3 - n;
  return Array.from({length: n}, (_, i) => i === 0 ? 'grande' : i <= anchos ? 'ancho' : '');
}

/** Cuántas columnas ocupa el cuadro de agregar para llenar lo que queda de la última fila. */
export const relleno = (n: number, columnas: number): number => columnas - n % columnas;

/** Si ese cuadro queda solo en su fila, la fila es baja y las demás se reparten el alto. */
export const filas = (n: number, columnas: number): string =>
  n && n % columnas === 0 ? `repeat(${n / columnas}, minmax(var(--alto), 1fr)) minmax(96px, auto)` : 'none';

/** Mosaico de fotos: lo primero se ve más grande. */
@Component({
  selector: 'app-mosaico',
  imports: [RouterLink],
  host: {class: 'mosaico', '[class.parejo]': 'cuadros().length < 5', '[style.--n]': 'cuadros().length'},
  template: `
    @for (c of cuadros(); track c.id; let i = $index) {
      <a class="cuadro" [class]="tamano()[i]" [class.sin-foto]="!c.foto" [routerLink]="c.link ?? null" [queryParams]="c.params">
        @if (c.foto) { <img [src]="c.foto" alt="" loading="lazy"> }
        @else { <span class="inicial-cuadro" aria-hidden="true">{{ c.titulo.charAt(0) }}</span> }
        <span class="rotulo-cuadro">
          <span class="titulo-cuadro">{{ c.titulo }}</span>
          <span class="pie-cuadro"><span class="truncate">{{ c.detalle }}</span>@if (c.valor) { <b>{{ c.valor }}</b> }</span>
        </span>
      </a>
    }
  `
})
export class MosaicoComponent {

  readonly cuadros = input.required<CuadroMosaico[]>();
  readonly tamano = computed(() => tamanos(this.cuadros().length));
}
