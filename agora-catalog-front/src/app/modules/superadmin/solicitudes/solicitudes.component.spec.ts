import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../../testing/test-providers';
import {SolicitudesComponent} from './solicitudes.component';

const SOLICITUD = {
  id: 7, estado: 'PENDIENTE', negocio: 'Frutería Ana', ciudad: 'Bucaramanga', direccion: 'Calle 45 # 12-30',
  whatsapp: '573001234567', responsable: 'Ana Pérez', email: 'ana@prueba.co', celular: '3001234567',
  plan: 'QUINCENAL', planNombre: 'Quincenal', planResumen: '$2.500.000 en 10 quincenas de $250.000',
  motivoRechazo: null, empresaId: null, decididaAt: null, createdAt: '2026-12-28T15:00:00Z'
};

describe('Solicitudes del super admin', () => {

  function crear() {
    TestBed.configureTestingModule({imports: [SolicitudesComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(SolicitudesComponent), http = TestBed.inject(HttpTestingController);
    f.detectChanges();
    http.expectOne(r => r.url.endsWith('/superadmin/solicitudes/conteos')).flush({pendientes: 1, aprobadas: 4, rechazadas: 2, todas: 7});
    const lista = http.expectOne(r => r.url.endsWith('/superadmin/solicitudes') && r.params.get('estado') === 'PENDIENTE');
    lista.flush({content: [SOLICITUD], totalElements: 1, totalPages: 1, page: 0, size: 20});
    f.detectChanges();
    return {f, http, c: f.componentInstance, texto: () => (f.nativeElement as HTMLElement).textContent ?? ''};
  }

  it('carga las pendientes con los conteos de cada pestaña', () => {
    const {texto} = crear();
    expect(texto()).toContain('Frutería Ana');
    expect(texto()).toContain('$2.500.000 en 10 quincenas de $250.000');
    expect(texto()).toMatch(/Pendientes\s*1/);
    expect(texto()).toMatch(/Aprobadas\s*4/);
  });

  it('al aprobar muestra el link y la contraseña si el correo no salió', () => {
    const {f, http, c, texto} = crear();
    c.pedirAprobar(c.pagina()!.content[0]);
    c.confirmarAprobar();
    http.expectOne(r => r.method === 'POST' && r.url.endsWith('/superadmin/solicitudes/7/aprobar')).flush({
      solicitud: {...SOLICITUD, estado: 'APROBADA', empresaId: 3}, linkPublico: '/c/fruteria-ana-abcd1234',
      correoEnviado: false, correoError: 'No hay un proveedor de correo activo.', passwordTemporal: 'Xy7kP2mQr9Zt'
    });
    http.expectOne(r => r.url.endsWith('/conteos')).flush({pendientes: 0, aprobadas: 5, rechazadas: 2, todas: 7});
    http.expectOne(r => r.url.endsWith('/superadmin/solicitudes')).flush({content: [], totalElements: 0, totalPages: 0, page: 0, size: 20});
    f.detectChanges();
    expect(texto()).toContain('/c/fruteria-ana-abcd1234');
    expect(texto()).toContain('Xy7kP2mQr9Zt');
    expect(texto()).toContain('No hay un proveedor de correo activo.');
  });

  it('al rechazar envía el motivo', () => {
    const {http, c} = crear();
    c.pedirRechazar(c.pagina()!.content[0]);
    c.motivo.setValue('No pudimos verificar el local');
    c.confirmarRechazar();
    const req = http.expectOne(r => r.method === 'POST' && r.url.endsWith('/superadmin/solicitudes/7/rechazar'));
    expect(req.request.body).toEqual({motivo: 'No pudimos verificar el local'});
  });
});
