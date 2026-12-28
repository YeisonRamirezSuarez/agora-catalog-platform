import {HttpErrorResponse} from '@angular/common/http';
import {Component, inject, signal} from '@angular/core';
import {AbstractControl, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators} from '@angular/forms';
import {RouterLink} from '@angular/router';

import {apiMessage} from '@app/core/services/auth.service';
import {EntradaComponent} from '@app/shared/components/vitrina/entrada.component';
import {CodigoPlan, Plan, RegistroService} from './registro.service';

/** «300 123 4567», «+57 300-123-4567» -> «3001234567». */
export function soloCelular(valor: string): string {
  const digitos = (valor ?? '').replace(/\D/g, '');
  return digitos.length === 12 && digitos.startsWith('57') ? digitos.slice(2) : digitos;
}

function celularCo(control: AbstractControl): ValidationErrors | null {
  return !control.value || /^3\d{9}$/.test(soloCelular(control.value)) ? null : {celular: true};
}

const TITULOS = ['Tu negocio', 'Quién lo maneja', 'Plan y forma de pago'];

/** Registro público de un negocio en 3 pasos. La solicitud queda pendiente hasta que el equipo la aprueba. */
@Component({
  selector: 'app-registro',
  imports: [EntradaComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './registro.component.html'
})
export class RegistroComponent {

  private readonly servicio = inject(RegistroService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly titulos = TITULOS;
  readonly paso = signal(1);
  readonly planes = signal<Plan[]>([]);
  readonly errorPlanes = signal(false);
  readonly enviando = signal(false);
  readonly enviada = signal(false);
  readonly error = signal('');

  readonly negocio = this.fb.group({
    negocio: ['', [Validators.required, Validators.maxLength(120)]],
    ciudad: ['', [Validators.required, Validators.maxLength(80)]],
    direccion: ['', [Validators.required, Validators.maxLength(200)]],
    whatsapp: ['', [Validators.required, celularCo]],
  });
  readonly responsable = this.fb.group({
    responsable: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    celular: ['', [Validators.required, celularCo]],
    // Trampa para bots: la persona no la ve ni llega a ella con el teclado.
    sitioWeb: [''],
  });
  readonly plan = new FormControl<CodigoPlan | null>(null, Validators.required);
  readonly pasoPlan = new FormGroup({plan: this.plan});

  constructor() {
    this.cargarPlanes();
  }

  cargarPlanes(): void {
    this.errorPlanes.set(false);
    this.servicio.planes().subscribe({
      next: p => this.planes.set(p),
      error: () => this.errorPlanes.set(true)
    });
  }

  invalido(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  siguiente(): void {
    const grupo = this.paso() === 1 ? this.negocio : this.responsable;
    grupo.markAllAsTouched();
    if (grupo.invalid) {
      enfocarPrimerError();
      return;
    }
    this.error.set('');
    this.paso.update(p => p + 1);
    subirAlInicio();
  }

  atras(): void {
    this.error.set('');
    this.paso.update(p => Math.max(1, p - 1));
    subirAlInicio();
  }

  enviar(): void {
    this.plan.markAsTouched();
    if (this.plan.invalid || this.enviando()) return;
    const n = this.negocio.getRawValue(), r = this.responsable.getRawValue();
    this.enviando.set(true);
    this.error.set('');
    this.servicio.enviar({
      negocio: n.negocio.trim(), ciudad: n.ciudad.trim(), direccion: n.direccion.trim(), whatsapp: soloCelular(n.whatsapp),
      responsable: r.responsable.trim(), email: r.email.trim(), celular: soloCelular(r.celular), plan: this.plan.value!,
      sitioWeb: r.sitioWeb
    }).subscribe({
      next: () => {
        this.enviando.set(false);
        this.enviada.set(true);
        subirAlInicio();
      },
      error: (err: unknown) => {
        this.enviando.set(false);
        this.error.set(err instanceof HttpErrorResponse && err.status === 429
          ? 'Hiciste varias solicitudes seguidas desde esta conexión. Intenta de nuevo en una hora.'
          : apiMessage(err, 'No pudimos enviar tu solicitud. Revisa tu conexión e intenta de nuevo.'));
      }
    });
  }

  /** Lo que se ahorra pagando de contado frente al plan a plazos más caro. */
  ahorro(p: Plan): number {
    return p.cuotas === 1 ? Math.max(0, ...this.planes().map(x => x.total)) - p.total : 0;
  }

  pesos(valor: number): string {
    return '$' + valor.toLocaleString('es-CO');
  }
}

function enfocarPrimerError(): void {
  setTimeout(() => document.querySelector<HTMLElement>('.hoja-entrada [aria-invalid="true"]')?.focus());
}

/** El botón que tenía el foco desaparece con el paso: el foco pasa al título para que el lector anuncie el paso nuevo. */
function subirAlInicio(): void {
  setTimeout(() => {
    document.querySelector('.hoja-entrada')?.scrollIntoView?.({block: 'start'});
    document.getElementById('titulo-registro')?.focus({preventScroll: true});
  });
}
