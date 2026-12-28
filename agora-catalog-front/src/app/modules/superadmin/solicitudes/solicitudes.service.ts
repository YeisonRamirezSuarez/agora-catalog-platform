import {HttpClient, HttpParams} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {Observable} from 'rxjs';

import {Pagina} from '@app/modules/admin/admin.service';

export type EstadoSolicitud = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

export interface Solicitud {
  id: number;
  estado: EstadoSolicitud;
  negocio: string;
  ciudad: string;
  direccion: string;
  whatsapp: string;
  responsable: string;
  email: string;
  celular: string;
  plan: string;
  planNombre: string;
  planResumen: string;
  motivoRechazo: string | null;
  empresaId: number | null;
  decididaAt: string | null;
  createdAt: string;
}

export interface Conteos {
  pendientes: number;
  aprobadas: number;
  rechazadas: number;
  todas: number;
}

export interface Aprobacion {
  solicitud: Solicitud;
  linkPublico: string;
  correoEnviado: boolean;
  correoError: string | null;
  passwordTemporal: string | null;
}

export interface Rechazo {
  solicitud: Solicitud;
  correoEnviado: boolean;
}

@Injectable({providedIn: 'root'})
export class SolicitudesService {

  private readonly http = inject(HttpClient);
  private readonly base = '/superadmin/solicitudes';

  list(estado: EstadoSolicitud | null, q: string, page: number, size = 20): Observable<Pagina<Solicitud>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (estado) params = params.set('estado', estado);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<Pagina<Solicitud>>(this.base, {params});
  }

  conteos(): Observable<Conteos> {
    return this.http.get<Conteos>(`${this.base}/conteos`);
  }

  aprobar(id: number): Observable<Aprobacion> {
    return this.http.post<Aprobacion>(`${this.base}/${id}/aprobar`, null);
  }

  rechazar(id: number, motivo: string): Observable<Rechazo> {
    return this.http.post<Rechazo>(`${this.base}/${id}/rechazar`, {motivo});
  }
}
