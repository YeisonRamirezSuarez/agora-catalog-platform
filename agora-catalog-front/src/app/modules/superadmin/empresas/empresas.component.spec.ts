import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';

import {commonTestProviders} from '../../../../testing/test-providers';
import {EmpresasComponent} from './empresas.component';

const EMPRESAS = [{
  id: 1, nombre: 'Salsamentaria Javier', slug: 'salsamentaria-javier', publicHash: 'x7k2m9ab',
  linkPublico: 'https://ejemplo.co/c/salsamentaria-javier-x7k2m9ab', activa: true, productos: 457,
  administradores: [{id: 7, nombre: 'Javier', email: 'javier@agora.local', activo: true, debeCambiarPassword: false}]
}];

describe('Empresas: administradores', () => {

  function crear() {
    TestBed.configureTestingModule({imports: [EmpresasComponent], providers: [...commonTestProviders]});
    const f = TestBed.createComponent(EmpresasComponent), http = TestBed.inject(HttpTestingController);
    f.detectChanges();
    http.expectOne(r => r.url.endsWith('/superadmin/empresas')).flush(EMPRESAS);
    http.expectOne(r => r.url.endsWith('/superadmin/correo')).flush(null);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    return {f, http, el};
  }

  function abrirJavier(el: HTMLElement) {
    const fila = [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes('javier@agora.local'))!;
    expect(fila.textContent).toContain('Javier');
    fila.click();
  }

  it('al tocar el administrador abre su ficha con nombre y correo para corregirlos', () => {
    const {f, http, el} = crear();
    abrirJavier(el);
    TestBed.tick(); // pinta y corre afterNextRender, como en el navegador

    const dialogo = el.querySelector('[role="dialog"]')!;
    expect(document.activeElement?.id).toBe('a-nombre');
    expect(dialogo.textContent).toContain('Puede entrar al panel');
    const nombre = dialogo.querySelector<HTMLInputElement>('#a-nombre')!, correo = dialogo.querySelector<HTMLInputElement>('#a-email')!;
    expect(nombre.value).toBe('Javier');
    expect(correo.value).toBe('javier@agora.local');

    nombre.value = ' Javier Gómez ';
    nombre.dispatchEvent(new Event('input'));
    correo.value = 'javier@salsamentaria.co';
    correo.dispatchEvent(new Event('input'));
    dialogo.querySelector('form')!.dispatchEvent(new Event('submit'));

    const req = http.expectOne(r => r.method === 'PUT' && r.url.endsWith('/superadmin/usuarios/7'));
    expect(req.request.body).toEqual({nombre: 'Javier Gómez', email: 'javier@salsamentaria.co'});
    req.flush(null, {status: 204, statusText: 'No Content'});
    http.expectOne(r => r.method === 'GET' && r.url.endsWith('/superadmin/empresas')).flush(EMPRESAS);
    f.detectChanges();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });

  it('un correo que ya usa otra persona deja la ficha abierta con el mensaje', () => {
    const {f, http, el} = crear();
    abrirJavier(el);
    f.detectChanges();
    el.querySelector('[role="dialog"] form')!.dispatchEvent(new Event('submit'));
    http.expectOne(r => r.method === 'PUT').flush(
      {message: 'Ya existe un usuario con el correo javier@agora.local'}, {status: 409, statusText: 'Conflict'});
    f.detectChanges();
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Ya existe un usuario con el correo');
  });

  it('quitarle el acceso se guarda al tocar el interruptor', () => {
    const {f, http, el} = crear();
    abrirJavier(el);
    f.detectChanges();
    el.querySelector<HTMLInputElement>('[role="dialog"] input[role="switch"]')!.click();
    const req = http.expectOne(r => r.method === 'PATCH' && r.url.endsWith('/superadmin/usuarios/7/activo'));
    expect(req.request.body).toEqual({activo: false});
  });
});
