import {DestroyRef, inject, Signal, signal} from '@angular/core';

/** Si la pantalla es de computador (desde 1024 px, o desde el ancho que se pida); cambia sola al girar o redimensionar. */
export function escritorio(desde = 1024): Signal<boolean> {
  const pantalla = window.matchMedia?.(`(min-width: ${desde}px)`);
  const valor = signal(pantalla?.matches ?? false);
  const ajustar = () => valor.set(pantalla!.matches);
  pantalla?.addEventListener('change', ajustar);
  inject(DestroyRef).onDestroy(() => pantalla?.removeEventListener('change', ajustar));
  return valor.asReadonly();
}
