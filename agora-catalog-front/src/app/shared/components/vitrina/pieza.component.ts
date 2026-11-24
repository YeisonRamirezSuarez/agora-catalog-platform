import {Component, input, output} from '@angular/core';

/** Un producto en la repisa: la foto (o su inicial) bajo la luz y la etiqueta de papel en el borde. */
@Component({
  selector: 'app-pieza',
  host: {class: 'pieza', '[class.puesta]': '!!puesto() && pasos()'},
  template: `
    <button type="button" class="nicho" [attr.aria-label]="accion() + ' ' + nombre()" (click)="tocar.emit()">
      @if (foto()) { <img [src]="foto()" alt="" loading="lazy" draggable="false"> }
      @else { <span class="inicial" aria-hidden="true">{{ nombre().charAt(0) }}</span> }
    </button>
    <div class="etiqueta">
      <span class="nombre">{{ nombre() }}</span>
      @if (detalle()) { <span class="dato">{{ detalle() }}</span> }
      @if (error()) { <span class="text-[13px] font-medium leading-tight text-danger" role="alert">{{ error() }}</span> }
      @else if (pasos() && puesto()) { <span class="dato">{{ precio() }} c/u</span> }
      @else if (nota() || pasos()) { <span class="dato">{{ nota() }}</span> }
      @if (pasos() && puesto()) {
        <span class="pie">
          <button type="button" class="mas menos" [attr.aria-label]="'Quitar uno de ' + nombre()" (click)="sumar.emit(-1)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg></button>
          <button type="button" class="cuanto" [attr.aria-label]="'Cantidad de ' + nombre() + ': ' + puesto()" (click)="escribir.emit()">{{ puesto() }}</button>
          <button type="button" class="mas" [attr.aria-label]="'Sumar uno de ' + nombre()" (click)="sumar.emit(1)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
        </span>
      } @else if (precio() || puesto()) {
        <span class="pie">
          <span class="precio">{{ precio() }}</span>
          @if (pasos()) {
            <button type="button" class="mas" [attr.aria-label]="'Sumar uno de ' + nombre()" (click)="tocar.emit()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
          } @else if (puesto()) { <span class="sello" aria-hidden="true">{{ puesto() }}</span> }
        </span>
      }
      <ng-content />
    </div>
  `
})
export class PiezaComponent {

  readonly nombre = input.required<string>();
  readonly detalle = input<string | null>(null);
  readonly precio = input('');
  readonly nota = input('');
  readonly error = input('');
  readonly foto = input<string | null>(null);
  /** Cantidad marcada; vacía: sin marcar. */
  readonly puesto = input('');
  readonly pasos = input(true);
  readonly accion = input('Agregar');
  readonly tocar = output<void>();
  readonly sumar = output<number>();
  readonly escribir = output<void>();
}
