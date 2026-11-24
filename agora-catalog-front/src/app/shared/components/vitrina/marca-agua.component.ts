import {Component, input} from '@angular/core';

/** Marca de agua de una tarjeta que todavía no tiene nada: un dibujo suave y qué hacer. */
@Component({
  selector: 'app-marca-agua',
  host: {class: 'marca-agua', '[class.larga]': "icono() === 'calle'"},
  template: `
    <svg [attr.viewBox]="icono() === 'calle' ? '0 0 480 132' : '0 0 120 104'" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      @if (icono() === 'canasta') {
        <path d="M8 48h104M14 48l9 44a8 8 0 0 0 8 6h58a8 8 0 0 0 8-6l9-44M30 48 48 14M90 48 72 14"/>
        <path d="M42 62l3 22M60 62v22M78 62l-3 22"/>
        <path d="M44 48a16 16 0 0 1 32 0M52 40l6 3M66 38l3 5"/>
      } @else if (icono() === 'tienda') {
        <path d="M20 12h80l12 26a14 14 0 0 1-26 6 15 15 0 0 1-26 0 15 15 0 0 1-26 0 14 14 0 0 1-26-6Z"/>
        <path d="M20 54v42h80V54M50 96V68h22v28M34 12l-4 24M60 12v24M86 12l4 24"/>
      } @else if (icono() === 'calle') {
        <path d="M2 128h476"/>
        <path d="M28 128V30H148V128M28 30V16h34l26-12 26 12h34v14M42 46h92v14H42zM42 60v8a11 9 0 0 0 23 0 11 9 0 0 0 23 0 11 9 0 0 0 23 0 11 9 0 0 0 23 0v-8M48 88h46v28H48zM106 128V88h24v40"/>
        <path d="M180 128V40H300V128M174 40V28H306V40ZM196 54h88v14H196zM196 68v7a11 9 0 0 0 22 0 11 9 0 0 0 22 0 11 9 0 0 0 22 0 11 9 0 0 0 22 0v-7M190 128V92h24v36M226 92h58v24H226z"/>
        <path d="M332 128V30H452V128M332 30V20A66 14 0 0 1 452 20V30M346 46h92v14H346zM346 60v8a11 9 0 0 0 23 0 11 9 0 0 0 23 0 11 9 0 0 0 23 0 11 9 0 0 0 23 0v-8M352 88h46v28H352zM410 128V88h24v40"/>
      } @else {
        <path d="M18 14h38a8 8 0 0 1 6 2.4l38 38a8 8 0 0 1 0 11.4L69 97a8 8 0 0 1-11.4 0l-38-38A8 8 0 0 1 17 53V15Z"/>
        <circle cx="37" cy="34" r="7"/>
        <path d="M54 70l20-20M62 78l14-14"/>
      }
    </svg>
    <p>{{ texto() }}</p>
  `
})
export class MarcaAguaComponent {

  readonly texto = input.required<string>();
  readonly icono = input<'canasta' | 'etiqueta' | 'tienda' | 'calle'>('canasta');
}
