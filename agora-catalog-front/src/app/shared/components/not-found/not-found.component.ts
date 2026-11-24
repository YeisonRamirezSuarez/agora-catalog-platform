import {Component} from '@angular/core';

import {EntradaComponent} from '@app/shared/components/vitrina/entrada.component';

/** Ruta que no existe: marca de la plataforma y un mensaje corto. */
@Component({
  selector: 'app-not-found',
  imports: [EntradaComponent],
  template: `
    <app-entrada lema="Aquí no hay ninguna tienda.">
      <div class="text-center">
        <h1 class="font-display text-[34px] font-semibold leading-tight">Esta página no existe</h1>
        <p class="mt-3 text-lg text-muted">Revisa el link que te compartieron o pídelo de nuevo al negocio.</p>
      </div>
    </app-entrada>
  `
})
export class NotFoundComponent {
}
