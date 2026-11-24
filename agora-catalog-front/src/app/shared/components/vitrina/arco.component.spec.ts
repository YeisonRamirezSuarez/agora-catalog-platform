import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../../testing/test-providers';
import {ArcoComponent, lineasArco} from './arco.component';

describe('Arco de categorías', () => {

  it('parte los nombres largos en dos líneas', () => {
    expect(lineasArco('Quesos')).toEqual(['Quesos']);
    expect(lineasArco('Carnes frías')).toEqual(['Carnes', 'frías']);
    expect(lineasArco('Supercalifragilistico').every(l => l.length <= 12)).toBe(true);
  });

  it('al tocar un gajo elige su categoría y la marca', () => {
    TestBed.configureTestingModule({imports: [ArcoComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(ArcoComponent);
    f.componentRef.setInput('opciones', [0, 1, 2, 3, 4, 5, 6].map(id => ({id, nombre: 'C' + id, cuenta: id})));
    f.componentRef.setInput('elegida', 0);
    const elegidos: number[] = [];
    f.componentInstance.elegir.subscribe(id => elegidos.push(id));
    f.detectChanges();
    const gajos = [...(f.nativeElement as HTMLElement).querySelectorAll('[role=radio]')];
    expect(gajos[0].getAttribute('aria-checked')).toBe('true');
    gajos[2].dispatchEvent(new MouseEvent('click', {bubbles: true}));
    expect(elegidos).toEqual([2]);
    f.componentRef.setInput('elegida', 2);
    f.detectChanges();
    expect(gajos[2].getAttribute('aria-checked')).toBe('true');
  });

  it('con pocas opciones los gajos llenan el semicírculo y se quedan quietos', () => {
    TestBed.configureTestingModule({imports: [ArcoComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(ArcoComponent);
    f.componentRef.setInput('opciones', [1, 2, 3].map(id => ({id, nombre: 'C' + id})));
    f.componentRef.setInput('elegida', 3);
    f.detectChanges();
    expect([0, 1, 2].map(i => f.componentInstance.angulo(i))).toEqual([-60, 0, 60]);
    expect(f.componentInstance.centro()).toBe(2);
  });
});
