import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray} from '@angular/cdk/drag-drop';
import {FormsModule} from '@angular/forms';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {filas, relleno} from '@app/shared/components/vitrina/mosaico.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {prepararFoto, version} from '@app/shared/utils/foto';
import {ADMIN_LINKS, AdminService, fotoPorCategoria, Coleccion, Producto} from '../admin.service';

const MAXIMO = 6;

interface Borrador {
  id?: number;
  nombre: string;
  descripcion: string;
  visible: boolean;
  productos: number[];
  imagenUrl: string | null;
}

const sinTildes = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Colecciones de «¿Cuál es el plan?»: textos de la sección, orden, productos y foto de cada plan. */
@Component({
  selector: 'app-colecciones',
  imports: [MarcaAguaComponent, PanelShellComponent, FormsModule, NgTemplateOutlet, CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" [attr.aria-label]="borrador() ? 'Colección' : 'Textos de la sección'">
            <h1 class="font-display text-[26px] font-semibold leading-tight text-white">{{ !borrador() ? 'Colecciones' : borrador()!.id ? 'Editar colección' : 'Nueva colección' }}</h1>
            <p class="ayuda mt-1 text-sm text-night-muted">{{ borrador() ? 'Elige sus productos en la mesa.' : 'Los planes del inicio de tu catálogo. Hasta ' + maximo + '.' }}</p>
            <section class="cesta sola">
              @if (borrador(); as b) { <ng-container [ngTemplateOutlet]="ficha" [ngTemplateOutletContext]="{$implicit: b}" /> }
              @else { <ng-container [ngTemplateOutlet]="textos" /> }
            </section>
          </aside>
          <div class="mesa llena">
            <div class="sticky top-0 z-10 -mx-6 bg-white px-6 py-5">
              @if (borrador(); as b) { <ng-container [ngTemplateOutlet]="buscador" [ngTemplateOutletContext]="{$implicit: b}" /> }
              @else { <ng-container [ngTemplateOutlet]="titular" /> }
              <ng-container [ngTemplateOutlet]="avisos" />
            </div>
            @if (borrador(); as b) { <ng-container [ngTemplateOutlet]="selector" [ngTemplateOutletContext]="{$implicit: b}" /> }
            @else { <ng-container [ngTemplateOutlet]="planes" /> }
          </div>
        </div>
      } @else if (borrador(); as b) {
        <h1 class="page-title text-white">{{ b.id ? 'Editar colección' : 'Nueva colección' }}</h1>
        <ng-container [ngTemplateOutlet]="avisos" />
        <section class="papel mt-4"><ng-container [ngTemplateOutlet]="ficha" [ngTemplateOutletContext]="{$implicit: b}" /></section>
        <section class="papel mt-4">
          <ng-container [ngTemplateOutlet]="buscador" [ngTemplateOutletContext]="{$implicit: b}" />
          <div class="mt-4"><ng-container [ngTemplateOutlet]="selector" [ngTemplateOutletContext]="{$implicit: b}" /></div>
        </section>
        <div class="pie-guardar">
          <button type="button" class="btn btn-noche min-h-12" (click)="cerrar()">Cancelar</button>
          <button type="submit" form="k-form" class="btn min-h-12 flex-1" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
        </div>
      } @else {
        <h1 class="page-title text-white">Colecciones</h1>
        <p class="mt-1 text-night-muted">Los planes del inicio de tu catálogo. Hasta {{ maximo }}.</p>
        <ng-container [ngTemplateOutlet]="avisos" />
        <section class="papel mt-4">
          <ng-container [ngTemplateOutlet]="titular" />
          <div class="mt-4"><ng-container [ngTemplateOutlet]="planes" /></div>
        </section>
        <details class="papel plegable mt-4"><summary>Textos de la sección</summary><div class="pt-3"><ng-container [ngTemplateOutlet]="textos" /></div></details>
      }

      <ng-template #avisos>
        @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }
        @if (aviso()) { <p class="alert-ok mt-3" role="status">{{ aviso() }}</p> }
      </ng-template>

      <!-- La sección como la ve el cliente en el inicio del catálogo. -->
      <ng-template #titular>
        <div class="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <div>
            <h2 class="font-display text-3xl font-semibold">{{ seccion.titulo || '¿Cuál es el plan?' }}</h2>
            @if (seccion.texto) { <p class="text-muted">{{ seccion.texto }}</p> }
          </div>
          @if (seccion.nota) { <p class="whitespace-pre-line font-hand text-3xl leading-none text-[#8E5F18]">{{ seccion.nota }}</p> }
        </div>
      </ng-template>

      <ng-template #collage let-f>
        <span class="collage" [class.dos]="f.length === 2 || f.length === 3" [class.una]="f.length === 1">@for (u of f; track $index) { <img [src]="u" alt="" loading="lazy"> }</span>
      </ng-template>

      <ng-template #planes>
        <ol class="cuadros crece tres" [style.--a2]="relleno(colecciones().length, 2)" [style.--a3]="relleno(colecciones().length, 3)"
            [style.--f2]="filas(colecciones().length, 2)" [style.--f3]="filas(colecciones().length, 3)"
            cdkDropList cdkDropListOrientation="mixed" (cdkDropListDropped)="soltar($event)">
          @for (k of colecciones(); track k.id; let i = $index) {
            <li class="cuadro" cdkDrag [class.sin-foto]="!k.imagenUrl && !fotos(k.productos).length" [class.apagado]="!k.visible">
              <!-- 130px: en celular basta la foto de 400, aunque la pantalla sea de las más nítidas. -->
              @if (k.imagenUrl) { <img [srcset]="version(k.imagenUrl, 400) + ' 400w, ' + k.imagenUrl + ' 1200w'" sizes="(min-width: 1024px) 33vw, 130px" [src]="version(k.imagenUrl, 400)" alt="" loading="lazy"> }
              @else if (fotos(k.productos).length) { <ng-container [ngTemplateOutlet]="collage" [ngTemplateOutletContext]="{$implicit: fotos(k.productos)}" /> }
              @else { <span class="inicial-cuadro" aria-hidden="true">{{ k.nombre.charAt(0) }}</span> }
              <span class="rotulo-cuadro">
                <span class="titulo-cuadro">{{ k.nombre }}</span>
                @if (k.descripcion) { <span class="pie-cuadro">{{ k.descripcion }}</span> }
                <span class="flex flex-wrap gap-2">
                  <span class="chapa">{{ !k.productos.length ? 'Agrega productos' : k.productos.length === 1 ? '1 producto' : k.productos.length + ' productos' }}</span>
                  @if (!k.visible) { <span class="chapa">Oculta</span> }
                </span>
              </span>
              <button type="button" class="tocar" [attr.aria-label]="'Editar ' + k.nombre" (click)="editar(k)"></button>
              <span class="numero-cuadro" aria-hidden="true">{{ i + 1 }}</span>
              <button type="button" class="asa" cdkDragHandle [attr.aria-label]="'Mover ' + k.nombre">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>
              </button>
            </li>
          }
          @if (!cargando() && colecciones().length < maximo) {
            <li class="cuadro-nuevo !p-0">
              <button type="button" class="grid size-full min-h-[96px] place-content-center justify-items-center gap-2 p-3" (click)="nueva()">
                <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                <span class="font-display text-xl font-semibold">Nueva colección</span>
              </button>
            </li>
          }
        </ol>
      </ng-template>

      <ng-template #textos>
        <form class="flex min-h-0 flex-1 flex-col gap-3" (ngSubmit)="guardarSeccion()">
          <p class="border-b border-line pb-2 font-display text-xl font-semibold max-lg:hidden">Textos de la sección</p>
          <div class="field"><label for="s-tit">Título</label><input class="input" id="s-tit" name="titulo" [(ngModel)]="seccion.titulo" maxlength="40"></div>
          <div class="field"><label for="s-tex">Texto</label><input class="input" id="s-tex" name="texto" [(ngModel)]="seccion.texto" maxlength="80"></div>
          <div class="field"><label for="s-not">Nota escrita a mano</label><textarea class="input py-2" id="s-not" name="nota" rows="2" [(ngModel)]="seccion.nota" maxlength="40" placeholder="Siempre queda bien."></textarea></div>
          @if (escritorio()) { <app-marca-agua icono="etiqueta" texto="Un plan junta productos para una ocasión" /> }
          <button class="btn btn-dark mt-auto min-h-14 w-full shrink-0 rounded-xl text-lg">Guardar textos</button>
        </form>
      </ng-template>

      <ng-template #ficha let-b>
        <form id="k-form" class="flex min-h-0 flex-1 flex-col gap-3" (ngSubmit)="guardar(b)">
          <label class="foto-plan">
            @if (previa() || b.imagenUrl) { <img [src]="previa() || b.imagenUrl" alt=""> }
            @else if (fotos(b.productos).length) { <ng-container [ngTemplateOutlet]="collage" [ngTemplateOutletContext]="{$implicit: fotos(b.productos)}" /> }
            <span class="rotulo-cuadro"><span class="titulo-cuadro">{{ b.nombre || 'Tu plan' }}</span><span class="pie-cuadro">{{ b.descripcion }}</span></span>
            <span class="chapa absolute right-3 top-3">{{ previa() || b.imagenUrl ? 'Cambiar foto' : 'Elegir foto' }}</span>
            <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="elegirFoto($event)">
          </label>
          <div class="field"><label for="k-nom">Nombre</label><input class="input" id="k-nom" name="nombre" [(ngModel)]="b.nombre" maxlength="40" placeholder="Una buena picada"></div>
          <div class="field"><label for="k-des">Descripción</label><input class="input" id="k-des" name="descripcion" [(ngModel)]="b.descripcion" maxlength="80" placeholder="Para compartir con los amigos."></div>
          <label class="flex min-h-11 items-center justify-between gap-3 font-semibold">Visible en el catálogo <input type="checkbox" class="switch" role="switch" name="visible" [(ngModel)]="b.visible"></label>
          <div class="mt-auto grid gap-1">
            @if (escritorio()) { <button class="btn btn-dark min-h-14 w-full rounded-xl text-lg" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button> }
            <div class="flex items-center justify-between">
              @if (escritorio()) { <button type="button" class="btn-link !min-h-11" (click)="cerrar()">Cancelar</button> }
              @if (b.id) { <button type="button" class="btn-link !min-h-11 !text-danger" (click)="eliminar(b)">Eliminar colección</button> }
            </div>
          </div>
        </form>
      </ng-template>

      <ng-template #buscador let-b>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
          <h2 class="mr-auto font-display text-3xl font-semibold">{{ !b.productos.length ? 'Elige sus productos' : b.productos.length === 1 ? '1 producto' : b.productos.length + ' productos' }}</h2>
          <input class="input min-h-12 min-w-40 max-w-sm flex-1 rounded-full px-5" type="search" name="buscar" [(ngModel)]="buscar" placeholder="Buscar producto" aria-label="Buscar producto">
        </div>
        <div class="fila-cat" role="group" aria-label="Mostrar">
          <button type="button" [attr.aria-pressed]="!buscar && vista() === 'elegidos'" (click)="mostrar = 'elegidos'; buscar = ''">Elegidos ({{ b.productos.length }})</button>
          @for (c of categorias(); track c) { <button type="button" [attr.aria-pressed]="!buscar && vista() === c" (click)="mostrar = c; buscar = ''">{{ c }}</button> }
        </div>
      </ng-template>

      <ng-template #selector let-b>
        <ul class="elegibles">
          @for (p of filtrados(); track p.id) {
            <li>
              <label class="elegible">
                <input type="checkbox" class="sr-only" [checked]="b.productos.includes(p.id)" (change)="alternar(b, p.id)">
                <span class="foto-elegible">@if (p.imagenThumbUrl) { <img [src]="p.imagenThumbUrl" alt="" loading="lazy"> } @else { <span aria-hidden="true">{{ p.nombre.charAt(0) }}</span> }</span>
                <span class="block truncate font-semibold">{{ p.nombre }}</span>
                <span class="block truncate text-sm text-muted">{{ p.presentacion || p.categoriaNombre }}</span>
              </label>
            </li>
          } @empty { <li class="col-span-full py-14 text-center text-muted">{{ vista() === 'elegidos' && !buscar ? 'Elige una categoría y toca sus productos.' : 'Ningún producto con esa búsqueda.' }}</li> }
        </ul>
      </ng-template>
    </app-panel-shell>
  `
})
export class ColeccionesComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  readonly links = ADMIN_LINKS;
  readonly escritorio = escritorio();
  readonly relleno = relleno;
  readonly filas = filas;
  readonly version = version;
  readonly maximo = MAXIMO;

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly colecciones = signal<Coleccion[]>([]);
  readonly productos = signal<Producto[]>([]);
  readonly borrador = signal<Borrador | null>(null);
  readonly previa = signal('');
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardando = signal(false);
  seccion = {titulo: '', texto: '', nota: ''};
  buscar = '';
  /** Qué productos se ofrecen: 'elegidos' o los de una categoría. Al buscar, se busca en todos. */
  mostrar = '';

  /** Sin elegir nada, la categoría de su primer producto o la primera del negocio. */
  vista(): string {
    const ids = this.borrador()?.productos ?? [];
    return this.mostrar || (this.productos().find(p => ids.includes(p.id)) ?? this.productos()[0])?.categoriaNombre || '';
  }

  readonly categorias = computed(() => [...new Set(this.productos().map(p => p.categoriaNombre))]);
  /** La foto de cada producto; si no tiene, una de su categoría. */
  private readonly thumbs = computed(() => {
    const porCategoria = fotoPorCategoria(this.productos());
    return new Map(this.productos().map(p => [p.id, p.imagenThumbUrl ?? porCategoria.get(p.categoriaId)]));
  });
  private foto: File | null = null;

  filtrados(): Producto[] {
    const q = sinTildes(this.buscar.trim());
    const elegidos = this.borrador()?.productos ?? [], vista = this.vista();
    return this.productos().filter(p => q ? sinTildes(`${p.nombre} ${p.codigo} ${p.categoriaNombre}`).includes(q)
      : vista === 'elegidos' ? elegidos.includes(p.id) : p.categoriaNombre === vista);
  }

  /** Hasta cuatro fotos de los productos de un plan: lo que se ve si el plan no tiene foto. */
  fotos(ids: number[]): string[] {
    return [...new Set(ids.map(id => this.thumbs().get(id)).filter((u): u is string => !!u))].slice(0, 4);
  }

  ngOnInit(): void {
    this.api.colecciones().subscribe({
      next: c => { this.colecciones.set(c); this.cargando.set(false); },
      error: err => { this.error.set(apiMessage(err)); this.cargando.set(false); }
    });
    this.api.configuracion().subscribe({
      next: c => this.seccion = {titulo: c.coleccionesTitulo, texto: c.coleccionesTexto ?? '', nota: c.coleccionesNota ?? ''},
      error: () => undefined
    });
    this.api.todosLosProductos().subscribe({next: p => this.productos.set(p), error: () => undefined});
  }

  guardarSeccion(): void {
    if (!this.seccion.titulo.trim()) {
      this.error.set('Escribe el título de la sección');
      return;
    }
    this.api.guardarSeccionColecciones(this.seccion).subscribe({
      next: () => this.avisar('Textos de la sección guardados.'),
      error: err => this.error.set(apiMessage(err))
    });
  }

  nueva(): void {
    this.abrir({nombre: '', descripcion: '', visible: true, productos: [], imagenUrl: null});
  }

  editar(k: Coleccion): void {
    this.abrir({id: k.id, nombre: k.nombre, descripcion: k.descripcion ?? '', visible: k.visible, productos: [...k.productos], imagenUrl: k.imagenUrl});
  }

  alternar(b: Borrador, id: number): void {
    b.productos = b.productos.includes(id) ? b.productos.filter(x => x !== id) : [...b.productos, id];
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
    this.foto = f;
    this.previa.set(URL.createObjectURL(f));
  }

  guardar(b: Borrador): void {
    if (!b.nombre.trim()) {
      this.error.set('Escribe el nombre de la colección');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    this.api.guardarColeccion({...b, nombre: b.nombre.trim()}).subscribe({
      next: k => {
        if (!this.foto) return this.listo(k, !b.id);
        this.api.fotoColeccion(k.id, this.foto).subscribe({
          next: conFoto => this.listo(conFoto, !b.id),
          error: err => { this.listo(k, !b.id); this.error.set(`La colección quedó guardada, pero la foto no: ${apiMessage(err)}`); }
        });
      },
      error: err => { this.guardando.set(false); this.error.set(apiMessage(err)); }
    });
  }

  eliminar(b: Borrador): void {
    if (!b.id || !confirm(`¿Eliminar la colección «${b.nombre}»? Los productos no se borran.`)) return;
    this.api.eliminarColeccion(b.id).subscribe({
      next: () => {
        this.colecciones.update(l => l.filter(k => k.id !== b.id));
        this.cerrar();
        this.avisar('Colección eliminada.');
      },
      error: err => this.error.set(apiMessage(err))
    });
  }

  soltar(e: CdkDragDrop<Coleccion[]>): void {
    if (e.previousIndex === e.currentIndex) return;
    const antes = this.colecciones(), lista = [...antes];
    moveItemInArray(lista, e.previousIndex, e.currentIndex);
    this.colecciones.set(lista);
    this.api.ordenarColecciones(lista.map(k => k.id)).subscribe({
      next: c => this.colecciones.set(c),
      error: err => { this.colecciones.set(antes); this.error.set(apiMessage(err)); }
    });
  }

  cerrar(): void {
    this.error.set('');
    this.borrador.set(null);
    this.previa.set('');
    this.foto = null;
  }

  private abrir(b: Borrador): void {
    this.error.set('');
    this.aviso.set('');
    this.buscar = '';
    this.mostrar = '';
    this.foto = null;
    this.previa.set('');
    this.borrador.set(b);
    window.scrollTo(0, 0);
  }

  private listo(k: Coleccion, nueva: boolean): void {
    this.guardando.set(false);
    this.colecciones.update(l => nueva ? [...l, k] : l.map(x => x.id === k.id ? k : x));
    this.cerrar();
    this.avisar(nueva ? `Colección «${k.nombre}» creada.` : 'Colección guardada.');
  }

  private avisar(m: string): void {
    this.error.set('');
    this.aviso.set(m);
  }
}
