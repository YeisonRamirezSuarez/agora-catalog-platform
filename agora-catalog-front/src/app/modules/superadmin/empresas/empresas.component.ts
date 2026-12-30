import {afterNextRender, Component, computed, inject, Injector, OnInit, signal} from '@angular/core';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {switchMap} from 'rxjs';

import {apiMessage} from '@app/core/services/auth.service';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {CorreoService} from '../correo/correo.service';
import {escritorio} from '@app/shared/utils/escritorio';
import {SUPERADMIN_LINKS} from '../superadmin-links';
import {AdminCreado, Administrador, Empresa, EmpresasService, ModuloEmpresa} from './empresas.service';

/** Lo que se muestra una sola vez después de crear un administrador. */
interface Credenciales extends AdminCreado {
  titulo: string;
}

@Component({
  selector: 'app-empresas',
  host: {'(document:keydown.escape)': 'cerrarDialogos()'},
  imports: [PanelShellComponent, MarcaAguaComponent, ReactiveFormsModule, RouterLink],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" subtitle="Super admin" [links]="links">
      <div [class.puesto]="escritorio()">
      <aside [class.mando]="escritorio()" aria-label="Empresas">
        <h1 class="page-title text-white">Empresas</h1>
        <p class="mt-1 text-night-muted">{{ resumen() }}</p>
        @if (!formAbierto()) {
          <button type="button" class="btn btn-luz mt-5 min-h-14 w-full rounded-xl text-lg" (click)="abrirNueva()">+ Nueva empresa</button>
        }
        <p class="mt-5 hidden text-[15px] text-night-muted lg:block">Al desactivar una empresa, su catálogo deja de verse y sus administradores pierden el acceso en menos de 15 minutos.</p>
      </aside>
      <div [class]="escritorio() ? 'mesa pt-2' : 'papel mt-4'">

      @if (error()) {
        <p class="alert-error mt-6" role="alert">{{ error() }}</p>
      }

      @if (!adminDe() && credenciales(); as c) {
        <section class="my-4 grid gap-3 rounded-2xl bg-ok-soft p-5" aria-live="polite">
          <h2 class="text-lg font-semibold">{{ c.titulo }}</h2>
          @if (c.correoEnviado) {
            <p class="alert-ok">Le enviamos estos datos a {{ c.email }}.</p>
          } @else if (c.correoError) {
            <p class="alert-error">No salió el correo: {{ c.correoError }} Entrégale los datos tú mismo.</p>
          }
          <p class="text-sm text-muted">
            La contraseña temporal se muestra solo esta vez y se le pedirá cambiarla al entrar.
          </p>
          <dl class="grid gap-2 rounded-[10px] bg-wash p-4 text-sm sm:grid-cols-[140px_1fr]">
            <dt class="text-muted">Correo</dt><dd class="font-semibold">{{ c.email }}</dd>
            <dt class="text-muted">Contraseña temporal</dt><dd class="font-mono text-base font-semibold">{{ c.passwordTemporal }}</dd>
          </dl>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn" (click)="copiar(c)">{{ copiado() ? 'Copiado' : 'Copiar datos' }}</button>
            <button type="button" class="btn-link" (click)="credenciales.set(null)">Cerrar</button>
          </div>
        </section>
      }

      @if (editando(); as e) {
        <form [formGroup]="editForm" (ngSubmit)="guardarEdicion(e)" novalidate class="my-4 rounded-2xl bg-[#F6F2EA] grid gap-5 p-5 sm:p-6">
          <h2 class="text-lg font-semibold">Editar {{ e.nombre }}</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="field">
              <label for="e-nombre">Nombre del negocio</label>
              <input class="input" id="e-nombre" formControlName="nombre" maxlength="120">
            </div>
            <div class="field">
              <label for="e-slug">Slug del link</label>
              <input class="input" id="e-slug" formControlName="slug" maxlength="80" aria-describedby="h-eslug">
              <p class="hint" id="h-eslug">El link sigue funcionando: lo que lo identifica es el código del final ({{ e.publicHash }}).</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button class="btn btn-dark" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
            <button type="button" class="btn" (click)="editando.set(null)">Cancelar</button>
          </div>
        </form>
      }

      @if (formAbierto()) {
        <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="my-4 rounded-2xl bg-[#F6F2EA] grid gap-5 p-5 sm:p-6">
          <h2 class="text-lg font-semibold">Nueva empresa</h2>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="field">
                <label for="f-nombre">Nombre del negocio</label>
                <input class="input" id="f-nombre" formControlName="nombre" maxlength="120" placeholder="Panadería La Espiga">
              </div>
              <div class="field">
                <label for="f-slug">Slug del link <span class="font-normal text-muted">(opcional)</span></label>
                <input class="input" id="f-slug" formControlName="slug" maxlength="80" placeholder="panaderia-la-espiga"
                       aria-describedby="h-slug">
                <p class="hint" id="h-slug">Si lo dejas vacío, sale del nombre. Se puede cambiar después sin romper el link.</p>
              </div>
            </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="field">
              <label for="f-admin">Nombre del administrador</label>
              <input class="input" id="f-admin" formControlName="adminNombre" maxlength="120" autocomplete="off">
            </div>
            <div class="field">
              <label for="f-email">Correo del administrador</label>
              <input class="input" id="f-email" type="email" formControlName="adminEmail" maxlength="160" autocomplete="off">
            </div>
          </div>
          <div>
            <label class="inline-flex items-center gap-3 font-semibold" [class.opacity-50]="!correoActivo()">
              <input type="checkbox" class="size-5 accent-[#1C1814]" formControlName="enviarCorreo">
              Enviarle su usuario y contraseña por correo
            </label>
            @if (!correoActivo()) {
              <p class="hint mt-1">Para enviarlo, configura primero el <a routerLink="/superadmin/correo" class="font-semibold text-ink underline">proveedor de correo</a>.</p>
            }
          </div>
          <div class="flex flex-wrap gap-2">
            <button class="btn btn-dark" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Crear' }}</button>
            <button type="button" class="btn" (click)="cerrarForm()">Cancelar</button>
          </div>
        </form>
      }

      <div class="mt-2">
        <table class="table tabla-fichas amplia">
          <thead>
            <tr><th>Empresa</th><th>Link público</th><th class="text-right">Productos</th><th>Administradores</th><th>Activa</th></tr>
          </thead>
          <tbody>
            @for (e of empresas(); track e.id) {
              <tr>
                <td>
                  <span class="block font-display text-2xl font-semibold leading-tight">{{ e.nombre }}</span>
                  <span class="flex gap-4">
                    <button type="button" class="btn-link" (click)="abrirEdicion(e)">Editar</button>
                    <button type="button" class="btn-link" (click)="abrirModulos(e)">Módulos</button>
                  </span>
                </td>
                <td><a class="inline-flex min-h-11 items-center text-muted underline-offset-2 hover:text-ink" [href]="e.linkPublico" target="_blank" rel="noopener">{{ e.linkPublico }}</a></td>
                <td class="tabular-nums lg:text-right"><span class="lg:hidden">Productos: </span>{{ e.productos }}</td>
                <td>
                  <span class="mb-1 block text-sm text-muted lg:hidden">Administradores</span>
                  <ul class="grid gap-0.5">
                    @for (a of e.administradores; track a.id) {
                      <li>
                        <button type="button" class="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-wash"
                                (click)="abrirAdministrador(e, a)">
                          <span class="min-w-0 flex-1">
                            <span class="block truncate font-semibold" [class.text-faint]="!a.activo">{{ a.nombre }}</span>
                            <span class="block truncate text-sm text-muted">{{ a.email }}</span>
                          </span>
                          @if (!a.activo) {
                            <span class="badge shrink-0 bg-wash text-muted">Sin acceso</span>
                          } @else if (a.debeCambiarPassword) {
                            <span class="badge shrink-0 bg-warn-soft text-warn-ink">Contraseña temporal</span>
                          }
                          <svg viewBox="0 0 24 24" class="size-4 shrink-0 text-muted" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                          <span class="sr-only">Editar</span>
                        </button>
                      </li>
                    } @empty {
                      <li class="py-1 text-faint">Sin administrador</li>
                    }
                  </ul>
                  <button type="button" class="btn-link" (click)="abrirAdministrador(e, null)">+ Agregar administrador</button>
                </td>
                <td>
                  <span class="mr-3 lg:hidden">Activa</span>
                  <input type="checkbox" class="switch" role="switch" [checked]="e.activa"
                         [attr.aria-label]="e.nombre + ' activa'" (change)="toggleEmpresa(e, $event)">
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="py-10 text-center text-muted">{{ cargando() ? 'Cargando…' : 'Todavía no hay empresas.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (empresas().length < 4 && escritorio()) { <app-marca-agua class="py-16" icono="calle" texto="Cada empresa abre su tienda" /> }
      <p class="hint mt-3 lg:hidden">
        Al desactivar una empresa, su catálogo deja de verse y sus administradores pierden el acceso en menos de 15 minutos.
      </p>
      </div>
      </div>

      @if (adminDe(); as d) {
        <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-start sm:p-4 sm:pt-[8vh]" (click)="$event.target === $event.currentTarget ? cerrarAdministrador() : null">
          <section class="card grid max-h-[92dvh] w-full max-w-lg gap-5 overflow-y-auto rounded-b-none p-5 pb-[calc(20px+var(--piso))] sm:rounded-b-2xl sm:p-6"
                   role="dialog" aria-modal="true" aria-labelledby="d-admin">
            <div>
              <p class="text-sm text-muted">{{ d.empresa.nombre }}</p>
              <h2 id="d-admin" class="text-xl font-semibold">{{ d.admin ? d.admin.nombre : 'Nuevo administrador' }}</h2>
            </div>

            @if (credenciales(); as c) {
              <div class="grid gap-3" aria-live="polite">
                <p class="font-semibold">{{ c.titulo }}</p>
                @if (c.correoEnviado) {
                  <p class="alert-ok">Le enviamos estos datos a {{ c.email }}.</p>
                } @else if (c.correoError) {
                  <p class="alert-error">No salió el correo: {{ c.correoError }} Entrégale los datos tú mismo.</p>
                }
                <dl class="grid gap-2 rounded-[10px] bg-wash p-4 text-sm sm:grid-cols-[150px_1fr]">
                  <dt class="text-muted">Correo</dt><dd class="break-all font-semibold">{{ c.email }}</dd>
                  <dt class="text-muted">Contraseña temporal</dt><dd class="font-mono text-base font-semibold">{{ c.passwordTemporal }}</dd>
                </dl>
                <p class="hint">Se muestra solo esta vez. Al entrar se le pide cambiarla.</p>
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn" (click)="copiar(c)">{{ copiado() ? 'Copiado' : 'Copiar datos' }}</button>
                  <button type="button" class="btn btn-dark" (click)="cerrarAdministrador()">Listo</button>
                </div>
              </div>
            } @else {
              <form [formGroup]="adminForm" (ngSubmit)="guardarAdministrador(d)" novalidate class="grid gap-4">
                <div class="field">
                  <label for="a-nombre">Nombre</label>
                  <input class="input" id="a-nombre" formControlName="nombre" maxlength="120" autocomplete="off"
                         [attr.aria-invalid]="invalido('nombre')" aria-describedby="e-a-nombre">
                  <p class="err" id="e-a-nombre">{{ invalido('nombre') ? 'Escribe el nombre' : '' }}</p>
                </div>
                <div class="field">
                  <label for="a-email">Correo</label>
                  <input class="input" id="a-email" type="email" formControlName="email" maxlength="160" autocomplete="off"
                         [attr.aria-invalid]="invalido('email')" aria-describedby="h-a-email e-a-email">
                  <p class="hint" id="h-a-email">Es con el que entra al panel{{ d.admin ? '. Si lo cambias, desde ahora entra con el nuevo.' : '.' }}</p>
                  <p class="err" id="e-a-email">{{ invalido('email') ? 'Escribe un correo válido' : '' }}</p>
                </div>
                @if (!d.admin) {
                  @if (correoActivo()) {
                    <label class="inline-flex items-center gap-3 font-semibold">
                      <input type="checkbox" class="size-5 accent-[#1C1814]" formControlName="enviarCorreo">
                      Enviarle su usuario y contraseña por correo
                    </label>
                  } @else {
                    <p class="hint">Sin <a routerLink="/superadmin/correo" class="font-semibold text-ink underline">proveedor de correo</a>, la contraseña temporal te la mostramos para que se la entregues.</p>
                  }
                }
                @if (errorAdmin()) { <p class="alert-error" role="alert">{{ errorAdmin() }}</p> }
                <div class="flex flex-wrap gap-2">
                  <button class="btn btn-dark" [disabled]="trabajando()">
                    {{ trabajando() ? 'Guardando…' : d.admin ? 'Guardar cambios' : 'Crear administrador' }}
                  </button>
                  <button type="button" class="btn" (click)="cerrarAdministrador()">Cancelar</button>
                </div>
              </form>

              @if (d.admin; as a) {
                <div class="grid gap-2 border-t border-line pt-4">
                  <h3 class="font-semibold">Acceso</h3>
                  <label class="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-line p-3 hover:bg-wash">
                    <span>
                      <span class="block font-semibold">Puede entrar al panel</span>
                      <span class="block text-sm text-muted">Si se lo quitas, se cierran sus sesiones. No se borra nada.</span>
                    </span>
                    <input type="checkbox" class="switch mt-1 shrink-0" role="switch" [checked]="a.activo" [disabled]="trabajando()"
                           aria-label="Puede entrar al panel" (change)="cambiarAcceso(d, a, $event)">
                  </label>
                  <div class="grid gap-3 rounded-xl border border-line p-3">
                    <div>
                      <span class="block font-semibold">Contraseña</span>
                      <span class="block text-sm text-muted">
                        {{ a.debeCambiarPassword ? 'Todavía tiene la temporal.' : 'Ya puso la suya.' }}
                        @if (a.activo) {
                          Si la olvidó, genera una temporal nueva{{ correoActivo() ? ' y le llega por correo' : '' }}. Se cierran sus sesiones.
                        } @else {
                          Dale acceso primero para generarle una nueva.
                        }
                      </span>
                    </div>
                    @if (a.activo) {
                      @if (confirmarClave()) {
                        <div class="flex flex-wrap items-center gap-2">
                          <button type="button" class="btn border-danger bg-danger text-white hover:bg-danger-ink" [disabled]="trabajando()" (click)="generarClave(d, a)">
                            {{ trabajando() ? 'Generando…' : 'Sí, generar contraseña' }}
                          </button>
                          <button type="button" class="btn" (click)="confirmarClave.set(false)">No</button>
                        </div>
                      } @else {
                        <button type="button" class="btn justify-self-start" (click)="confirmarClave.set(true)">Generar contraseña nueva</button>
                      }
                    }
                  </div>
                </div>
              }
            }
          </section>
        </div>
      }

      @if (modulosDe(); as e) {
        <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-start sm:p-4 sm:pt-[8vh]" (click)="$event.target === $event.currentTarget ? modulosDe.set(null) : null">
          <section class="card grid max-h-[92dvh] w-full max-w-lg gap-4 overflow-y-auto rounded-b-none p-5 pb-[calc(20px+var(--piso))] sm:rounded-b-2xl sm:p-6"
                   role="dialog" aria-modal="true" [attr.aria-label]="'Módulos de ' + e.nombre">
            <div>
              <h2 class="text-xl font-semibold">Módulos de {{ e.nombre }}</h2>
              <p class="mt-1 text-sm text-muted">
                El catálogo (productos, categorías, configuración y link público) lo tienen todos. Lo demás se enciende por negocio.
                Apagar un módulo lo oculta y lo bloquea al instante, pero no borra nada: al encenderlo vuelve con sus datos.
              </p>
            </div>
            @if (errorModulos()) { <p class="alert-error" role="alert">{{ errorModulos() }}</p> }
            <ul class="grid gap-2">
              @for (m of modulos(); track m.modulo) {
                <li>
                  <label class="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-line p-3 hover:bg-wash">
                    <span>
                      <span class="block font-semibold">{{ m.nombre }}</span>
                      <span class="block text-sm text-muted">{{ m.descripcion }}</span>
                    </span>
                    <input type="checkbox" class="switch mt-1 shrink-0" role="switch" [checked]="m.activo"
                           [disabled]="cambiandoModulo() === m.modulo" [attr.aria-label]="m.nombre"
                           (change)="toggleModulo(e, m, $event)">
                  </label>
                </li>
              } @empty {
                <li class="py-6 text-center text-muted">Cargando…</li>
              }
            </ul>
            <button type="button" class="btn justify-self-start" (click)="modulosDe.set(null)">Listo</button>
          </section>
        </div>
      }
    </app-panel-shell>
  `
})
export class EmpresasComponent implements OnInit {

  private readonly api = inject(EmpresasService);
  private readonly correo = inject(CorreoService);
  readonly links = SUPERADMIN_LINKS;
  readonly escritorio = escritorio();
  readonly correoActivo = signal(false);

  readonly empresas = signal<Empresa[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly formAbierto = signal(false);
  readonly guardando = signal(false);
  readonly credenciales = signal<Credenciales | null>(null);
  readonly copiado = signal(false);
  readonly editando = signal<Empresa | null>(null);
  /** Ficha de un administrador (o uno nuevo, con admin en null). */
  readonly adminDe = signal<{empresa: Empresa; admin: Administrador | null} | null>(null);
  readonly errorAdmin = signal('');
  readonly confirmarClave = signal(false);
  readonly trabajando = signal(false);
  private focoAntes: HTMLElement | null = null;
  private readonly injector = inject(Injector);
  readonly modulosDe = signal<Empresa | null>(null);
  readonly modulos = signal<ModuloEmpresa[]>([]);
  readonly cambiandoModulo = signal<string | null>(null);
  readonly errorModulos = signal('');

  abrirModulos(e: Empresa): void {
    this.modulos.set([]);
    this.errorModulos.set('');
    this.modulosDe.set(e);
    this.api.modulos(e.id).subscribe({
      next: m => this.modulos.set(m),
      error: err => this.errorModulos.set(apiMessage(err))
    });
  }

  /** Se guarda al tocar el interruptor; si falla, vuelve a como estaba. */
  toggleModulo(e: Empresa, m: ModuloEmpresa, ev: Event): void {
    const input = ev.target as HTMLInputElement, valor = input.checked;
    this.cambiandoModulo.set(m.modulo);
    this.errorModulos.set('');
    this.api.setModulo(e.id, m.modulo, valor).subscribe({
      next: lista => {
        this.modulos.set(lista);
        this.cambiandoModulo.set(null);
      },
      error: err => {
        input.checked = !valor;
        this.cambiandoModulo.set(null);
        this.errorModulos.set(apiMessage(err));
      }
    });
  }

  readonly resumen = computed(() => {
    const total = this.empresas().length;
    const activas = this.empresas().filter(e => e.activa).length;
    return `${total} ${total === 1 ? 'empresa' : 'empresas'}, ${activas} ${activas === 1 ? 'activa' : 'activas'}.`;
  });

  readonly form = inject(FormBuilder).nonNullable.group({
    nombre: [''],
    slug: [''],
    adminNombre: ['', Validators.required],
    adminEmail: ['', [Validators.required, Validators.email]],
    enviarCorreo: [{value: false, disabled: true}]
  });

  readonly adminForm = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    enviarCorreo: [false]
  });

  readonly editForm = inject(FormBuilder).nonNullable.group({
    nombre: ['', Validators.required],
    slug: ['']
  });

  ngOnInit(): void {
    this.cargar();
    this.correo.get().subscribe({
      next: p => {
        this.correoActivo.set(!!p?.activo);
        if (p?.activo) this.form.controls.enviarCorreo.enable();
      },
      error: () => undefined
    });
  }

  /** Con el correo activo, enviar los datos viene marcado: es lo que se hace casi siempre. */
  abrirNueva(): void {
    this.editando.set(null);
    this.form.reset({enviarCorreo: this.correoActivo()});
    this.formAbierto.set(true);
  }

  cerrarForm(): void {
    this.formAbierto.set(false);
  }

  guardar(): void {
    const {nombre, slug, adminNombre, adminEmail, enviarCorreo} = this.form.getRawValue();
    const enviar = this.correoActivo() && enviarCorreo;
    if (!nombre.trim()) {
      this.error.set('Escribe el nombre del negocio');
      return;
    }
    if (this.form.invalid) {
      this.error.set(this.form.controls.adminEmail.hasError('email')
        ? 'El correo del administrador no es válido'
        : 'Escribe el nombre y el correo del administrador');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    // Primero la empresa y después su administrador.
    this.api.create(nombre, slug.trim()).pipe(
      switchMap(e => this.api.createAdmin(e.id, adminNombre, adminEmail, enviar))
    ).subscribe({
      next: admin => {
        this.credenciales.set({...admin, titulo: `Administrador de ${nombre.trim()} creado`});
        this.copiado.set(false);
        this.guardando.set(false);
        this.cerrarForm();
        this.cargar();
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.guardando.set(false);
        // Si la empresa alcanzó a crearse, queda en la lista para agregarle el administrador.
        this.cargar();
      }
    });
  }

  abrirEdicion(e: Empresa): void {
    this.cerrarForm();
    this.editForm.reset({nombre: e.nombre, slug: e.slug});
    this.editando.set(e);
  }

  guardarEdicion(e: Empresa): void {
    const {nombre, slug} = this.editForm.getRawValue();
    if (!nombre.trim()) {
      this.error.set('Escribe el nombre del negocio');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    this.api.update(e.id, nombre.trim(), slug.trim()).subscribe({
      next: () => { this.guardando.set(false); this.editando.set(null); this.cargar(); },
      error: err => { this.guardando.set(false); this.error.set(apiMessage(err)); }
    });
  }

  toggleEmpresa(empresa: Empresa, event: Event): void {
    const input = event.target as HTMLInputElement;
    const activa = input.checked;
    this.api.setActiva(empresa.id, activa).subscribe({
      next: () => this.empresas.update(list => list.map(e => e.id === empresa.id ? {...e, activa} : e)),
      error: err => {
        input.checked = !activa;
        this.error.set(apiMessage(err));
      }
    });
  }

  abrirAdministrador(empresa: Empresa, admin: Administrador | null): void {
    this.focoAntes = document.activeElement as HTMLElement | null;
    this.credenciales.set(null);
    this.errorAdmin.set('');
    this.confirmarClave.set(false);
    this.adminForm.reset({nombre: admin?.nombre ?? '', email: admin?.email ?? '', enviarCorreo: this.correoActivo()});
    this.adminDe.set({empresa, admin});
    // Después de pintar: antes de eso el campo no existe.
    afterNextRender(() => document.getElementById('a-nombre')?.focus(), {injector: this.injector});
  }

  cerrarAdministrador(): void {
    if (!this.adminDe()) return;
    this.adminDe.set(null);
    this.credenciales.set(null);
    this.focoAntes?.focus();
  }

  cerrarDialogos(): void {
    this.cerrarAdministrador();
    this.modulosDe.set(null);
  }

  invalido(campo: 'nombre' | 'email'): boolean {
    const c = this.adminForm.controls[campo];
    return c.invalid && c.touched;
  }

  guardarAdministrador(d: {empresa: Empresa; admin: Administrador | null}): void {
    this.adminForm.markAllAsTouched();
    if (this.adminForm.invalid || this.trabajando()) {
      setTimeout(() => document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')?.focus());
      return;
    }
    const {nombre, email, enviarCorreo} = this.adminForm.getRawValue();
    this.trabajando.set(true);
    this.errorAdmin.set('');
    const listo = () => this.trabajando.set(false);
    const fallo = (err: unknown) => { listo(); this.errorAdmin.set(apiMessage(err)); };
    if (d.admin) {
      this.api.updateAdmin(d.admin.id, nombre.trim(), email.trim()).subscribe({
        next: () => { listo(); this.cargar(); this.cerrarAdministrador(); },
        error: fallo
      });
    } else {
      this.api.createAdmin(d.empresa.id, nombre.trim(), email.trim(), this.correoActivo() && enviarCorreo).subscribe({
        next: admin => {
          listo();
          this.credenciales.set({...admin, titulo: `Administrador de ${d.empresa.nombre} creado`});
          this.copiado.set(false);
          this.cargar();
        },
        error: fallo
      });
    }
  }

  /** Se guarda al tocar el interruptor; si falla, vuelve a como estaba. */
  cambiarAcceso(d: {empresa: Empresa; admin: Administrador | null}, a: Administrador, ev: Event): void {
    const input = ev.target as HTMLInputElement, activo = input.checked;
    this.trabajando.set(true);
    this.errorAdmin.set('');
    this.api.setUsuarioActivo(a.id, activo).subscribe({
      next: () => {
        this.trabajando.set(false);
        this.confirmarClave.set(false);
        this.adminDe.set({...d, admin: {...a, activo}});
        this.cargar();
      },
      error: err => {
        input.checked = !activo;
        this.trabajando.set(false);
        this.errorAdmin.set(apiMessage(err));
      }
    });
  }

  /** Con el correo activo, la contraseña nueva le llega por correo; si no, se muestra para entregarla. */
  generarClave(d: {empresa: Empresa; admin: Administrador | null}, a: Administrador): void {
    this.trabajando.set(true);
    this.errorAdmin.set('');
    this.api.restablecerPassword(a.id, this.correoActivo()).subscribe({
      next: r => {
        this.trabajando.set(false);
        this.confirmarClave.set(false);
        this.adminDe.set({...d, admin: {...a, debeCambiarPassword: true}});
        this.credenciales.set({...r, titulo: `Contraseña nueva para ${a.nombre}`});
        this.copiado.set(false);
        this.cargar();
      },
      error: err => {
        this.trabajando.set(false);
        this.errorAdmin.set(apiMessage(err));
      }
    });
  }

  copiar(c: Credenciales): void {
    const texto = `Agorá Catalog\nCorreo: ${c.email}\nContraseña temporal: ${c.passwordTemporal}`;
    navigator.clipboard?.writeText(texto).then(() => this.copiado.set(true), () => this.copiado.set(false));
  }

  private cargar(): void {
    this.api.list().subscribe({
      next: list => {
        this.empresas.set(list);
        this.cargando.set(false);
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.cargando.set(false);
      }
    });
  }
}
