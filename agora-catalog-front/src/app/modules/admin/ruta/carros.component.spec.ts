import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../../testing/test-providers';
import {CarrosComponent} from './carros.component';

describe('Carros en computador', () => {

  const original = window.matchMedia;
  afterEach(() => window.matchMedia = original);

  it('abre en el carro listo para vender y, al elegir otro, la respuesta del anterior no cuenta', () => {
    window.matchMedia = (() => ({matches: true, addEventListener: () => undefined, removeEventListener: () => undefined})) as unknown as typeof window.matchMedia;
    TestBed.configureTestingModule({imports: [CarrosComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(CarrosComponent), http = TestBed.inject(HttpTestingController), c = f.componentInstance;
    f.detectChanges();
    const carro = (id: number, activo: boolean, productos: number) => ({id, nombre: 'Carro ' + id, placa: null, activo, productos, valor: 0});
    http.expectOne(r => r.url.endsWith('/admin/carros')).flush([carro(1, true, 0), carro(2, false, 5), carro(3, true, 5), carro(4, true, 1)]);
    expect(c.elegido()).toBe(3);
    const lento = http.expectOne(r => r.url.endsWith('/admin/carros/3'));

    c.elegir(4);
    expect(lento.cancelled).toBe(true);
    const item = (cantidad: number, categoriaId: number) => ({productoId: cantidad, codigo: '', nombre: 'P', presentacion: null, unidadVenta: 'UNIDAD', cantidad, precio: 100, imagenThumbUrl: null, categoriaId, categoria: 'C' + categoriaId});
    http.expectOne(r => r.url.endsWith('/admin/carros/4')).flush({...carro(4, true, 1), stock: [item(2, 1), item(3, 1), item(1, 2)]});
    http.expectOne(r => r.url.endsWith('/admin/carros/4/rutas')).flush({content: [], page: 0, size: 1, totalElements: 0, totalPages: 0});
    expect(c.repisas().map(r => [r.nombre, r.valor])).toEqual([['C1', 500], ['C2', 100]]);

    c.elegir(0);
    expect([c.carro(), c.detalle()]).toEqual([null, null]);
  });
});
