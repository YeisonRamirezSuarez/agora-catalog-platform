import {DestroyRef, inject, Signal, signal} from '@angular/core';

/** Si la pantalla es de computador (desde 1024 px); cambia sola al girar o redimensionar. */
export function escritorio(): Signal<boolean> {
  const pantalla = window.matchMedia?.('(min-width: 1024px)');
  const valor = signal(pantalla?.matches ?? false);
  const ajustar = () => valor.set(pantalla!.matches);
  pantalla?.addEventListener('change', ajustar);
  inject(DestroyRef).onDestroy(() => pantalla?.removeEventListener('change', ajustar));
  return valor.asReadonly();
}
