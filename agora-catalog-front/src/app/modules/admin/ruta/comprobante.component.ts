import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, DestroyRef, effect, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, RouterLink} from '@angular/router';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {NegocioService} from '@app/core/services/negocio.service';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {ADMIN_LINKS, cop} from '../admin.service';
import {
  abrevUnidad, cantidad, enlaceWhatsapp, fechaHora, ItemPedido, numeroPedido, Pedido, RutaService, telefonoValido, textoComprobante
} from './ruta.service';
import {voucher} from './voucher';

/**
 * El comprobante de un pedido a una tienda: para mostrarlo en el celular, mandarlo por WhatsApp o
 * imprimirlo. Es un comprobante de entrega, no una factura.
 */
@Component({
  selector: 'app-comprobante',
  imports: [NgTemplateOutlet, PanelShellComponent, RouterLink, FormsModule],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      @if (pedido(); as p) {
        <ng-template #papel>
        <div class="sombra-tiquete">
        <article class="tiquete sm:px-9 sm:pt-8 print:p-[14mm]" aria-label="Comprobante">
          <header class="grid justify-items-center gap-1 border-b-2 border-dashed border-line-strong pb-4 text-center">
            <p class="font-display text-3xl font-semibold">{{ negocio.negocio()?.nombre ?? empresa() }}</p>
            <p class="text-muted">Comprobante de entrega</p>
            <p class="text-lg"><b>{{ numero(p.numero) }}</b> · {{ fecha(p.createdAt) }}</p>
            @if (p.editadoAt) { <p class="text-sm text-muted">Editado el {{ fecha(p.editadoAt) }}</p> }
          </header>

          <section class="border-b-2 border-dashed border-line-strong py-4">
            <p class="font-display text-xl font-semibold">{{ p.tiendaNombre }}</p>
            <p class="text-muted">Entregado desde {{ p.carroNombre }}@if (p.usuarioNombre) { · {{ p.usuarioNombre }} }</p>
          </section>

          <table class="mt-2 w-full text-[15px]">
            <thead>
              <tr class="text-left text-sm text-muted">
                <th class="py-2 pr-3 font-semibold">Cant.</th>
                <th class="py-2 pr-2 font-semibold">Producto</th>
                <th class="hidden py-2 pr-2 text-right font-semibold sm:table-cell print:table-cell">V. unit.</th>
                <th class="py-2 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              @for (i of p.items; track $index) {
                <tr class="border-t border-line align-top">
                  <td class="whitespace-nowrap py-2 pr-3 tabular-nums">{{ cant(i.cantidad) }} {{ abrev(i) }}</td>
                  <td class="py-2 pr-2">
                    <span class="block font-semibold">{{ i.productoNombre }}</span>
                    @if (i.etiqueta ?? i.presentacion; as e) { <span class="block text-sm">{{ e }}</span> }
                    <span class="block text-sm text-muted sm:hidden print:hidden">{{ cop(i.precioUnitario) }} c/u</span>
                  </td>
                  <td class="hidden py-2 pr-2 text-right tabular-nums sm:table-cell print:table-cell">{{ cop(i.precioUnitario) }}</td>
                  <td class="py-2 text-right tabular-nums">{{ cop(i.subtotal) }}</td>
                </tr>
              }
            </tbody>
          </table>

          <div class="mt-2 flex items-baseline justify-between border-t-2 border-ink pt-3">
            <span class="text-lg font-semibold">Total</span>
            <span class="font-display text-4xl font-semibold">{{ cop(p.total) }}</span>
          </div>

          @if (p.notas) { <p class="mt-4 rounded-xl bg-wash p-3"><b>Notas:</b> {{ p.notas }}</p> }
          <p class="mt-6 text-center text-sm text-muted">Este comprobante no es una factura de venta.</p>
        </article>
        </div>
        </ng-template>
        <ng-template #botones>
          <button type="button" class="btn col-span-2 min-h-14 rounded-2xl border-whatsapp bg-whatsapp text-lg text-white hover:bg-whatsapp-press" (click)="whatsappAbierto.set(true)">Enviar por WhatsApp</button>
          <a class="btn btn-luz col-span-2 min-h-12 rounded-2xl lg:min-h-14 lg:text-lg" routerLink="/admin/pedidos/nuevo" [queryParams]="p.carroEliminado ? {} : {carro: p.carroId}">Nuevo pedido</a>
          <button type="button" class="btn btn-noche" [class.col-span-2]="p.carroEliminado || p.estado !== 'CONFIRMADO'" (click)="imprimir()">Imprimir</button>
          @if (!p.carroEliminado && p.estado === 'CONFIRMADO') {
            <a class="btn btn-noche" [routerLink]="['/admin/pedidos', p.id, 'editar']">Editar pedido</a>
          }
        </ng-template>
        <ng-template #resto>
          @if (!p.carroEliminado) {
            <a class="link-noche inline-flex min-h-11 items-center print:hidden" [routerLink]="['/admin/carros', p.carroId]">Ver lo que queda en {{ p.carroNombre }}</a>
          }
        </ng-template>
        @if (escritorio()) {
          <div class="puesto">
            <aside class="mando gap-3 print:hidden" aria-label="Pedido">
              <a class="link-noche -mt-2 inline-flex min-h-11 items-center self-start text-sm" routerLink="/admin/rutas">← Rutas</a>
              <h1 class="font-display text-[34px] font-semibold leading-tight text-white [overflow-wrap:anywhere]">{{ p.tiendaNombre }}</h1>
              <p class="-mt-2 text-night-muted">Pedido {{ numero(p.numero) }} · {{ p.items.length === 1 ? '1 producto' : p.items.length + ' productos' }}</p>
              <p class="mb-2 font-display text-5xl font-semibold text-white">{{ cop(p.total) }}</p>
            @if (nuevo()) {
              <p class="alert-ok print:hidden" role="status">Pedido {{ numero(p.numero) }} guardado. Se descontó de {{ p.carroNombre }}.</p>
            } @else if (editado()) {
              <p class="alert-ok print:hidden" role="status">Cambios guardados. {{ p.carroNombre }} quedó al día. Si ya habías mandado el comprobante, envíalo de nuevo.</p>
            }
              <div class="grid grid-cols-2 gap-2"><ng-container [ngTemplateOutlet]="botones" /></div>
              <ng-container [ngTemplateOutlet]="resto" />
            </aside>
            <div class="mesa mantel"><ng-container [ngTemplateOutlet]="papel" /></div>
          </div>
        } @else {
          <div class="mx-auto grid max-w-2xl gap-4">
            @if (nuevo()) {
              <p class="alert-ok print:hidden" role="status">Pedido {{ numero(p.numero) }} guardado. Se descontó de {{ p.carroNombre }}.</p>
            } @else if (editado()) {
              <p class="alert-ok print:hidden" role="status">Cambios guardados. {{ p.carroNombre }} quedó al día. Si ya habías mandado el comprobante, envíalo de nuevo.</p>
            }
            <div class="grid grid-cols-2 gap-2 print:hidden"><ng-container [ngTemplateOutlet]="botones" /></div>
            <ng-container [ngTemplateOutlet]="papel" />
            <p class="text-center print:hidden"><ng-container [ngTemplateOutlet]="resto" /></p>
          </div>
        }
      } @else {
        @if (error()) { <p class="alert-error" role="alert">{{ error() }}</p> }
        @else { <p class="text-night-muted">Cargando…</p> }
      }

      @if (whatsappAbierto() && pedido()) {
        <div class="sombra-tiquete fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-2 pb-2 pt-6 sm:items-center print:hidden" (click)="$event.target === $event.currentTarget ? whatsappAbierto.set(false) : null">
          <div class="tiquete grid max-h-full w-full max-w-md gap-4 overflow-y-auto sm:px-7" role="dialog" aria-modal="true" aria-label="Enviar por WhatsApp">
            <h2 class="border-b-2 border-dashed border-line-strong pb-3 text-center font-display text-2xl font-semibold">Enviar por WhatsApp</h2>
            <div class="field">
              <label for="w-tel">Número (opcional)</label>
              <input class="input" id="w-tel" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="300 123 4567"
                     [ngModel]="telefono()" (ngModelChange)="telefono.set($event)" [class.border-danger]="!telefonoOk()">
              @if (ayuda(); as a) { <p class="hint">{{ a }}</p> }
            </div>
            @if (comoTexto()) {
              <p class="burbuja" tabindex="0" role="group" aria-label="Así llega el mensaje">@for (t of mensaje().split('*'); track $index) {@if ($index % 2) {<b>{{ t }}</b>} @else {<span>{{ t }}</span>}}</p>
            } @else {
              <div class="voucher" tabindex="0" role="group" aria-label="Así llega el voucher">
                @for (u of imagenes(); track u) { <img [src]="u" alt="Voucher del pedido {{ numero(pedido()!.numero) }}"> }
                @empty { <p class="py-16 text-center text-muted">Preparando el voucher…</p> }
              </div>
            }
            <div class="grid gap-2">
              @if (comoTexto()) {
                @if (telefonoOk()) {
                  <a class="btn min-h-14 rounded-2xl border-whatsapp bg-whatsapp text-lg text-white hover:bg-whatsapp-press" [href]="whatsapp()" [attr.target]="tactil ? null : '_blank'" rel="noopener" (click)="whatsappAbierto.set(false)">
                    {{ telefono().trim() ? 'Abrir WhatsApp' : 'Escoger contacto en WhatsApp' }}
                  </a>
                } @else {
                  <button type="button" class="btn btn-dark min-h-14" disabled>Abrir WhatsApp</button>
                }
                @if (!sinVoucher()) { <button type="button" class="btn min-h-12 rounded-2xl" (click)="comoTexto.set(false)">Enviar el voucher</button> }
              } @else {
                @if (pega() && copiado()) {
                  <a class="btn min-h-14 rounded-2xl border-whatsapp bg-whatsapp text-lg text-white hover:bg-whatsapp-press" id="w-chat" [href]="chat()" [attr.target]="tactil ? null : '_blank'" rel="noopener" (click)="whatsappAbierto.set(false)">Abrir el chat</a>
                } @else if (comparte() && !pega()) {
                  <button type="button" class="btn min-h-14 rounded-2xl border-whatsapp bg-whatsapp text-lg text-white hover:bg-whatsapp-press" [disabled]="!archivos().length" (click)="compartir()">Enviar voucher</button>
                } @else if (copia()) {
                  <button type="button" class="btn min-h-14 rounded-2xl border-whatsapp bg-whatsapp text-lg text-white hover:bg-whatsapp-press" [disabled]="!archivos().length" (click)="copiar()">Copiar voucher</button>
                }
                @if (avisoVoucher()) { <p class="text-center text-[15px]" role="status">{{ avisoVoucher() }}</p> }
                <div class="grid grid-cols-2 gap-2">
                  @if (pega() && comparte()) {
                    <button type="button" class="btn min-h-12 rounded-2xl" [disabled]="!archivos().length" (click)="compartir()">Escoger contacto</button>
                  } @else {
                    <button type="button" class="btn min-h-12 rounded-2xl" [disabled]="!archivos().length" (click)="descargar()">Descargar</button>
                  }
                  <button type="button" class="btn min-h-12 rounded-2xl" (click)="comoTexto.set(true)">Enviar texto</button>
                </div>
              }
              <button type="button" class="btn-link min-h-11" (click)="whatsappAbierto.set(false)">Cancelar</button>
            </div>
          </div>
        </div>
      }
    </app-panel-shell>
  `
})
export class ComprobanteComponent implements OnInit {

  private readonly api = inject(RutaService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly negocio = inject(NegocioService);
  readonly links = ADMIN_LINKS;
  readonly escritorio = escritorio();
  readonly cop = cop;
  readonly cant = cantidad;
  readonly fecha = fechaHora;
  readonly numero = numeroPedido;

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  readonly pedido = signal<Pedido | null>(null);
  readonly error = signal('');
  readonly nuevo = signal(false);
  readonly editado = signal(false);

  /** La ventana para escoger a qué número se manda el comprobante (no se guarda en ningún lado). */
  readonly whatsappAbierto = signal(false);
  readonly telefono = signal('');
  readonly telefonoOk = computed(() => telefonoValido(this.telefono()));

  /** El comprobante en texto, con las negrillas de WhatsApp entre asteriscos. */
  readonly mensaje = computed(() => {
    const p = this.pedido();
    return p ? textoComprobante(p, this.negocio.negocio()?.nombre ?? this.empresa(), cop) : '';
  });

  /** Al número escrito o, sin número, al contacto que se escoja en WhatsApp. */
  readonly whatsapp = computed(() => enlaceWhatsapp(this.mensaje(), this.telefono()));

  /** El voucher en imagen; `imagenes` son sus direcciones para la vista previa. */
  readonly archivos = signal<File[]>([]);
  readonly imagenes = signal<string[]>([]);
  readonly comoTexto = signal(false);
  /** El navegador no pudo crear la imagen: queda el texto. */
  readonly sinVoucher = signal(false);
  readonly avisoVoucher = signal('');
  /** En el celular WhatsApp se abre desde la misma ventana: otra quedaría en blanco al volver. */
  readonly tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  /** En el celular la imagen se comparte; en computador se copia y se pega en el chat. */
  readonly comparte = computed(() => this.tactil && (!this.archivos().length || !!navigator.canShare?.({files: this.archivos()})));
  readonly copia = computed(() => this.archivos().length < 2 && typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write);
  /** Con número la imagen se copia y se pega en ese chat, porque ningún enlace de WhatsApp lleva una imagen. */
  readonly pega = computed(() => !!this.telefono().trim() && this.telefonoOk() && this.copia());
  readonly chat = computed(() => enlaceWhatsapp('', this.telefono()));
  /** El chat se ofrece con la imagen ya copiada: salir en el mismo toque corta la copia a medias. */
  readonly copiado = signal(false);

  readonly ayuda = computed(() => {
    if (!this.telefonoOk()) return 'Revisa el número: deben ser 10 dígitos.';
    if (this.comoTexto() || !this.telefono().trim()) return 'Si lo dejas vacío, escoges en WhatsApp a quién mandarlo.';
    if (this.pega()) return this.copiado() ? '' : 'Copia el voucher, abre este chat y pégalo.';
    const n = this.archivos().length;
    return (n > 1 ? `Son ${n} imágenes y en el chat se pega solo una: ` : 'Este navegador no deja copiar la imagen: ')
      + (this.comparte() ? 'envía el voucher y escoge el contacto.' : 'descarga el voucher y adjúntalo en el chat.');
  });

  constructor() {
    // Se crea al abrir la ventana: compartir y copiar solo se permiten dentro del toque, sin esperas.
    effect(alLimpiar => {
      const p = this.pedido(), negocio = this.negocio.negocio();
      if (!p || !this.whatsappAbierto()) return;
      let vigente = true;
      alLimpiar(() => vigente = false);
      this.avisoVoucher.set('');
      this.copiado.set(false);
      voucher(p, {nombre: negocio?.nombre ?? this.empresa(), logoUrl: negocio?.logoUrl ?? null}).then(a => {
        if (!vigente) return;
        this.soltarImagenes();
        this.archivos.set(a);
        this.imagenes.set(a.map(f => URL.createObjectURL(f)));
      }, () => {
        if (!vigente) return;
        this.sinVoucher.set(true);
        this.comoTexto.set(true);
      });
    });
    inject(DestroyRef).onDestroy(() => this.soltarImagenes());
  }

  private soltarImagenes(): void {
    this.imagenes().forEach(u => URL.revokeObjectURL(u));
  }

  async compartir(): Promise<void> {
    try {
      await navigator.share({files: this.archivos()});
      this.whatsappAbierto.set(false);
    } catch (e) {
      // Cerrar el menú de compartir no es un error.
      if ((e as Error).name !== 'AbortError') this.avisoVoucher.set('El celular no dejó compartirlo. Descárgalo y adjúntalo en el chat.');
    }
  }

  async copiar(): Promise<void> {
    try {
      await navigator.clipboard.write([new ClipboardItem({'image/png': this.archivos()[0]})]);
      this.copiado.set(true);
      setTimeout(() => document.getElementById('w-chat')?.focus());
      this.avisoVoucher.set('Voucher copiado. ' + (this.tactil ? 'En el chat mantén presionado el cuadro de mensaje, toca Pegar y envía.'
        : 'Abre el chat en WhatsApp y pégalo con Ctrl + V.'));
    } catch {
      this.avisoVoucher.set(this.comparte() ? 'No se pudo copiar. Mándalo con «Escoger contacto».'
        : 'El navegador no dejó copiarlo. Descárgalo y adjúntalo en el chat.');
    }
  }

  descargar(): void {
    this.archivos().forEach((f, i) => {
      const a = document.createElement('a');
      a.href = this.imagenes()[i];
      a.download = f.name;
      a.click();
    });
    this.avisoVoucher.set(this.archivos().length > 1 ? 'Se descargaron ' + this.archivos().length + ' imágenes.' : 'Voucher descargado.');
  }

  ngOnInit(): void {
    this.nuevo.set(!!this.route.snapshot.queryParamMap.get('nuevo'));
    this.editado.set(!!this.route.snapshot.queryParamMap.get('editado'));
    // Desde «Nuevo pedido» con WhatsApp marcado.
    if (this.route.snapshot.queryParamMap.get('whatsapp')) {
      this.telefono.set(history.state?.tel ?? '');
      this.whatsappAbierto.set(true);
    }
    this.api.pedido(Number(this.route.snapshot.paramMap.get('id'))).subscribe({
      next: p => this.pedido.set(p),
      error: err => this.error.set(apiMessage(err, 'No encontramos este pedido.'))
    });
  }

  abrev(i: ItemPedido): string {
    return abrevUnidad(i.unidadVenta, i.presentacion);
  }

  imprimir(): void {
    window.print();
  }
}
