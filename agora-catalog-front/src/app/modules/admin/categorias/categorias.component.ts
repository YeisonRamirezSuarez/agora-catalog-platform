import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray} from '@angular/cdk/drag-drop';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {ArcoComponent} from '@app/shared/components/vitrina/arco.component';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {filas, relleno} from '@app/shared/components/vitrina/mosaico.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {prepararFoto, version} from '@app/shared/utils/foto';
import {ADMIN_LINKS, AdminService, Categoria, fotoPorCategoria} from '../admin.service';

/** Categorías: agregar, renombrar, ocultar, ordenar arrastrando y elegir la franja grande del inicio. */
@Component({
  selector: 'app-categorias',
  imports: [ArcoComponent, MarcaAguaComponent, PanelShellComponent, FormsModule, NgTemplateOutlet, RouterLink, CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="Categorías">
            <h1 class="font-display text-[26px] font-semibold leading-tight text-white">Categorías</h1>
            <p class="ayuda mb-2 mt-1 text-sm text-night-muted">El orden de la mesa es el de tu catálogo.</p>
            @if (actual(); as c) {
              <app-arco [opciones]="opciones()" [elegida]="c.id" (elegir)="elegido.set($event)" />
              <section class="cesta" [attr.aria-label]="'Ajustes de ' + c.nombre">
                <ng-container [ngTemplateOutlet]="ajustes" [ngTemplateOutletContext]="{$implicit: c}" />
              </section>
            } @else {
              <section class="cesta sola" aria-label="Categoría"><app-marca-agua icono="etiqueta" [texto]="cargando() ? 'Cargando…' : 'Crea tu primera categoría'" /></section>
            }
          </aside>
          <div class="mesa llena">
            <div class="sticky top-0 z-10 -mx-6 bg-white px-6 py-5">
              <div class="flex min-h-12 flex-wrap items-baseline gap-x-4">
                <h2 class="font-display text-3xl font-semibold">Así salen en tu catálogo</h2>
                <p class="text-muted">Arrastra una para cambiarla de puesto.</p>
              </div>
              <ng-container [ngTemplateOutlet]="avisos" />
            </div>
            <ng-container [ngTemplateOutlet]="lista" />
          </div>
        </div>
      } @else {
        <h1 class="page-title text-white">Categorías</h1>
        <p class="mt-1 text-night-muted">Toca una para editarla. Arrástrala de los puntos para cambiarla de puesto.</p>
        <ng-container [ngTemplateOutlet]="avisos" />
        <div class="mt-4"><ng-container [ngTemplateOutlet]="lista" /></div>
        @if (actual(); as c) {
          <div class="velo" (click)="$event.target === $event.currentTarget ? elegido.set(null) : null">
            <section class="hoja-baja" role="dialog" aria-modal="true" [attr.aria-label]="'Ajustes de ' + c.nombre">
              <ng-container [ngTemplateOutlet]="avisos" />
              <ng-container [ngTemplateOutlet]="ajustes" [ngTemplateOutletContext]="{$implicit: c}" />
              <button type="button" class="btn btn-dark min-h-12 w-full" (click)="elegido.set(null)">Listo</button>
            </section>
          </div>
        }
      }

      <ng-template #avisos>
        @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }
        @if (aviso()) { <p class="alert-ok mt-3" role="status">{{ aviso() }}</p> }
      </ng-template>

      <ng-template #lista>
        <ol class="cuadros crece" [style.--a2]="relleno(categorias().length, 2)" [style.--a3]="relleno(categorias().length, 3)" [style.--a4]="relleno(categorias().length, 4)"
            [style.--f2]="filas(categorias().length, 2)" [style.--f3]="filas(categorias().length, 3)" [style.--f4]="filas(categorias().length, 4)"
            cdkDropList cdkDropListOrientation="mixed" (cdkDropListDropped)="soltar($event)">
          @for (c of categorias(); track c.id; let i = $index) {
            <li class="cuadro" cdkDrag [class.sin-foto]="!foto(c)" [class.apagado]="!c.activa" [class.elegido]="escritorio() && c.id === actual()?.id">
              @if (foto(c); as f) { <img [src]="f" alt="" loading="lazy"> } @else { <span class="inicial-cuadro" aria-hidden="true">{{ c.nombre.charAt(0) }}</span> }
              <span class="rotulo-cuadro">
                <span class="titulo-cuadro">{{ c.nombre }}</span>
                <span class="pie-cuadro">{{ c.productos === 1 ? '1 producto' : c.productos + ' productos' }}</span>
                @if (c.bannerActivo) { <span class="chapa">Franja en el inicio</span> }
                @if (!c.activa) { <span class="chapa">Oculta</span> }
              </span>
              <button type="button" class="tocar" [attr.aria-label]="'Editar ' + c.nombre" (click)="elegido.set(c.id)"></button>
              <span class="numero-cuadro" aria-hidden="true">{{ i + 1 }}</span>
              <button type="button" class="asa" cdkDragHandle [attr.aria-label]="'Mover ' + c.nombre + '. Usa las flechas.'" (keydown)="teclado($event, i)">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>
              </button>
            </li>
          }
          @if (!cargando()) {
            <li class="cuadro-nuevo">
              <form class="grid w-full max-w-md gap-2" (ngSubmit)="agregar()">
                <label for="c-nueva" class="font-display text-xl font-semibold">Categoría nueva</label>
                <span class="flex flex-wrap gap-2">
                  <input class="input min-w-0 flex-1 basis-24" id="c-nueva" name="nueva" [(ngModel)]="nueva" placeholder="Nombre" maxlength="60">
                  <button class="btn btn-dark px-4 max-sm:flex-1" [disabled]="!nueva.trim()">Agregar</button>
                </span>
              </form>
            </li>
          }
        </ol>
      </ng-template>

      <ng-template #ajustes let-c>
        <div class="flex min-h-0 flex-1 flex-col gap-3">
          <div class="field"><label for="c-nombre">Nombre</label>
            <input #campo class="input font-display text-xl font-semibold" id="c-nombre" [value]="c.nombre" maxlength="60" (change)="renombrar(c, campo)"></div>
          <label class="flex min-h-11 items-center justify-between gap-3 font-semibold">{{ c.activa ? 'Se ve en el catálogo' : 'Oculta en el catálogo' }}
            <input type="checkbox" class="switch" role="switch" [checked]="c.activa" [attr.aria-label]="c.nombre + ' visible en el catálogo'" (change)="visible(c, $event)">
          </label>
          <button type="button" class="franja-chica" (click)="abrirFranja(c)">
            @if (c.bannerUrl ? version(c.bannerUrl, 1200) : foto(c); as f) { <img [src]="f" alt=""> }
            <span class="relative grid gap-0.5 text-left">
              <span class="font-display text-lg font-semibold leading-tight">{{ c.bannerActivo ? (c.bannerTitulo || c.nombre) : c.nombre }}</span>
              <span class="text-sm underline underline-offset-[3px]">{{ c.bannerActivo ? 'Cambiar franja' : 'Poner franja en el inicio' }}</span>
            </span>
          </button>
          <div class="mt-auto flex items-center justify-between gap-3">
            @if (c.productos) { <a class="btn-link inline-flex !min-h-11 items-center" routerLink="/admin/productos" [queryParams]="{categoria: c.id}">Ver sus productos</a> }
            <button type="button" class="btn-link ml-auto inline-flex !min-h-11 items-center !text-danger" [attr.aria-label]="'Eliminar ' + c.nombre" (click)="eliminar(c)">Eliminar</button>
          </div>
        </div>
      </ng-template>

      @if (franja(); as c) {
        <div class="velo centrado" (click)="$event.target === $event.currentTarget ? franja.set(null) : null">
          <form class="hoja-baja !max-w-3xl" role="dialog" aria-modal="true" [attr.aria-label]="'Franja de ' + c.nombre" (ngSubmit)="guardarFranja(c)">
            <div>
              <h2 class="font-display text-2xl font-semibold">Franja de «{{ c.nombre }}»</h2>
              @if (otraConFranja(c); as otra) { <p class="text-sm text-muted">Reemplaza a la de «{{ otra }}»: solo una categoría tiene franja.</p> }
            </div>
            <label class="franja-viva">
              @if (previaFranja() || c.bannerUrl; as f) { <img [src]="version(f, 1200)" alt=""> }
              <span class="texto-franja">
                <span class="whitespace-pre-line font-display text-2xl font-semibold leading-tight sm:text-4xl">{{ datos.titulo }}</span>
                <span class="max-w-[30ch] text-sm sm:text-base">{{ datos.frase }}</span>
              </span>
              @if (datos.nota) { <span class="nota-franja font-hand">{{ datos.nota }}</span> }
              <span class="chapa absolute bottom-3 right-3">{{ previaFranja() || c.bannerUrl ? 'Cambiar foto' : 'Elegir foto' }}</span>
              <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="elegirFoto($event)">
            </label>
            @if (errorFranja()) { <p class="alert-error" role="alert">{{ errorFranja() }}</p> }
            <div class="grid gap-3 sm:grid-cols-3">
              <div class="field"><label for="f-tit">Título</label><textarea class="input py-2" id="f-tit" name="titulo" rows="2" maxlength="40" [(ngModel)]="datos.titulo" placeholder="Combos de la casa"></textarea></div>
              <div class="field"><label for="f-fra">Frase</label><textarea class="input py-2" id="f-fra" name="frase" rows="2" maxlength="80" [(ngModel)]="datos.frase"></textarea></div>
              <div class="field"><label for="f-not">Nota escrita a mano</label><textarea class="input py-2" id="f-not" name="nota" rows="2" maxlength="32" [(ngModel)]="datos.nota" placeholder="Listos para disfrutar"></textarea></div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="btn btn-dark min-h-12 max-sm:flex-1" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar franja' }}</button>
              @if (c.bannerActivo) { <button type="button" class="btn min-h-12" (click)="quitarFranja(c)">Quitar franja</button> }
              <button type="button" class="btn-link !min-h-11 px-3" (click)="franja.set(null)">Cancelar</button>
            </div>
          </form>
        </div>
      }
    </app-panel-shell>
  `
})
export class CategoriasComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  readonly links = ADMIN_LINKS;
  readonly escritorio = escritorio();
  readonly relleno = relleno;
  readonly filas = filas;
  readonly version = version;

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly categorias = signal<Categoria[]>([]);
  /** La que se está editando; en computador siempre hay una. */
  readonly elegido = signal<number | null>(null);
  readonly actual = computed(() => this.categorias().find(c => c.id === this.elegido()) ?? (this.escritorio() ? this.categorias()[0] : undefined));
  readonly opciones = computed(() => this.categorias().map(c => ({id: c.id, nombre: c.nombre, cuenta: c.productos})));
  /** La foto de un producto de cada categoría: así se ven sin tener foto propia. */
  readonly fotos = signal<ReadonlyMap<number, string>>(new Map());
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardando = signal(false);
  readonly franja = signal<Categoria | null>(null);
  /** Errores de la franja: dentro del modal, porque el de la página queda tapado. */
  readonly errorFranja = signal('');
  readonly previaFranja = signal('');
  nueva = '';
  datos = {titulo: '', frase: '', nota: ''};
  private fotoFranja: File | null = null;

  ngOnInit(): void {
    this.api.todosLosProductos().subscribe({next: p => this.fotos.set(fotoPorCategoria(p)), error: () => undefined});
    this.cargar();
  }

  foto(c: Categoria): string | null {
    return c.imagenUrl ?? this.fotos().get(c.id) ?? null;
  }

  private cargar(): void {
    this.api.categorias().subscribe({
      next: c => {
        this.categorias.set(c);
        this.cargando.set(false);
      },
      error: err => {
        this.error.set(apiMessage(err));
        this.cargando.set(false);
      }
    });
  }

  agregar(): void {
    const nombre = this.nueva.trim();
    if (!nombre) return;
    this.api.crearCategoria(nombre).subscribe({
      next: c => {
        this.categorias.update(l => [...l, c]);
        this.nueva = '';
        if (this.escritorio()) this.elegido.set(c.id);
        this.avisar(`Categoría «${c.nombre}» agregada.`);
      },
      error: err => this.error.set(apiMessage(err))
    });
  }

  renombrar(c: Categoria, input: HTMLInputElement): void {
    const nombre = input.value.trim();
    if (!nombre || nombre === c.nombre) {
      input.value = c.nombre;
      return;
    }
    this.guardar({...c, nombre}, () => input.value = c.nombre);
  }

  visible(c: Categoria, e: Event): void {
    const input = e.target as HTMLInputElement;
    this.guardar({...c, activa: input.checked}, () => input.checked = !input.checked);
  }

  soltar(e: CdkDragDrop<Categoria[]>): void {
    if (e.previousIndex === e.currentIndex) return;
    this.mover(e.previousIndex, e.currentIndex);
  }

  /** Mover con el teclado: flechas sobre el asa. */
  teclado(e: KeyboardEvent, i: number): void {
    const destino = /^Arrow(Up|Left)$/.test(e.key) ? i - 1 : /^Arrow(Down|Right)$/.test(e.key) ? i + 1 : -1;
    if (destino < 0 || destino >= this.categorias().length) return;
    e.preventDefault();
    this.mover(i, destino);
    // El foco sigue al asa de la categoría movida.
    setTimeout(() => (document.querySelectorAll<HTMLElement>('.cdk-drag-handle')[destino])?.focus());
  }

  eliminar(c: Categoria): void {
    if (!confirm(`¿Eliminar la categoría «${c.nombre}»?`)) return;
    this.api.eliminarCategoria(c.id).subscribe({
      next: () => {
        this.categorias.update(l => l.filter(x => x.id !== c.id));
        this.elegido.set(null);
        this.avisar(`Categoría «${c.nombre}» eliminada.`);
      },
      error: err => this.error.set(apiMessage(err))
    });
  }

  abrirFranja(c: Categoria): void {
    this.datos = {titulo: c.bannerTitulo ?? c.nombre, frase: c.bannerFrase ?? '', nota: c.bannerNota ?? ''};
    this.fotoFranja = null;
    this.previaFranja.set('');
    this.error.set('');
    this.errorFranja.set('');
    if (!this.escritorio()) this.elegido.set(null);
    this.franja.set(c);
  }

  otraConFranja(c: Categoria): string | null {
    return this.categorias().find(x => x.bannerActivo && x.id !== c.id)?.nombre ?? null;
  }

  async elegirFoto(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement, elegida = input.files?.[0];
    input.value = '';
    if (!elegida) return;
    let f: File;
    try {
      f = await prepararFoto(elegida, 4000);
    } catch (err) {
      this.errorFranja.set((err as Error).message);
      return;
    }
    this.errorFranja.set('');
    this.fotoFranja = f;
    this.previaFranja.set(URL.createObjectURL(f));
  }

  guardarFranja(c: Categoria): void {
    this.guardando.set(true);
    this.api.guardarFranja(c.id, this.datos, this.fotoFranja).subscribe({
      next: () => {
        this.guardando.set(false);
        this.franja.set(null);
        this.avisar(`«${c.nombre}» sale como franja en el inicio.`);
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.errorFranja.set(apiMessage(err));
      }
    });
  }

  quitarFranja(c: Categoria): void {
    this.api.quitarFranja(c.id).subscribe({
      next: actualizada => {
        this.categorias.update(l => l.map(x => x.id === c.id ? actualizada : x));
        this.franja.set(null);
        this.avisar('Franja quitada.');
      },
      error: err => this.errorFranja.set(apiMessage(err))
    });
  }

  private mover(desde: number, hasta: number): void {
    const antes = this.categorias(), lista = [...antes];
    moveItemInArray(lista, desde, hasta);
    this.categorias.set(lista);
    this.api.ordenarCategorias(lista.map(c => c.id)).subscribe({
      next: c => this.categorias.set(c),
      error: err => {
        this.categorias.set(antes);
        this.error.set(apiMessage(err));
      }
    });
  }

  private guardar(c: Categoria, deshacer: () => void): void {
    this.api.actualizarCategoria(c).subscribe({
      next: actualizada => this.categorias.update(l => l.map(x => x.id === c.id ? actualizada : x)),
      error: err => {
        deshacer();
        this.error.set(apiMessage(err));
      }
    });
  }

  private avisar(m: string): void {
    this.error.set('');
    this.aviso.set(m);
  }
}
