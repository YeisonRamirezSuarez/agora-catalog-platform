import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, effect, inject, input, OnInit, signal} from '@angular/core';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {prepararFoto} from '@app/shared/utils/foto';
import {ADMIN_LINKS, AdminService, Categoria, cop, Presentacion, Producto, ProductoForm, UNIDADES, UnidadVenta} from '../admin.service';

/** Una fila de "Otras presentaciones". */
const grupoPresentacion = (fb: FormBuilder, v?: Presentacion) => fb.group({
  nombre: [v?.nombre ?? '', [Validators.required, Validators.maxLength(60)]],
  precio: [v?.precio ?? null as number | null, [Validators.required, Validators.min(0)]],
  precioOferta: [v?.precioOferta ?? null as number | null, Validators.min(0)],
});
type GrupoPresentacion = ReturnType<typeof grupoPresentacion>;

/** Crear o editar un producto, con su foto. */
@Component({
  selector: 'app-producto-form',
  imports: [NgTemplateOutlet, PanelShellComponent, ReactiveFormsModule, RouterLink],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate [class.puesto]="escritorio()">
        <ng-template #foto>
          <section class="grid gap-3" aria-label="Foto">
            <div class="foto-producto">
              @if (vista()) { <img [src]="vista()" alt=""> }
              @else { <span aria-hidden="true">{{ (form.value.nombre || 'A').charAt(0).toUpperCase() }}</span> }
              @if (form.value.destacado) { <b class="chapa">Más vendido</b> }
            </div>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
              <label class="btn min-h-11 flex-1 cursor-pointer">
                {{ vista() ? 'Cambiar foto' : 'Elegir foto' }}
                <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="elegirFoto($event)">
              </label>
              @if (producto()?.imagenUrl && !archivo()) {
                <button type="button" class="btn-link min-h-11" (click)="quitarFoto()">Quitar foto</button>
              }
            </div>
            <p class="hint">JPG, PNG o WebP. Se achica sola para que suba rápido.</p>
          </section>
        </ng-template>
        <ng-template #avisos>
          @if (error()) { <p class="alert-error" role="alert">{{ error() }}</p> }
          @if (aviso()) { <p class="alert-ok" role="status">{{ aviso() }}</p> }
        </ng-template>
        <ng-template #borrar>
          @if (id()) { <button type="button" class="btn-link min-h-11 justify-self-start text-danger" (click)="eliminar()">Eliminar producto</button> }
        </ng-template>
        <ng-template #basico>
          <section class="grid content-start gap-4 sm:grid-cols-2" aria-labelledby="b-h">
            <h2 id="b-h" class="font-display text-2xl font-semibold sm:col-span-2">El producto</h2>
            <div class="field sm:col-span-2">
              <label for="p-nombre">Nombre</label>
              <input class="input min-h-12 text-lg font-semibold" id="p-nombre" formControlName="nombre" maxlength="120">
            </div>
            <div class="field">
              <label for="p-cat">Categoría</label>
              <select class="input" id="p-cat" formControlName="categoriaId">
                <option [ngValue]="null" disabled>Elige una categoría</option>
                @for (c of categorias(); track c.id) { <option [ngValue]="c.id">{{ c.nombre }}</option> }
              </select>
              @if (!categorias().length) { <p class="hint">Primero crea una categoría en <a routerLink="/admin/categorias" class="underline">Categorías</a>.</p> }
            </div>
            <div class="field">
              <label for="p-codigo">Código</label>
              <input class="input" id="p-codigo" formControlName="codigo" autocapitalize="characters" maxlength="40">
              <p class="hint">Único. Las fotos del ZIP se asignan por este código.</p>
            </div>
            <div class="field sm:col-span-2">
              <label for="p-desc">Descripción</label>
              <textarea class="input py-2.5" id="p-desc" formControlName="descripcion" rows="4" maxlength="500"></textarea>
              <p class="hint">Se ve al tocar el producto en el catálogo.</p>
            </div>
            <div class="flex flex-wrap gap-x-8 gap-y-1 sm:col-span-2">
              <label class="inline-flex min-h-11 items-center gap-3 font-semibold" [class.text-muted]="!vista()"><input type="checkbox" class="switch" role="switch" formControlName="disponible" [attr.aria-describedby]="vista() ? null : 'p-disp-hint'"> Disponible</label>
              <label class="inline-flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" class="switch" role="switch" formControlName="destacado"> Marcar como «Más vendido»</label>
              @if (!vista()) { <p class="hint w-full" id="p-disp-hint">Súbele una foto para poder activarlo.</p> }
            </div>
          </section>
        </ng-template>
        <ng-template #precios>
          <section class="grid min-w-0 grid-cols-2 content-start gap-4 2xl:grid-cols-3" aria-labelledby="v-h">
            <h2 id="v-h" class="font-display text-2xl col-span-full font-semibold">Cómo se vende</h2>
            <div class="field max-2xl:col-span-2">
              <label for="p-pres">Presentación</label>
              <input class="input" id="p-pres" formControlName="presentacion" placeholder="Ej.: Tajado x 250 g" maxlength="60">
            </div>
            <div class="field">
              <label for="p-unidad">Se vende por</label>
              <select class="input" id="p-unidad" formControlName="unidadVenta">
                @for (u of unidades; track u.valor) { <option [value]="u.valor">{{ u.texto }}</option> }
              </select>
            </div>
            <div class="field">
              <label for="p-precio">Precio</label>
              <input class="input font-bold" id="p-precio" formControlName="precio" inputmode="numeric" type="number" min="0" step="50" aria-describedby="h-precio">
              <p class="hint" id="h-precio">En pesos, sin puntos.</p>
            </div>
          </section>
          <fieldset class="grid min-w-0 grid-cols-2 content-start gap-4 2xl:grid-cols-3">
            <legend class="mb-3 font-display text-2xl font-semibold">Oferta <span class="font-sans text-base font-normal text-muted">opcional</span></legend>
            <div class="field max-2xl:col-span-2">
              <label for="p-oferta">Precio de oferta</label>
              <input class="input" id="p-oferta" formControlName="precioOferta" inputmode="numeric" type="number" min="0" step="50">
            </div>
            <div class="field">
              <label for="p-desde">Desde</label>
              <input class="input min-w-0 px-2" id="p-desde" type="date" formControlName="ofertaDesde">
            </div>
            <div class="field">
              <label for="p-hasta">Hasta</label>
              <input class="input min-w-0 px-2" id="p-hasta" type="date" formControlName="ofertaHasta">
            </div>
            <p class="hint col-span-full">Sin fechas, queda activa hasta que borres el precio de oferta.</p>
          </fieldset>
          <fieldset class="grid content-start gap-3" formArrayName="presentaciones">
            <legend class="mb-3 font-display text-2xl font-semibold">Otras presentaciones <span class="font-sans text-base font-normal text-muted">opcional</span></legend>
            @for (g of presentaciones.controls; track g; let i = $index) {
              <div class="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_auto] sm:items-end sm:border-0 sm:pt-0" [formGroupName]="i">
                <div class="field col-span-2 sm:col-span-1"><label [for]="'v-nom-' + i">Nombre</label>
                  <input class="input" [id]="'v-nom-' + i" formControlName="nombre" maxlength="60" placeholder="Media libra"></div>
                <div class="field"><label [for]="'v-pre-' + i">Precio</label>
                  <input class="input" [id]="'v-pre-' + i" formControlName="precio" inputmode="numeric" type="number" min="0" step="50"></div>
                <div class="field"><label [for]="'v-of-' + i">Oferta</label>
                  <input class="input" [id]="'v-of-' + i" formControlName="precioOferta" inputmode="numeric" type="number" min="0" step="50"></div>
                <button type="button" class="btn-link col-span-2 min-h-11 justify-self-start sm:col-span-1" (click)="presentaciones.removeAt(i)"
                        [attr.aria-label]="'Quitar la presentación ' + (i + 1)">Quitar</button>
              </div>
            }
            @if (presentaciones.length < 6) {
              <button type="button" class="btn min-h-11 justify-self-start" (click)="agregarPresentacion()">+ Agregar presentación</button>
            }
            <p class="hint">Cada una con su precio, por ejemplo «Media libra». Su oferta usa las mismas fechas.</p>
          </fieldset>
        </ng-template>

        @if (escritorio()) {
          <aside class="mando" aria-label="Así queda">
            <a routerLink="/admin/productos" class="link-noche -mt-2 inline-flex min-h-11 items-center self-start text-sm">← Productos</a>
            <h1 class="mb-4 line-clamp-2 font-display text-[26px] font-semibold leading-tight text-white">{{ form.value.nombre || (id() ? 'Producto' : 'Nuevo producto') }}</h1>
            <div class="cesta sola !mt-0 gap-3">
              <ng-container [ngTemplateOutlet]="foto" />
              <p class="mt-auto flex items-baseline justify-between gap-3 border-t border-line pt-3">
                <span class="min-w-0 truncate text-muted">{{ form.value.presentacion || 'Precio' }}</span>
                <span class="font-display text-3xl font-semibold">{{ cop(form.value.precio ?? 0) }}</span>
              </p>
              <ng-container [ngTemplateOutlet]="avisos" />
              <button class="btn btn-dark min-h-14 w-full shrink-0 rounded-xl text-lg" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : id() ? 'Guardar cambios' : 'Crear producto' }}</button>
              <a class="btn-link inline-flex min-h-11 shrink-0 items-center justify-center" routerLink="/admin/productos">Cancelar</a>
            </div>
          </aside>
          <div class="mesa">
            <div class="grid gap-x-14 gap-y-9 py-7 xl:grid-cols-2">
              <div class="grid content-start gap-6"><ng-container [ngTemplateOutlet]="basico" /><ng-container [ngTemplateOutlet]="borrar" /></div>
              <div class="grid content-start gap-9"><ng-container [ngTemplateOutlet]="precios" /></div>
            </div>
          </div>
        } @else {
          <a routerLink="/admin/productos" class="link-noche -mt-2 inline-flex min-h-11 items-center text-sm">← Productos</a>
          <h1 class="page-title text-white">{{ producto()?.nombre ?? (id() ? 'Producto' : 'Nuevo producto') }}</h1>
          <div class="papel mt-4"><ng-container [ngTemplateOutlet]="foto" /></div>
          <div class="papel mt-3"><ng-container [ngTemplateOutlet]="basico" /></div>
          <div class="papel mt-3 grid gap-7"><ng-container [ngTemplateOutlet]="precios" /><ng-container [ngTemplateOutlet]="borrar" /></div>
          <div class="mt-3 empty:hidden"><ng-container [ngTemplateOutlet]="avisos" /></div>
          <div class="pie-guardar">
            <a class="btn btn-noche min-h-12" routerLink="/admin/productos">Cancelar</a>
            <button class="btn btn-dark min-h-12 flex-1" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : id() ? 'Guardar cambios' : 'Crear producto' }}</button>
          </div>
        }
      </form>
    </app-panel-shell>
  `
})
export class ProductoFormComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly links = ADMIN_LINKS;
  readonly cop = cop;
  readonly escritorio = escritorio();
  readonly unidades = UNIDADES;
  /** Parámetro de la ruta /admin/productos/:id (vacío al crear). */
  readonly id = input<string>();

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly categorias = signal<Categoria[]>([]);
  readonly producto = signal<Producto | null>(null);
  readonly archivo = signal<File | null>(null);
  readonly previa = signal('');
  readonly vista = computed(() => this.previa() || this.producto()?.imagenUrl || '');
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardando = signal(false);

  private readonly fb = inject(FormBuilder);
  readonly form = this.fb.group({
    codigo: ['', [Validators.required, Validators.maxLength(40)]],
    categoriaId: [null as number | null, Validators.required],
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    descripcion: [''],
    presentacion: [''],
    unidadVenta: ['UNIDAD' as UnidadVenta, Validators.required],
    precio: [null as number | null, [Validators.required, Validators.min(0)]],
    precioOferta: [null as number | null, Validators.min(0)],
    ofertaDesde: [null as string | null],
    ofertaHasta: [null as string | null],
    disponible: [true],
    destacado: [false],
    presentaciones: this.fb.array<GrupoPresentacion>([]),
  });

  /** Sin foto no se activa (el back también lo exige): el interruptor queda apagado hasta que haya una. */
  private readonly sinFotoApagado = effect(() => {
    const c = this.form.controls.disponible;
    if (!this.vista()) {
      c.setValue(false);
      c.disable();
    } else if (c.disabled) {
      c.enable();
      c.setValue(this.producto()?.disponible ?? true);
    }
  });

  get presentaciones() {
    return this.form.controls.presentaciones;
  }

  agregarPresentacion(): void {
    this.presentaciones.push(grupoPresentacion(this.fb));
  }

  ngOnInit(): void {
    this.api.categorias().subscribe({
      next: c => {
        this.categorias.set(c);
        if (!this.id() && c.length === 1) this.form.patchValue({categoriaId: c[0].id});
      },
      error: err => this.error.set(apiMessage(err))
    });
    const id = Number(this.id());
    if (id) {
      this.api.producto(id).subscribe({
        next: p => {
          this.producto.set(p);
          const {presentaciones, ...resto} = p;
          this.form.patchValue({...resto, descripcion: p.descripcion ?? '', presentacion: p.presentacion ?? ''});
          this.presentaciones.clear();
          presentaciones.forEach(v => this.presentaciones.push(grupoPresentacion(this.fb, v)));
        },
        error: err => this.error.set(apiMessage(err))
      });
    }
  }

  async elegirFoto(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement, elegida = input.files?.[0];
    input.value = '';
    if (!elegida) return;
    let f: File;
    try {
      f = await prepararFoto(elegida, 1600);
    } catch (err) {
      this.error.set((err as Error).message);
      return;
    }
    this.error.set('');
    this.archivo.set(f);
    this.previa.set(URL.createObjectURL(f));
  }

  guardar(): void {
    this.form.markAllAsTouched();
    this.aviso.set('');
    const v = this.form.getRawValue();
    const faltan = !v.codigo?.trim() || !v.nombre?.trim() || v.categoriaId === null || v.precio === null;
    if (this.presentaciones.invalid) {
      this.error.set('Completa el nombre y el precio de cada presentación, o quita las que no uses.');
      return;
    }
    if (faltan || this.form.invalid) {
      this.error.set('Completa código, categoría, nombre y precio.');
      return;
    }
    const datos: ProductoForm = {
      codigo: v.codigo!.trim(), categoriaId: v.categoriaId, nombre: v.nombre!.trim(), descripcion: v.descripcion ?? '',
      presentacion: v.presentacion ?? '', unidadVenta: v.unidadVenta!, precio: Math.round(v.precio!),
      precioOferta: v.precioOferta === null || (v.precioOferta as unknown) === '' ? null : Math.round(v.precioOferta),
      ofertaDesde: v.ofertaDesde || null, ofertaHasta: v.ofertaHasta || null,
      disponible: !!v.disponible, destacado: !!v.destacado,
      presentaciones: v.presentaciones.map(x => ({
        nombre: x.nombre!.trim(), precio: Math.round(x.precio!),
        precioOferta: x.precioOferta === null || (x.precioOferta as unknown) === '' ? null : Math.round(x.precioOferta)
      }))
    };
    this.guardando.set(true);
    this.error.set('');
    const id = Number(this.id());
    const guardar$ = id ? this.api.actualizarProducto(id, datos) : this.api.crearProducto(datos);
    guardar$.subscribe({
      next: p => {
        const foto = this.archivo();
        if (!foto) return this.listo(p, !id);
        // La foto se sube después de guardar: un producto nuevo necesita su id.
        this.api.subirFoto(p.id, foto).subscribe({
          next: conFoto => this.listo(conFoto, !id),
          error: err => {
            this.guardando.set(false);
            this.producto.set(p);
            this.error.set(`El producto quedó guardado, pero la foto no: ${apiMessage(err)}`);
            if (!id) void this.router.navigate(['/admin/productos', p.id], {replaceUrl: true});
          }
        });
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.guardando.set(false);
      }
    });
  }

  quitarFoto(): void {
    const p = this.producto();
    if (!p) return;
    this.api.quitarFoto(p.id).subscribe({
      next: actualizado => {
        this.producto.set(actualizado);
        if (p.disponible) this.aviso.set('Quitaste la foto: el producto quedó agotado hasta que subas otra.');
      },
      error: err => this.error.set(apiMessage(err))
    });
  }

  eliminar(): void {
    const p = this.producto();
    if (!p || !confirm(`¿Eliminar «${p.nombre}»? También sale de sus colecciones. No se puede deshacer.`)) return;
    this.api.eliminarProducto(p.id).subscribe({
      next: () => void this.router.navigateByUrl('/admin/productos'),
      error: err => this.error.set(apiMessage(err))
    });
  }

  private listo(p: Producto, nuevo: boolean): void {
    this.guardando.set(false);
    this.archivo.set(null);
    this.previa.set('');
    this.producto.set(p);
    this.aviso.set(nuevo ? 'Producto creado.' : 'Cambios guardados.');
    if (nuevo) void this.router.navigate(['/admin/productos', p.id], {replaceUrl: true});
  }
}
