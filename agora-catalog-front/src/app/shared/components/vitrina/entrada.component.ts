import {Component, input} from '@angular/core';

import {CalleComponent} from '@app/modules/admin/ruta/calle.component';
import {PedidoDia} from '@app/modules/admin/ruta/ruta.service';

/** Una calle de muestra: sin nombres ni valores, solo las fachadas. */
const CALLE: PedidoDia[] = [60, 95, 45, 80, 30, 100, 70, 40, 85].map((total, i) => ({
  id: i + 1, numero: i + 1, tiendaNombre: 'Tienda ' + 'abcdefghi'[i], carroNombre: '', total, estado: 'CONFIRMADO', createdAt: '2026-01-01T12:00:00Z', rutaId: null
}));

/** Las pantallas sin sesión: la calle de tiendas y, al lado (abajo en celular), la hoja con lo que hay que hacer. */
@Component({
  selector: 'app-entrada',
  imports: [CalleComponent],
  template: `
    <main class="entrada">
      <div class="lado-calle">
        <img src="assets/images/brand/logo-white.svg" alt="Agorá Catalog" width="152" height="32" class="self-start">
        <p class="lema">{{ lema() }}</p>
        <app-calle inert aria-hidden="true" [pedidos]="calle" [unaFila]="true" />
      </div>
      <div class="hoja-entrada"><ng-content /></div>
    </main>
  `
})
export class EntradaComponent {

  readonly lema = input('Tu catálogo abre la puerta de cada tienda.');
  readonly calle = CALLE;
}
