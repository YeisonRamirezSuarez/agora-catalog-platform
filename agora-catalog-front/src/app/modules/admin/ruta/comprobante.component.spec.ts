import {HttpTestingController} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {commonTestProviders} from '../../../../testing/test-providers';
import {ComprobanteComponent} from './comprobante.component';

/** jsdom no dibuja, no copia y no comparte: aquí se anota lo que la pantalla le pide al navegador. */
describe('Enviar el comprobante por WhatsApp', () => {

  const copiar = vi.fn(), compartir = vi.fn();
  let f: ComponentFixture<ComprobanteComponent>;
  const ventana = (): HTMLElement => f.nativeElement.querySelector('[role=dialog]');
  const chat = () => ventana().querySelector<HTMLAnchorElement>('a[href^="https://wa.me/"]');
  const boton = (texto: string) => [...ventana().querySelectorAll('button')].find(b => b.textContent!.trim() === texto);
  const sinSalir = (e: Event) => e.preventDefault();

  beforeEach(() => {
    copiar.mockReset().mockResolvedValue(undefined);
    compartir.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('ClipboardItem', class { constructor(readonly datos: Record<string, Blob>) {} });
    const pincel = new Proxy({}, {get: (_, k) => k === 'measureText' ? () => ({width: 10}) : () => undefined, set: () => true});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pincel as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(listo => listo(new Blob(['voucher'], {type: 'image/png'})));
    Object.defineProperty(document, 'fonts', {configurable: true, value: {load: async () => []}});
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {write: copiar}});
    Object.defineProperty(navigator, 'share', {configurable: true, value: compartir});
    Object.defineProperty(navigator, 'canShare', {configurable: true, value: () => true});
    URL.createObjectURL = () => 'blob:voucher';
    URL.revokeObjectURL = () => undefined;
    document.addEventListener('click', sinSalir);
  });

  afterEach(() => {
    document.removeEventListener('click', sinSalir);
    history.replaceState(null, '');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Llega desde «Nuevo pedido» con WhatsApp marcado y espera a que el voucher esté dibujado. */
  async function abrir(tel: string, {celular = true, productos = 1} = {}): Promise<void> {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('coarse') === celular, addEventListener: () => undefined, removeEventListener: () => undefined
    }));
    history.replaceState({tel}, '');
    TestBed.configureTestingModule({
      imports: [ComprobanteComponent],
      providers: [...commonTestProviders, {provide: ActivatedRoute, useValue: {snapshot: {
        paramMap: convertToParamMap({id: '7'}), queryParamMap: convertToParamMap({nuevo: '1', whatsapp: '1'})
      }}}]
    });
    f = TestBed.createComponent(ComprobanteComponent);
    f.autoDetectChanges();
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/admin/pedidos-tienda/7')).flush({
      id: 7, numero: 2, carroId: 1, carroNombre: 'Carro 1', carroEliminado: false, tiendaNombre: 'Miguel', formaPago: 'CONTADO', total: 9500,
      estado: 'CONFIRMADO', notas: null, usuarioNombre: null, createdAt: '2026-12-30T18:25:00Z', editadoAt: null,
      items: Array.from({length: productos}, (_, i) => ({
        productoId: i, productoNombre: 'Salsa ' + i, presentacion: null, etiqueta: null, unidadVenta: 'UNIDAD',
        cantidad: 1, precioSugerido: 9500, precioUnitario: 9500, subtotal: 9500
      }))
    });
    f.detectChanges();
    await vi.waitFor(() => expect(f.componentInstance.archivos().length).toBeGreaterThan(0));
    f.detectChanges();
  }

  it('con número copia la imagen y después abre ese chat, sin otra ventana que quede en blanco al volver', async () => {
    await abrir('300 123 4567');
    expect(ventana().querySelector('.voucher img')).not.toBeNull();
    // Salir en el mismo toque corta la copia a medias: el chat se ofrece cuando la imagen ya está copiada.
    expect(chat()).toBeNull();
    boton('Copiar voucher')!.click();
    await vi.waitFor(() => {
      f.detectChanges();
      expect(chat()).not.toBeNull();
    });
    expect(copiar.mock.calls[0][0][0].datos['image/png']).toBe(f.componentInstance.archivos()[0]);
    expect(ventana().querySelector('[role=status]')!.textContent).toContain('toca Pegar');
    expect(chat()!.href).toBe('https://wa.me/573001234567');
    expect(chat()!.hasAttribute('target')).toBe(false);
    // El botón de copiar ya no está: sin esto, quien usa teclado o lector de pantalla queda en el principio de la página.
    await vi.waitFor(() => expect(document.activeElement).toBe(chat()));

    chat()!.click();
    f.detectChanges();
    expect(ventana()).toBeNull();
  });

  it('si el celular no deja copiar lo dice, y el voucher se puede mandar escogiendo el contacto', async () => {
    copiar.mockRejectedValue(new Error('NotAllowedError'));
    await abrir('300 123 4567');
    boton('Copiar voucher')!.click();
    await vi.waitFor(() => {
      f.detectChanges();
      expect(ventana().querySelector('[role=status]')!.textContent).toContain('Escoger contacto');
    });
    expect(chat()).toBeNull();
    boton('Escoger contacto')!.click();
    expect(compartir).toHaveBeenCalledWith({files: f.componentInstance.archivos()});
  });

  it('un pedido de varias imágenes se comparte completo aunque haya número: en el chat solo se pega una', async () => {
    await abrir('300 123 4567', {productos: 20});
    expect(f.componentInstance.archivos().length).toBe(2);
    expect(chat()).toBeNull();
    expect(boton('Copiar voucher')).toBeUndefined();
    expect(ventana().textContent).toContain('2 imágenes');
    boton('Enviar voucher')!.click();
    expect(compartir).toHaveBeenCalledWith({files: f.componentInstance.archivos()});
  });

  it('sin número o con uno incompleto, en el celular se escoge el contacto', async () => {
    await abrir('');
    expect(chat()).toBeNull();
    expect(boton('Enviar voucher')).toBeDefined();
    f.componentInstance.telefono.set('300 12');
    f.detectChanges();
    expect(chat()).toBeNull();
    expect(ventana().textContent).toContain('deben ser 10 dígitos');
  });

  it('en computador el chat se abre en otra pestaña', async () => {
    await abrir('300 123 4567', {celular: false});
    boton('Copiar voucher')!.click();
    await vi.waitFor(() => {
      f.detectChanges();
      expect(chat()!.target).toBe('_blank');
    });
  });
});
