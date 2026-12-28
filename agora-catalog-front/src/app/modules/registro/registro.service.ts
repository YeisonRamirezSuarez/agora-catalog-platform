import {HttpClient} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {Observable} from 'rxjs';

export type CodigoPlan = 'CONTADO' | 'QUINCENAL' | 'MENSUAL';

export interface Plan {
  codigo: CodigoPlan;
  nombre: string;
  total: number;
  cuotas: number;
  valorCuota: number;
  frecuencia: string;
  resumen: string;
  incluye: string;
}

export interface SolicitudRegistro {
  negocio: string;
  ciudad: string;
  direccion: string;
  whatsapp: string;
  responsable: string;
  email: string;
  celular: string;
  plan: CodigoPlan;
  sitioWeb: string;
}

@Injectable({providedIn: 'root'})
export class RegistroService {

  private readonly http = inject(HttpClient);

  planes(): Observable<Plan[]> {
    return this.http.get<Plan[]>('/public/registro/planes');
  }

  enviar(body: SolicitudRegistro): Observable<void> {
    return this.http.post<void>('/public/registro', body);
  }
}
