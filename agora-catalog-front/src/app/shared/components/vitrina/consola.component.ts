import {Component, computed, HostListener, input, output, signal} from '@angular/core';

import {ArcoComponent, OpcionArco} from './arco.component';

/**
 * La consola del pulgar en celular: lo que va a la izquierda (`[izq]`), el lomo del arco con la
 * categoría elegida y la acción a la derecha (`[der]`). Al tocar el lomo, el arco sube.
 */
@Component({
  selector: 'app-consola',
  imports: [ArcoComponent],
  host: {class: 'contents'},
  template: `
    @if (abierto()) {
      <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/65 lg:hidden" (click)="$event.target === $event.currentTarget ? abierto.set(false) : null">
        <div class="w-full max-w-[460px]" role="dialog" aria-modal="true" aria-label="Elegir categoría">
          <app-arco [opciones]="opciones()" [elegida]="elegida()" (elegir)="elegir.emit($event)" (tocado)="abierto.set(false)" />
          <div class="flex items-center justify-between gap-3 bg-ink px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
            <span class="text-sm text-night-muted">Gira o toca una categoría</span>
            <button type="button" class="btn btn-luz" (click)="abierto.set(false)">Ver productos</button>
          </div>
        </div>
      </div>
    }
    <div class="consola lg:hidden">
      <div class="min-w-0"><ng-content select="[izq]" /></div>
      <button type="button" class="lomo" [attr.aria-label]="'Categoría: ' + (actual()?.nombre ?? 'Todo') + '. Cambiar'" (click)="abierto.set(true)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>
        <b>{{ actual()?.nombre ?? 'Todo' }}</b>
        @if (actual()?.cuenta !== undefined) { <span>{{ actual()?.cuenta }}</span> }
      </button>
      <div class="flex min-w-0 justify-end"><ng-content select="[der]" /></div>
    </div>
  `
})
export class ConsolaComponent {

  readonly opciones = input.required<OpcionArco[]>();
  readonly elegida = input<number>(0);
  readonly elegir = output<number>();
  readonly abierto = signal(false);
  readonly actual = computed(() => this.opciones().find(o => o.id === this.elegida()) ?? null);

  @HostListener('document:keydown.escape')
  cerrar(): void {
    this.abierto.set(false);
  }
}
