import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../testing/test-providers';
import {RegistroComponent} from './registro.component';

const PLANES = [
  {codigo: 'CONTADO', nombre: 'De contado', total: 2000000, cuotas: 1, valorCuota: 2000000, frecuencia: 'un pago', resumen: '$2.000.000 en un solo pago', incluye: 'Soporte'},
  {codigo: 'QUINCENAL', nombre: 'Quincenal', total: 2500000, cuotas: 10, valorCuota: 250000, frecuencia: 'quincenal', resumen: '$2.500.000 en 10 quincenas de $250.000', incluye: 'Soporte'},
  {codigo: 'MENSUAL', nombre: 'Mensual', total: 2500000, cuotas: 5, valorCuota: 500000, frecuencia: 'mensual', resumen: '$2.500.000 en 5 meses de $500.000', incluye: 'Soporte'},
];

describe('Registro de negocios', () => {

  function crear() {
    TestBed.configureTestingModule({imports: [RegistroComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(RegistroComponent), http = TestBed.inject(HttpTestingController);
    f.detectChanges();
    http.expectOne(r => r.url.endsWith('/public/registro/planes')).flush(PLANES);
    f.detectChanges();
    return {f, http, c: f.componentInstance, texto: () => (f.nativeElement as HTMLElement).textContent ?? ''};
  }

  function llenarHastaElPlan(c: RegistroComponent) {
    c.negocio.setValue({negocio: 'Salsamentaria Ana', ciudad: 'Bucaramanga', direccion: 'Calle 45 # 12-30', whatsapp: '300 123 4567'});
    c.siguiente();
    c.responsable.setValue({responsable: 'Ana Pérez', email: 'ana@prueba.co', celular: '3001234567', sitioWeb: ''});
    c.siguiente();
  }

  it('no avanza del paso 1 sin datos y marca los errores', () => {
    const {f, c, texto} = crear();
    c.siguiente();
    f.detectChanges();
    expect(c.paso()).toBe(1);
    expect(texto()).toContain('Escribe el nombre de tu negocio');
  });

  it('muestra los tres planes con su resumen', () => {
    const {f, c, texto} = crear();
    llenarHastaElPlan(c);
    f.detectChanges();
    expect(c.paso()).toBe(3);
    expect((f.nativeElement as HTMLElement).querySelectorAll('input[type=radio]').length).toBe(3);
    expect(texto()).toContain('$2.500.000 en 10 quincenas de $250.000');
    expect(texto()).toContain('$2.000.000 en un solo pago');
  });

  it('al cambiar de paso y al confirmar lleva el foco al título, para que el lector de pantalla lo anuncie', async () => {
    const {f, http, c} = crear();
    const tic = () => new Promise(r => setTimeout(r));
    c.negocio.setValue({negocio: 'Salsamentaria Ana', ciudad: 'Bucaramanga', direccion: 'Calle 45 # 12-30', whatsapp: '3001234567'});
    c.siguiente();
    f.detectChanges();
    await tic();
    const titulo = document.activeElement as HTMLElement;
    expect(titulo.id).toBe('titulo-registro');
    expect(document.getElementById(titulo.getAttribute('aria-describedby') ?? '')?.textContent).toContain('Paso 2 de 3');

    c.responsable.setValue({responsable: 'Ana Pérez', email: 'ana@prueba.co', celular: '3001234567', sitioWeb: ''});
    c.siguiente();
    c.plan.setValue('CONTADO');
    c.enviar();
    http.expectOne(r => r.method === 'POST').flush(null, {status: 201, statusText: 'Created'});
    f.detectChanges();
    await tic();
    expect(document.activeElement?.id).toBe('titulo-registro');
    expect(document.activeElement?.textContent).toContain('Recibimos tu solicitud');
  });

  it('al enviar manda el WhatsApp en 10 dígitos y muestra la confirmación', () => {
    const {f, http, c, texto} = crear();
    llenarHastaElPlan(c);
    c.plan.setValue('QUINCENAL');
    c.enviar();
    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/public/registro'));
    expect(req.request.body.whatsapp).toBe('3001234567');
    expect(req.request.body.plan).toBe('QUINCENAL');
    req.flush(null, {status: 201, statusText: 'Created'});
    f.detectChanges();
    expect(texto()).toContain('Recibimos tu solicitud');
    expect(texto()).toContain('ana@prueba.co');
  });

  it('muestra el mensaje del servidor en un 409', () => {
    const {f, http, c, texto} = crear();
    llenarHastaElPlan(c);
    c.plan.setValue('CONTADO');
    c.enviar();
    http.expectOne(r => r.method === 'POST').flush(
      {error: 'Recurso duplicado', message: 'Ya hay una solicitud pendiente con el correo ana@prueba.co.'},
      {status: 409, statusText: 'Conflict'});
    f.detectChanges();
    expect(c.enviada()).toBe(false);
    expect(texto()).toContain('Ya hay una solicitud pendiente con el correo ana@prueba.co.');
  });
});
