import {Component, inject, signal} from '@angular/core';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {PasswordToggleComponent} from '@app/shared/components/password-toggle/password-toggle.component';
import {EntradaComponent} from '@app/shared/components/vitrina/entrada.component';

@Component({
  selector: 'app-login',
  imports: [EntradaComponent, ReactiveFormsModule, PasswordToggleComponent, RouterLink],
  template: `
    <app-entrada>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="grid gap-[18px]">
        <div>
          <h1 class="font-display text-[34px] font-semibold leading-tight">Ingresa a tu panel</h1>
          <p class="mt-1 text-muted">Administra tu catálogo, tus precios y tus ofertas.</p>
        </div>

        @if (error()) {
          <p class="alert-error" role="alert">{{ error() }}</p>
        }

        <div class="field">
          <label for="f-email">Correo</label>
          <input class="input" id="f-email" type="email" formControlName="email" autocomplete="username"
                 [attr.aria-invalid]="invalid('email')" aria-describedby="e-email">
          <p class="err" id="e-email" aria-live="polite">{{ invalid('email') ? 'Escribe un correo válido' : '' }}</p>
        </div>
        <div class="field">
          <label for="f-pass">Contraseña</label>
          <div class="relative">
            <input #clave class="input pr-12" id="f-pass" type="password" formControlName="password" autocomplete="current-password"
                   [attr.aria-invalid]="invalid('password')" aria-describedby="e-pass">
            <app-password-toggle [input]="clave" />
          </div>
          <p class="err" id="e-pass" aria-live="polite">{{ invalid('password') ? 'Escribe tu contraseña' : '' }}</p>
        </div>

        <button class="btn btn-dark min-h-14 w-full rounded-xl text-lg" [disabled]="loading()">{{ loading() ? 'Ingresando…' : 'Ingresar' }}</button>
        <p class="text-center text-sm text-muted">¿Tienes un negocio? <a routerLink="/registro" class="btn-link">Regístralo</a></p>
      </form>
    </app-entrada>
  `
})
export class LoginComponent {

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  readonly loading = signal(false);
  readonly error = signal('');

  invalid(control: 'email' | 'password'): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    const {email, password} = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: sesion => void this.router.navigateByUrl(this.auth.home(sesion.usuario)),
      error: err => {
        this.error.set(apiMessage(err, 'No pudimos conectar con el servidor. Intenta de nuevo.'));
        this.loading.set(false);
      }
    });
  }
}
