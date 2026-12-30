import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {Router} from '@angular/router';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {commonTestProviders} from '../../../../testing/test-providers';
import {NuevoPedidoComponent} from './nuevo-pedido.component';

describe('Confirmar un pedido con WhatsApp', () => {

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('con número no abre ninguna ventana: el comprobante recibe el número, sin dejarlo en la dirección', () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
    TestBed.configureTestingModule({imports: [NuevoPedidoComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(NuevoPedidoComponent), http = TestBed.inject(HttpTestingController), c = f.componentInstance;
    const ir = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    f.detectChanges();
    const carro = {id: 1, nombre: 'Carro 1', placa: null, activo: true, productos: 1, valor: 9500};
    http.expectOne(r => r.url.endsWith('/admin/carros')).flush([carro]);
    http.expectOne(r => r.url.endsWith('/admin/carros/1')).flush({...carro, stock: [
      {productoId: 5, codigo: '1', nombre: 'Salsa Rosada K', presentacion: null, unidadVenta: 'UNIDAD', cantidad: 3, precio: 9500, imagenThumbUrl: null}
    ]});

    c.tiendaTexto.set('Miguel');
    c.sumar(c.items()[0], 1);
    c.marcarWhatsapp(true);
    c.telefono = '300 123 4567';
    c.confirmar();
    http.expectOne(r => r.method === 'POST' && r.url.endsWith('/admin/pedidos-tienda')).flush({
      id: 7, numero: 2, tiendaNombre: 'Miguel', total: 9500, notas: null, createdAt: '2026-12-30T18:25:00Z', editadoAt: null, items: []
    });

    expect(abrir).not.toHaveBeenCalled();
    expect(ir).toHaveBeenCalledWith(['/admin/pedidos', 7], {queryParams: {nuevo: 1, whatsapp: 1}, state: {tel: '300 123 4567'}});
  });
});
