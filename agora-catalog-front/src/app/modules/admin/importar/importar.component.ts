import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {HttpErrorResponse} from '@angular/common/http';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {MarcaAguaComponent} from '@app/shared/components/vitrina/marca-agua.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, AdminService, cop, Producto, ReporteImagenes, ReporteImportacion} from '../admin.service';

/**
 * Carga masiva: productos desde Excel (revisar y después guardar, todo o nada) y fotos en un ZIP
 * nombradas con el código del producto.
 */
@Component({
  selector: 'app-importar',
  imports: [MarcaAguaComponent, NgTemplateOutlet, PanelShellComponent],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      @if (escritorio()) {
        <div class="puesto">
          <aside class="mando" aria-label="Archivos">
            <h1 class="font-display text-[26px] font-semibold leading-tight text-white">Importar</h1>
            <p class="ayuda mt-1 text-sm text-night-muted">Carga o actualiza muchos productos de una vez.</p>
            <section class="cesta sola" aria-label="Descargas">
              <p class="border-b border-line pb-2 font-display text-xl font-semibold">Empieza con un Excel</p>
              <ng-container [ngTemplateOutlet]="descargas" />
              <app-marca-agua icono="etiqueta" texto="Llénalo, guárdalo como .xlsx y súbelo" />
            </section>
          </aside>
          <div class="mesa llena !py-6">
            <div class="crece grid grid-cols-2 gap-5"><ng-container [ngTemplateOutlet]="paneles" /></div>
          </div>
        </div>
      } @else {
        <h1 class="page-title text-white">Importar</h1>
        <p class="mt-1 text-night-muted">Descarga el Excel, llénalo, guárdalo como .xlsx y súbelo.</p>
        <div class="papel mt-4 !pt-2"><ng-container [ngTemplateOutlet]="descargas" /></div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2"><ng-container [ngTemplateOutlet]="paneles" /></div>
      }

      <ng-template #descargas>
        <div class="filas-altas !flex-none">
          <div><button type="button" class="fila-alta" (click)="descargar('plantilla')" [disabled]="ocupado()">
            <span class="min-w-0 flex-1"><span class="titulo-fila">Descargar plantilla</span><span class="block text-sm text-muted">Para productos nuevos</span></span>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>
          </button></div>
          <div><button type="button" class="fila-alta" (click)="descargar('exportar')" [disabled]="ocupado()">
            <span class="min-w-0 flex-1"><span class="titulo-fila">Exportar mis productos</span><span class="block text-sm text-muted">{{ total() ? total() + ' para editar en Excel' : 'Para editarlos en Excel' }}</span></span>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>
          </button></div>
        </div>
      </ng-template>

      <ng-template #paneles>
        <section class="panel-carga">
          <h2 class="font-display text-2xl font-semibold">Productos desde Excel</h2>
          @if (errorExcel()) { <p class="alert-error mt-3" role="alert">{{ errorExcel() }}</p> }
          @if (reporte(); as r) {
            @if (r.aplicado) {
              <div class="grid flex-1 content-center gap-4 py-6" role="status">
                <p class="font-display text-3xl font-semibold text-ok-ink">Listo</p>
                <ng-container [ngTemplateOutlet]="cifras" [ngTemplateOutletContext]="{$implicit: r}" />
              </div>
              <ng-container [ngTemplateOutlet]="subirExcel" [ngTemplateOutletContext]="{$implicit: 'Subir otro Excel'}" />
            } @else {
              <p class="mt-1 truncate text-muted">{{ archivoExcel()?.name }} · {{ r.filas }} {{ r.filas === 1 ? 'fila' : 'filas' }}</p>
              @if (r.errores.length) {
                <p class="mt-3 font-semibold" role="alert">{{ r.errores.length === 1 ? 'Corrige una fila' : 'Corrige ' + r.errores.length + ' filas' }} y vuelve a subirlo. Todavía no se guarda nada.</p>
                <ul class="my-3 max-h-96 min-h-40 flex-1 basis-0 divide-y divide-line overflow-y-auto rounded-xl bg-white px-4 lg:max-h-none">
                  @for (e of r.errores; track e.fila) { <li class="flex gap-4 py-2.5"><b class="w-16 shrink-0 tabular-nums">Fila {{ e.fila }}</b><span>{{ e.mensaje }}</span></li> }
                </ul>
                <ng-container [ngTemplateOutlet]="subirExcel" [ngTemplateOutletContext]="{$implicit: 'Subir el corregido'}" />
              } @else {
                <div class="grid flex-1 content-center py-6"><ng-container [ngTemplateOutlet]="cifras" [ngTemplateOutletContext]="{$implicit: r}" /></div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-dark min-h-14 flex-1 rounded-xl text-lg" (click)="confirmar()" [disabled]="ocupado()">
                    {{ ocupado() ? 'Guardando…' : 'Guardar ' + (r.nuevos + r.actualizados) + ' productos' }}
                  </button>
                  <button type="button" class="btn min-h-14 rounded-xl" (click)="limpiarExcel()" [disabled]="ocupado()">Cancelar</button>
                </div>
              }
            }
          } @else {
            <div class="planilla" aria-hidden="true">
              <b>Código</b><b>Producto</b><b>Precio</b>
              @for (p of muestra(); track p.id) { <span class="font-mono">{{ p.codigo }}</span><span>{{ p.nombre }}</span><span class="text-right tabular-nums">{{ cop(p.precio) }}</span> }
            </div>
            <p class="my-4 text-muted">Antes de guardar ves qué se crea y qué se actualiza.</p>
            <ng-container [ngTemplateOutlet]="subirExcel" [ngTemplateOutletContext]="{$implicit: ocupado() ? 'Revisando…' : 'Subir Excel'}" />
          }
        </section>

        <section class="panel-carga noche">
          <h2 class="font-display text-2xl font-semibold">Fotos en un ZIP</h2>
          @if (errorZip()) { <p class="alert-error mt-3" role="alert">{{ errorZip() }}</p> }
          @if (fotos(); as f) {
            <div class="grid min-h-40 flex-1 content-start gap-4 py-6 lg:basis-0 lg:overflow-y-auto">
              <p class="cifra" role="status"><b>{{ f.asignadas.length }}</b>{{ f.asignadas.length === 1 ? 'foto asignada' : 'fotos asignadas' }}</p>
              @if (f.sinProducto.length) {
                <div><p class="font-semibold">Sin producto con ese código ({{ f.sinProducto.length }})</p><p class="mt-1 text-night-muted [overflow-wrap:anywhere]">{{ f.sinProducto.join(', ') }}</p></div>
              }
              @if (f.conError.length) {
                <div><p class="font-semibold">No se pudieron usar ({{ f.conError.length }})</p>
                  <ul class="mt-1 grid gap-1 text-night-muted [overflow-wrap:anywhere]">@for (e of f.conError; track $index) { <li><b class="text-white">{{ e.archivo }}</b>: {{ e.mensaje }}</li> }</ul></div>
              }
            </div>
          } @else {
            <div class="fotos-zip" aria-hidden="true">
              @for (p of conFoto(); track p.id) {
                <span class="foto-zip">@if (p.imagenThumbUrl) { <img [src]="p.imagenThumbUrl" alt="" loading="lazy"> } @else { <i>{{ p.nombre.charAt(0) }}</i> }<span>{{ p.codigo }}.jpg</span></span>
              }
            </div>
            <p class="my-4 text-night-muted">Cada foto lleva el código de su producto. JPG, PNG o WebP de hasta 5 MB; el ZIP, hasta 50 MB. Si ya tenía foto, se reemplaza.</p>
          }
          <label class="btn relative min-h-14 cursor-pointer rounded-xl text-lg" [class.pointer-events-none]="subiendoZip()">
            {{ subiendoZip() ? 'Subiendo fotos…' : fotos() ? 'Subir otro ZIP' : 'Subir ZIP' }}
            <input type="file" class="soltar-archivo" accept=".zip,application/zip" [disabled]="subiendoZip()" (change)="elegirZip($event)">
          </label>
        </section>
      </ng-template>

      <ng-template #cifras let-r>
        <div>
          <div class="flex flex-wrap gap-x-10 gap-y-4">
            <p class="cifra"><b>{{ r.nuevos }}</b>{{ r.aplicado ? (r.nuevos === 1 ? 'producto creado' : 'productos creados') : (r.nuevos === 1 ? 'producto nuevo' : 'productos nuevos') }}</p>
            <p class="cifra"><b>{{ r.actualizados }}</b>{{ r.aplicado ? (r.actualizados === 1 ? 'actualizado' : 'actualizados') : (r.actualizados === 1 ? 'se actualiza' : 'se actualizan') }}</p>
          </div>
          @if (r.categoriasNuevas.length) { <p class="mt-4">Categorías nuevas: <b>{{ r.categoriasNuevas.join(', ') }}</b></p> }
        </div>
      </ng-template>

      <ng-template #subirExcel let-texto>
        <label class="btn btn-dark relative min-h-14 cursor-pointer rounded-xl text-lg" [class.pointer-events-none]="ocupado()">
          {{ texto }}
          <input type="file" class="soltar-archivo" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" [disabled]="ocupado()" (change)="elegirExcel($event)">
        </label>
      </ng-template>
    </app-panel-shell>
  `
})
export class ImportarComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  readonly links = ADMIN_LINKS;
  readonly escritorio = escritorio();
  readonly cop = cop;
  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');

  /** Productos del negocio para dibujar la hoja y las fotos como van a quedar. */
  private readonly propios = signal<Producto[]>([]);
  readonly total = computed(() => this.propios().length);
  /** Primero los de fotos distintas, para que no se repita la misma. */
  readonly conFoto = computed(() => {
    const porFoto = new Map(this.propios().filter(p => p.imagenThumbUrl).map(p => [p.imagenThumbUrl, p]));
    return [...new Set([...porFoto.values(), ...this.propios()])].slice(0, 9);
  });
  readonly muestra = computed(() => this.conFoto().slice(0, 8));

  readonly archivoExcel = signal<File | null>(null);
  readonly reporte = signal<ReporteImportacion | null>(null);
  readonly errorExcel = signal('');
  readonly ocupado = signal(false);

  readonly fotos = signal<ReporteImagenes | null>(null);
  readonly errorZip = signal('');
  readonly subiendoZip = signal(false);

  ngOnInit(): void {
    this.api.todosLosProductos().subscribe({next: p => this.propios.set(p), error: () => undefined});
  }

  descargar(cual: 'plantilla' | 'exportar'): void {
    this.errorExcel.set('');
    this.api.descargarExcel(cual).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = cual === 'plantilla' ? 'plantilla-productos.xlsx' : 'productos.xlsx';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => this.errorExcel.set('No pudimos descargar el archivo. Intenta de nuevo.')
    });
  }

  elegirExcel(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a subir el mismo archivo después de corregirlo
    if (!archivo) return;
    this.archivoExcel.set(archivo);
    this.enviar('previsualizar');
  }

  confirmar(): void {
    this.enviar('confirmar');
  }

  limpiarExcel(): void {
    this.archivoExcel.set(null);
    this.reporte.set(null);
  }

  private enviar(paso: 'previsualizar' | 'confirmar'): void {
    const archivo = this.archivoExcel();
    if (!archivo) return;
    this.ocupado.set(true);
    this.errorExcel.set('');
    this.api.importarExcel(paso, archivo).subscribe({
      next: r => { this.reporte.set(r); this.ocupado.set(false); },
      error: (err: unknown) => {
        this.ocupado.set(false);
        // 422: el archivo cambió entre revisar y guardar; llega el reporte con los errores.
        if (err instanceof HttpErrorResponse && err.status === 422 && err.error?.errores) this.reporte.set(err.error);
        else { this.reporte.set(null); this.errorExcel.set(apiMessage(err)); }
      }
    });
  }

  elegirZip(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    this.subiendoZip.set(true);
    this.errorZip.set('');
    this.fotos.set(null);
    this.api.fotosZip(archivo).subscribe({
      next: r => { this.fotos.set(r); this.subiendoZip.set(false); },
      error: err => { this.errorZip.set(apiMessage(err)); this.subiendoZip.set(false); }
    });
  }
}
