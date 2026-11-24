import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../../testing/test-providers';
import {ProductosComponent} from './productos.component';

describe('Productos en computador', () => {

  const original = window.matchMedia;
  afterEach(() => window.matchMedia = original);

  it('abre en la primera categoría con productos y junta los del mismo nombre', async () => {
    window.matchMedia = (() => ({matches: true, addEventListener: () => undefined, removeEventListener: () => undefined})) as unknown as typeof window.matchMedia;
    TestBed.configureTestingModule({imports: [ProductosComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(ProductosComponent), http = TestBed.inject(HttpTestingController);
    f.detectChanges();
    http.expectOne(r => r.url.endsWith('/admin/categorias')).flush([{id: 3, nombre: 'Vacía', productos: 0}, {id: 7, nombre: 'Quesos', productos: 2}]);
    const pedido = http.expectOne(r => r.url.endsWith('/admin/productos'));
    expect(pedido.request.params.get('categoria')).toBe('7');

    const p = (id: number, presentacion: string) => ({id, codigo: 'C' + id, nombre: 'Queso', presentacion, unidadVenta: 'LIBRA', precio: 1000 * id, precioOferta: null, disponible: true, imagenThumbUrl: null, presentaciones: []});
    pedido.flush({content: [p(1, 'Libra'), p(2, 'Bloque')], page: 0, size: 60, totalElements: 2, totalPages: 1});
    f.detectChanges();
    const html = f.nativeElement as HTMLElement;
    expect(html.querySelectorAll('app-ficha-producto').length).toBe(1);

    html.querySelectorAll<HTMLElement>('.opcion')[1].click();
    f.detectChanges();
    const precio = html.querySelector<HTMLInputElement>('app-ficha-producto input[inputmode]')!;
    precio.value = '2500';
    precio.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(f.componentInstance.cambios().get(2)?.precio).toBe(2500);

    // Borrar el precio deja el campo vacío; al salir vuelve el que tenía.
    precio.value = '';
    precio.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect([precio.value, f.componentInstance.cambios().size]).toEqual(['', 0]);
    precio.dispatchEvent(new Event('focusout', {bubbles: true}));
    f.detectChanges();
    expect(precio.value).toBe('2.000');

    f.componentInstance.buscar$.next('jamón');
    await new Promise(r => setTimeout(r, 350));
    expect(http.expectOne(r => r.url.endsWith('/admin/productos')).request.params.get('categoria')).toBeNull();
  });
});
