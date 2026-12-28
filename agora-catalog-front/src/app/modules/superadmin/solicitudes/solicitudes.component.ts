import {Component, DestroyRef, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, ReactiveFormsModule, Validators} from '@angular/forms';
import {catchError, debounceTime, EMPTY, Subject, switchMap} from 'rxjs';

import {apiMessage} from '@app/core/services/auth.service';
import {Pagina} from '@app/modules/admin/admin.service';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {SUPERADMIN_LINKS} from '../superadmin-links';
import {Aprobacion, Conteos, EstadoSolicitud, Solicitud, SolicitudesService} from './solicitudes.service';

interface Pestana {
  estado: EstadoSolicitud | null;
  texto: string;
  conteo: keyof Conteos;
}

const PESTANAS: Pestana[] = [
  {estado: 'PENDIENTE', texto: 'Pendientes', conteo: 'pendientes'},
  {estado: 'APROBADA', texto: 'Aprobadas', conteo: 'aprobadas'},
  {estado: 'RECHAZADA', texto: 'Rechazadas', conteo: 'rechazadas'},
  {estado: null, texto: 'Todas', conteo: 'todas'},
];

/** Solicitudes de registro de negocios: el super admin las revisa y las aprueba o rechaza. */
@Component({
  selector: 'app-solicitudes',
  imports: [PanelShellComponent, ReactiveFormsModule],
  templateUrl: './solicitudes.component.html'
})
export class SolicitudesComponent {

  private readonly api = inject(SolicitudesService);

  readonly links = SUPERADMIN_LINKS;
  readonly escritorio = escritorio();
  readonly pestanas = PESTANAS;

  readonly estado = signal<EstadoSolicitud | null>('PENDIENTE');
  readonly q = signal('');
  readonly page = signal(0);
  readonly pagina = signal<Pagina<Solicitud> | null>(null);
  readonly conteos = signal<Conteos | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly porAprobar = signal<Solicitud | null>(null);
  readonly porRechazar = signal<Solicitud | null>(null);
  readonly motivo = new FormControl('', {nonNullable: true, validators: Validators.maxLength(300)});
  readonly procesando = signal(false);
  readonly errorDialogo = signal('');
  readonly aprobada = signal<Aprobacion | null>(null);
  readonly avisoRechazo = signal('');
  readonly copiado = signal(false);

  private readonly recargar$ = new Subject<void>();
  private readonly buscar$ = new Subject<string>();

  constructor() {
    const destroy = inject(DestroyRef);
    // switchMap: si cambias de pestaña rápido, la respuesta de la anterior no pisa la nueva.
    this.recargar$.pipe(
      switchMap(() => this.api.list(this.estado(), this.q(), this.page()).pipe(catchError(err => {
        this.error.set(apiMessage(err));
        this.cargando.set(false);
        return EMPTY;
      }))),
      takeUntilDestroyed(destroy)
    ).subscribe(p => {
      this.pagina.set(p);
      this.cargando.set(false);
    });
    this.buscar$.pipe(debounceTime(300), takeUntilDestroyed(destroy)).subscribe(q => {
      this.q.set(q);
      this.page.set(0);
      this.recargar$.next();
    });
    this.cargar();
  }

  cargar(): void {
    this.error.set('');
    this.api.conteos().subscribe({next: c => this.conteos.set(c), error: err => this.error.set(apiMessage(err))});
    this.recargar$.next();
  }

  elegir(estado: EstadoSolicitud | null): void {
    this.estado.set(estado);
    this.page.set(0);
    this.cargando.set(true);
    this.recargar$.next();
  }

  buscar(texto: string): void {
    this.buscar$.next(texto);
  }

  irA(page: number): void {
    this.page.set(page);
    this.recargar$.next();
  }

  pedirAprobar(s: Solicitud): void {
    this.errorDialogo.set('');
    this.porAprobar.set(s);
  }

  confirmarAprobar(): void {
    const s = this.porAprobar();
    if (!s || this.procesando()) return;
    this.procesando.set(true);
    this.errorDialogo.set('');
    this.api.aprobar(s.id).subscribe({
      next: a => {
        this.procesando.set(false);
        this.porAprobar.set(null);
        this.avisoRechazo.set('');
        this.copiado.set(false);
        this.aprobada.set(a);
        this.cargar();
      },
      error: err => {
        this.procesando.set(false);
        this.errorDialogo.set(apiMessage(err));
      }
    });
  }

  pedirRechazar(s: Solicitud): void {
    this.errorDialogo.set('');
    this.motivo.reset('');
    this.porRechazar.set(s);
  }

  confirmarRechazar(): void {
    const s = this.porRechazar();
    if (!s || this.procesando() || this.motivo.invalid) return;
    this.procesando.set(true);
    this.errorDialogo.set('');
    this.api.rechazar(s.id, this.motivo.value.trim()).subscribe({
      next: r => {
        this.procesando.set(false);
        this.porRechazar.set(null);
        this.aprobada.set(null);
        this.avisoRechazo.set(r.correoEnviado
          ? `Rechazaste la solicitud de ${s.negocio} y le avisamos a ${s.email}.`
          : `Rechazaste la solicitud de ${s.negocio}, pero no salió el correo: avísale tú a ${s.email}.`);
        this.cargar();
      },
      error: err => {
        this.procesando.set(false);
        this.errorDialogo.set(apiMessage(err));
      }
    });
  }

  cerrarDialogo(): void {
    if (this.procesando()) return;
    this.porAprobar.set(null);
    this.porRechazar.set(null);
  }

  copiar(a: Aprobacion): void {
    const texto = `Agorá Catalog\nIngresa en ${location.origin}/login\nCorreo: ${a.solicitud.email}\nContraseña temporal: ${a.passwordTemporal}`;
    navigator.clipboard?.writeText(texto).then(() => this.copiado.set(true), () => this.copiado.set(false));
  }

  fecha(iso: string | null): string {
    return iso ? new Date(iso).toLocaleString('es-CO', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'}) : '';
  }

  /** «573001234567» -> «+57 300 123 4567». */
  telefono(numero: string): string {
    const n = numero.startsWith('57') && numero.length === 12 ? numero.slice(2) : numero;
    return (numero.length === 12 ? '+57 ' : '') + n.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');
  }
}
