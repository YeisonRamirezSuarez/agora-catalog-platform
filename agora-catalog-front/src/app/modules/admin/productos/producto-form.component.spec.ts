import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../../testing/test-providers';
import {ProductoFormComponent} from './producto-form.component';

describe('Formulario de producto', () => {

  const producto = (imagenUrl: string | null, disponible: boolean) => ({
    id: 5, codigo: 'C5', categoriaId: 1, categoriaNombre: 'Quesos', nombre: 'Queso', descripcion: null, presentacion: null,
    unidadVenta: 'UNIDAD', precio: 1000, precioOferta: null, ofertaDesde: null, ofertaHasta: null, ofertaVigente: false,
    imagenUrl, imagenThumbUrl: imagenUrl, disponible, destacado: false, orden: 0, presentaciones: []
  });

  function abrir(id?: string) {
    TestBed.configureTestingModule({imports: [ProductoFormComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(ProductoFormComponent), http = TestBed.inject(HttpTestingController);
    if (id) f.componentRef.setInput('id', id);
    f.detectChanges();
    http.expectOne(r => r.url.endsWith('/admin/categorias')).flush([{id: 1, nombre: 'Quesos', productos: 1}]);
    return {f, http, disponible: f.componentInstance.form.controls.disponible};
  }

  it('sin foto el interruptor Disponible queda apagado y bloqueado; al elegir foto se enciende', () => {
    const {f, disponible} = abrir();
    expect([disponible.value, disponible.disabled]).toEqual([false, true]);

    f.componentInstance.previa.set('blob:foto');
    f.detectChanges();
    expect([disponible.value, disponible.disabled]).toEqual([true, false]);
  });

  it('con foto respeta si estaba agotado, y quitarla lo apaga', () => {
    const {f, http, disponible} = abrir('5');
    http.expectOne(r => r.url.endsWith('/admin/productos/5')).flush(producto('/api/uploads/q.jpg', false));
    f.detectChanges();
    expect([disponible.value, disponible.disabled]).toEqual([false, false]);

    f.componentInstance.producto.set(producto(null, false) as never);
    f.detectChanges();
    expect([disponible.value, disponible.disabled]).toEqual([false, true]);
  });
});
