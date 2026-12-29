import {TestBed} from '@angular/core/testing';

import {CantidadComponent} from './piezas.component';

describe('CantidadComponent', () => {
  it('la cantidad se escribe: solo dígitos, de 1 a 99', () => {
    const f = TestBed.createComponent(CantidadComponent);
    f.detectChanges();
    const campo: HTMLInputElement = f.nativeElement.querySelector('input');
    const escribir = (v: string) => {
      campo.value = v;
      campo.dispatchEvent(new Event('input'));
    };
    escribir('24');
    expect(f.componentInstance.n()).toBe(24);
    escribir('123');
    expect([campo.value, f.componentInstance.n()]).toEqual(['12', 12]);
    escribir('2 unidades');
    expect([campo.value, f.componentInstance.n()]).toEqual(['2', 2]);
    // Vacío o en 0 no cambia la cantidad; al salir del campo vuelve a verse.
    escribir('');
    escribir('0');
    expect(f.componentInstance.n()).toBe(2);
    campo.dispatchEvent(new Event('blur'));
    expect(campo.value).toBe('2');
  });
});
