import {Component, computed, ElementRef, inject, OnInit, signal, viewChild} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {DomSanitizer} from '@angular/platform-browser';
import {ActivatedRoute, Router} from '@angular/router';

import {apiMessage, AuthService} from '@app/core/services/auth.service';
import {NegocioService} from '@app/core/services/negocio.service';
import {fachadaSvg} from '@app/modules/catalogo/fachadas';
import {ICONO_SELLO, IconoComponent, NombreIcono} from '@app/modules/catalogo/icono.component';
import {ArcoComponent} from '@app/shared/components/vitrina/arco.component';
import {PanelShellComponent} from '@app/shared/layouts/panel-shell/panel-shell.component';
import {escritorio} from '@app/shared/utils/escritorio';
import {prepararFoto, tamanos, version} from '@app/shared/utils/foto';
import {ADMIN_LINKS, AdminService, Configuracion, contraste, cop, Producto, Fachada, IconoSello, Recorte} from '../admin.service';
import {RecorteComponent} from './recorte.component';

const NOCHE = '#15120D';

const FACHADAS: {valor: Fachada; texto: string}[] = [
  {valor: 'SALSAMENTARIA', texto: 'Salsamentaria'}, {valor: 'PANADERIA', texto: 'Panadería'}, {valor: 'FRUTERIA', texto: 'Frutería'},
  {valor: 'CAFETERIA', texto: 'Cafetería'}, {valor: 'MINIMERCADO', texto: 'Minimercado'}, {valor: 'FERRETERIA', texto: 'Ferretería'},
];
const ICONOS: {valor: IconoSello; texto: string}[] = [
  {valor: 'CALIDAD', texto: 'Calidad'}, {valor: 'DOMICILIO', texto: 'Domicilio'}, {valor: 'WHATSAPP', texto: 'WhatsApp'},
  {valor: 'PRECIO', texto: 'Precio'}, {valor: 'TRADICION', texto: 'Tradición'}, {valor: 'HORARIO', texto: 'Horario'},
];

/** Un ajuste a la vez: el nombre corto va en la rueda. */
const SECCIONES: {id: string; nombre: string; titulo: string; ayuda: string; icono: NombreIcono}[] = [
  {id: 'portada', nombre: 'Portada', titulo: 'Portada y logo', ayuda: 'Toca la foto o el logo para cambiarlos.', icono: 'photo'},
  {id: 'negocio', nombre: 'Negocio', titulo: 'Tu negocio', ayuda: 'Cómo te llamas y dónde estás.', icono: 'store'},
  {id: 'horario', nombre: 'Horario', titulo: 'Horario de atención', ayuda: 'Tu catálogo dice si estás abierto.', icono: 'clock'},
  {id: 'domicilios', nombre: 'Domicilios', titulo: 'Domicilios', ayuda: 'Lo que el cliente ve en su pedido.', icono: 'pin'},
  {id: 'whatsapp', nombre: 'WhatsApp', titulo: 'Números de WhatsApp', ayuda: 'El primero recibe los pedidos. Hasta 3.', icono: 'wa'},
  {id: 'catalogo', nombre: 'Catálogo', titulo: 'Página de catálogo', ayuda: 'Los textos que van arriba de tus productos.', icono: 'grid'},
  {id: 'sellos', nombre: 'Sellos', titulo: 'Sellos', ayuda: 'Frases cortas debajo de la portada. Hasta 4.', icono: 'award'},
  {id: 'visita', nombre: 'Tu local', titulo: 'Nos vemos en tu local', ayuda: 'El dibujo que acompaña tu dirección.', icono: 'heart'},
  {id: 'muestra', nombre: 'Qué muestra', titulo: 'Qué muestra el catálogo', ayuda: 'Enciende lo que quieres que se vea.', icono: 'list'},
  {id: 'colores', nombre: 'Colores', titulo: 'Colores', ayuda: 'Los de tu marca, siempre legibles.', icono: 'tag'},
];

/** Dónde cae una hora «HH:mm» en el día, de 0 a 100. */
export const minuto = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number);
  return ((h || 0) * 60 + (m || 0)) / 14.4;
};

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

interface Edicion {
  tipo: 'logo' | 'portada';
  src: string;
  archivo: File | null;
  inicial: Recorte | null;
}

/** Configuración del catálogo: datos, WhatsApp, portada, logo, textos, sellos, dibujo del local, interruptores y colores. */
@Component({
  selector: 'app-configuracion',
  imports: [ArcoComponent, IconoComponent, NgTemplateOutlet, PanelShellComponent, FormsModule, RecorteComponent],
  template: `
    <app-panel-shell vitrina [ancho]="escritorio()" [subtitle]="empresa()" [links]="links">
      @if (cfg; as c) {
        <form [class.puesto]="escritorio()" (ngSubmit)="guardar()" novalidate>
          @if (escritorio()) {
            <div class="mando" role="group" aria-label="Ajustes">
              <h1 class="font-display text-[26px] font-semibold leading-tight text-white">Configuración</h1>
              <p class="ayuda mb-2 mt-1 text-sm text-night-muted">Cómo se ve tu catálogo y qué muestra.</p>
              <app-arco etiqueta="Ajustes" [opciones]="opciones" [elegida]="indice()" (elegir)="abrir($event)" />
              <section class="cesta" aria-label="Tu catálogo">
                <ng-container [ngTemplateOutlet]="catalogo" />
                <button class="btn btn-dark mt-3 min-h-14 w-full shrink-0 rounded-xl text-lg" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar cambios' }}</button>
              </section>
            </div>
            <div class="mesa llena">
              <div class="sticky top-0 z-10 -mx-6 bg-white px-6 py-5">
                <div class="flex min-h-12 items-center justify-between gap-4">
                  <div class="min-w-0"><h2 class="font-display text-3xl font-semibold">{{ actual().titulo }}</h2><p class="text-muted">{{ actual().ayuda }}</p></div>
                  <button type="button" class="btn min-h-12 rounded-full px-5" (click)="abrir(indice() % secciones.length + 1)">Seguir con {{ secciones[indice() % secciones.length].nombre }}</button>
                </div>
                <ng-container [ngTemplateOutlet]="avisos" />
              </div>
              <div class="crece ajuste"><ng-container [ngTemplateOutlet]="seccion" /></div>
            </div>
          } @else if (indice()) {
            <button type="button" class="link-noche inline-flex min-h-11 items-center gap-1" (click)="abrir(0)">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>Configuración</button>
            <h1 class="page-title text-white">{{ actual().titulo }}</h1>
            <p class="mt-1 text-night-muted">{{ actual().ayuda }}</p>
            <ng-container [ngTemplateOutlet]="avisos" />
            <div class="papel ajuste mt-4"><ng-container [ngTemplateOutlet]="seccion" /></div>
            <div class="pie-guardar"><button class="btn min-h-12 flex-1" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar cambios' }}</button></div>
          } @else {
            <h1 class="page-title text-white">Configuración</h1>
            <ng-container [ngTemplateOutlet]="avisos" />
            <div class="mt-4"><ng-container [ngTemplateOutlet]="portada" /></div>
            <ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              @for (s of secciones; track s.id; let i = $index) {
                <li class="grid">
                  <button type="button" class="tecla-ajuste" (click)="abrir(i + 1)">
                    <svg [catIcono]="s.icono" width="28" height="28"></svg>
                    <span class="font-display text-lg font-semibold leading-tight text-white">{{ s.nombre }}</span>
                    <span class="text-sm leading-snug text-night-muted">{{ resumen(s.id) }}</span>
                  </button>
                </li>
              }
            </ul>
          }
          <input #archivo type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" aria-label="Elegir foto" (change)="elegida($event)">

          <ng-template #avisos>
            @if (error()) { <p class="alert-error mt-3" role="alert">{{ error() }}</p> }
            @if (aviso()) { <p class="alert-ok mt-3" role="status">{{ aviso() }}</p> }
          </ng-template>

          <!-- La portada como sale en el catálogo: tocar la foto o el logo los cambia. -->
          <ng-template #portada>
            <div class="portada-viva">
              <button type="button" class="tocar" (click)="editar('portada')" aria-label="Cambiar la foto de portada"></button>
              @if (c.portadaUrl) { <img [srcset]="tamanos(c.portadaUrl)" sizes="(min-width: 1024px) 80vw, 100vw" [src]="version(c.portadaUrl, 1200)" alt=""> }
              <div class="texto-portada">
                @if (c.portadaAntetitulo) { <p class="text-sm" [style.color]="c.colorSecundario">{{ c.portadaAntetitulo }}</p> }
                <p class="whitespace-pre-line font-display font-semibold leading-[1.05] text-white titular-portada">{{ c.portadaTitulo || c.nombre }}
                  @if (c.portadaTituloAcento) { <em class="block" [style.color]="c.colorSecundario">{{ c.portadaTituloAcento }}</em> }
                </p>
                @if (c.portadaSubtitulo) { <p class="max-w-[42ch] text-sm text-[#E5DBCB] max-sm:hidden">{{ c.portadaSubtitulo }}</p> }
                <span class="mt-1 w-fit rounded-md px-3 py-1.5 text-xs font-bold text-[#231A0E] sm:text-sm" [style.background]="c.colorSecundario">Explorar el catálogo</span>
              </div>
              @if (c.portadaNota) { <p class="nota-portada whitespace-pre-line font-hand">{{ c.portadaNota }}</p> }
              <span class="chapa absolute right-3 top-3">{{ c.portadaUrl ? 'Cambiar portada' : 'Elegir portada' }}</span>
              <button type="button" class="logo-portada" (click)="editar('logo')" aria-label="Cambiar el logo">
                @if (c.logoUrl) { <img [src]="version(c.logoUrl, 200)" alt=""> } @else { <span [style.background]="c.colorPrimario">Logo</span> }
              </button>
            </div>
          </ng-template>

          <!-- El catálogo en chico, con lo que se va escribiendo. -->
          <ng-template #catalogo>
            <div class="mini" aria-hidden="true">
              <div class="flex items-center gap-2.5 px-4 pt-3.5">
                @if (c.logoUrl) { <img [src]="version(c.logoUrl, 200)" alt="" class="size-9 rounded-full object-cover"> } @else { <span class="grid size-9 shrink-0 place-items-center rounded-full font-display font-semibold text-white" [style.background]="c.colorPrimario">{{ (c.nombreCorto || c.nombre).charAt(0) }}</span> }
                <span class="min-w-0 leading-tight"><span class="block truncate font-display font-semibold text-white">{{ c.nombreCorto || c.nombre }}</span><span class="block truncate text-[13px] text-night-muted">{{ c.lema }}</span></span>
              </div>
              @if (c.portadaUrl) { <img class="fondo" [src]="version(c.portadaUrl, 1200)" alt=""> }
              <div class="grid gap-2 px-4 pb-4" [class.mt-auto]="c.portadaUrl" [class.pt-5]="!c.portadaUrl">
                <p class="whitespace-pre-line font-display text-2xl font-semibold leading-[1.08] text-white">{{ c.portadaTitulo || c.nombre }}@if (c.portadaTituloAcento) { <em class="block" [style.color]="c.colorSecundario">{{ c.portadaTituloAcento }}</em> }</p>
                <span class="w-fit rounded-md px-3 py-1.5 text-sm font-bold text-[#231A0E]" [style.background]="c.colorSecundario">Explorar el catálogo</span>
              </div>
              @if (!c.portadaUrl && fotos().length) { <span class="collage vitrina-mini">@for (f of fotos().slice(0, 4); track f) { <img [src]="f" alt=""> }</span> }
            </div>
            <a class="btn-link mt-2 inline-flex !min-h-9 items-center justify-center" [href]="c.linkPublico" target="_blank" rel="noopener">Ver mi catálogo</a>
          </ng-template>

          <ng-template #seccion>
            @switch (actual().id) {
              @case ('portada') {
                <div class="flex flex-col gap-5 lg:h-full">
                  <div class="flex flex-1 flex-col"><ng-container [ngTemplateOutlet]="portada" /></div>
                  <div class="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                    <div class="field"><label for="c-ante">Antetítulo</label><input class="input" id="c-ante" name="portadaAntetitulo" [(ngModel)]="c.portadaAntetitulo" maxlength="40" placeholder="El sabor de reunirnos"></div>
                    <div class="field"><label for="c-tit">Titular</label><input class="input" id="c-tit" name="portadaTitulo" [(ngModel)]="c.portadaTitulo" maxlength="40" [placeholder]="c.nombre"></div>
                    <div class="field"><label for="c-sello">Texto del sello redondo</label><input class="input" id="c-sello" name="portadaSelloTexto" [(ngModel)]="c.portadaSelloTexto" maxlength="30" placeholder="Tradición · desde siempre"></div>
                    <div class="field"><label for="c-acento">Línea en cursiva</label><textarea class="input py-2" id="c-acento" name="portadaTituloAcento" rows="3" [(ngModel)]="c.portadaTituloAcento" maxlength="40" placeholder="Enter para partir la línea"></textarea></div>
                    <div class="field"><label for="c-sub">Texto</label><textarea class="input py-2" id="c-sub" name="portadaSubtitulo" rows="3" [(ngModel)]="c.portadaSubtitulo" maxlength="140"></textarea></div>
                    <div class="field"><label for="c-nota">Nota escrita a mano (en computador)</label><textarea class="input py-2" id="c-nota" name="portadaNota" rows="3" [(ngModel)]="c.portadaNota" maxlength="48"></textarea></div>
                  </div>
                </div>
              }
              @case ('negocio') {
                <div class="dos-lados">
                  <div class="lado separa">
                    <div class="field"><label for="c-nombre">Nombre</label><input class="input" id="c-nombre" name="nombre" [(ngModel)]="c.nombre" maxlength="120" required></div>
                    <div class="field"><label for="c-corto">Nombre corto</label><input class="input" id="c-corto" name="nombreCorto" [(ngModel)]="c.nombreCorto" maxlength="24" placeholder="Javier">
                      <p class="hint">Va grande en el encabezado y en «Nos vemos en…».</p></div>
                    <div class="field"><label for="c-lema">Lema</label><input class="input" id="c-lema" name="lema" [(ngModel)]="c.lema" maxlength="32"></div>
                    <div class="field"><label for="c-dir">Dirección</label><input class="input" id="c-dir" name="direccion" [(ngModel)]="c.direccion" maxlength="200"></div>
                    <div class="field"><label for="c-slug">Link</label><input class="input" id="c-slug" name="slug" [(ngModel)]="c.slug" maxlength="80">
                      <p class="hint [overflow-wrap:anywhere]">/c/{{ c.slug }}-{{ c.publicHash }}. Si lo cambias, el link viejo sigue funcionando.</p></div>
                  </div>
                  <div class="muestra noche justify-center text-center" aria-hidden="true">
                    @if (c.logoUrl) { <img [src]="version(c.logoUrl, 200)" alt="" class="mx-auto size-28 rounded-full object-cover"> } @else { <span class="mx-auto grid size-28 place-items-center rounded-full bg-paper font-display text-5xl font-semibold text-ink">{{ (c.nombreCorto || c.nombre).charAt(0) }}</span> }
                    <p class="mt-6 font-display text-4xl font-semibold leading-tight text-white [overflow-wrap:anywhere]">{{ c.nombreCorto || c.nombre }}</p>
                    @if (c.lema) { <p class="mt-1 text-lg" [style.color]="c.colorSecundario">{{ c.lema }}</p> }
                    @if (c.direccion) { <p class="mt-6 text-night-muted">{{ c.direccion }}</p> }
                  </div>
                </div>
              }
              @case ('horario') {
                <div class="flex flex-col gap-4 lg:h-full">
                  <div class="semana">
                    @for (d of semana; track $index; let i = $index) {
                      <div class="dia" [class.cerrado]="!d.abre">
                        <label class="inline-flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" class="switch" role="switch" [name]="'h-abre-' + i" [(ngModel)]="d.abre"> {{ dias[i] }}</label>
                        @if (d.abre) {
                          <div class="flex items-center gap-2">
                            <input class="input min-w-0 flex-1" type="time" [name]="'h-desde-' + i" [(ngModel)]="d.desde" required [attr.aria-label]="dias[i] + ': abre a las'">
                            <span class="text-muted">a</span>
                            <input class="input min-w-0 flex-1" type="time" [name]="'h-hasta-' + i" [(ngModel)]="d.hasta" required [attr.aria-label]="dias[i] + ': cierra a las'">
                          </div>
                        } @else { <span class="text-muted">Cerrado</span> }
                        <span class="jornada" aria-hidden="true">@if (d.abre) { <span [style.left.%]="minuto(d.desde)" [style.right.%]="100 - minuto(d.hasta)"></span> }</span>
                      </div>
                    }
                  </div>
                  <div class="field"><label for="c-hor">Aclaraciones (opcional)</label><textarea class="input py-2" id="c-hor" name="horario" rows="2" [(ngModel)]="c.horario" maxlength="300" placeholder="Festivos de 8:00 a. m. a 1:00 p. m."></textarea></div>
                </div>
              }
              @case ('domicilios') {
                <div class="dos-lados">
                  <div class="lado">
                    <label class="interruptor"><span>Hago domicilios<small>El cliente elige domicilio o recoger en la tienda</small></span><input type="checkbox" class="switch" role="switch" name="domicilioActivo" [(ngModel)]="c.domicilioActivo"></label>
                    @if (c.domicilioActivo) {
                      <div class="field"><label for="c-dcosto">Costo del domicilio</label>
                        <input class="input" id="c-dcosto" name="domicilioCosto" type="number" inputmode="numeric" min="0" step="50" [(ngModel)]="c.domicilioCosto">
                        <p class="hint">Vacío: lo confirmas por WhatsApp. 0: gratis.</p></div>
                      <div class="grid gap-4 sm:grid-cols-2">
                        <div class="field"><label for="c-dmin">Pedido mínimo (opcional)</label>
                          <input class="input" id="c-dmin" name="domicilioMinimo" type="number" inputmode="numeric" min="0" step="500" [(ngModel)]="c.domicilioMinimo"></div>
                        <div class="field"><label for="c-dgratis">Gratis desde (opcional)</label>
                          <input class="input" id="c-dgratis" name="domicilioGratisDesde" type="number" inputmode="numeric" min="0" step="500" [(ngModel)]="c.domicilioGratisDesde"></div>
                      </div>
                    }
                    <div class="field estira"><label for="c-dom">Zonas y aclaraciones (opcional)</label><textarea class="input py-2" id="c-dom" name="infoDomicilios" rows="3" [(ngModel)]="c.infoDomicilios" maxlength="300" placeholder="Domicilios en el barrio y alrededores."></textarea></div>
                  </div>
                  <div class="muestra justify-center" aria-hidden="true">
                    <div class="tirilla">
                      <p class="font-display text-2xl font-semibold">Mi pedido</p>
                      <p class="renglon"><span>Productos</span><b>{{ cop(40000) }}</b></p>
                      @if (c.domicilioActivo) {
                        <p class="renglon"><span>Domicilio</span><b>{{ c.domicilioCosto === null || $any(c.domicilioCosto) === '' ? 'Por confirmar' : c.domicilioCosto ? cop(c.domicilioCosto) : 'Gratis' }}</b></p>
                        <p class="renglon !border-ink text-lg"><span class="font-semibold">Total</span><b>{{ cop(40000 + (c.domicilioCosto || 0)) }}</b></p>
                        @if (c.domicilioGratisDesde) { <p class="pt-3 text-sm text-muted">Gratis desde {{ cop(c.domicilioGratisDesde) }}</p> }
                        @if (c.domicilioMinimo) { <p class="pt-1 text-sm text-muted">Pedido mínimo {{ cop(c.domicilioMinimo) }}</p> }
                      } @else { <p class="renglon !border-ink text-lg"><span class="font-semibold">Recoge en la tienda</span><b>{{ cop(40000) }}</b></p> }
                    </div>
                  </div>
                </div>
              }
              @case ('whatsapp') {
                <div class="dos-lados">
                  <div class="lado reparte">
                    @for (w of c.whatsapps; track $index; let i = $index) {
                      <div class="grid gap-2 rounded-2xl bg-[#F8F5EF] p-4">
                        <input class="input font-semibold tabular-nums" [name]="'wa-num-' + i" [(ngModel)]="w.numero" inputmode="numeric" maxlength="15" placeholder="573001234567" [attr.aria-label]="'Número ' + (i + 1)">
                        <div class="flex gap-2">
                          <input class="input min-w-0 flex-1" [name]="'wa-nom-' + i" [(ngModel)]="w.nombre" maxlength="40" placeholder="Nombre, ej. Pedidos" [attr.aria-label]="'Nombre del número ' + (i + 1)">
                          <button type="button" class="btn" (click)="quitar(c.whatsapps, i)" [attr.aria-label]="'Quitar el número ' + (i + 1)">Quitar</button>
                        </div>
                      </div>
                    }
                    @if (c.whatsapps.length < 3) {
                      <button type="button" class="btn min-h-12" (click)="agregarNumero(c)">+ Agregar número</button>
                    }
                    <p class="hint">Con indicativo y solo números, ej. 573163218276.</p>
                  </div>
                  <div class="muestra chat" aria-hidden="true">
                    <div class="flex items-center gap-3 border-b border-line pb-3">
                      <span class="grid size-11 place-items-center rounded-full bg-ok text-white"><svg catIcono="wa" width="24" height="24"></svg></span>
                      <span class="min-w-0"><b class="block truncate">{{ c.whatsapps[0]?.nombre || c.nombre }}</b><span class="block text-sm text-muted">{{ c.whatsapps[0]?.numero ? '+' + c.whatsapps[0].numero : 'Tu número' }}</span></span>
                    </div>
                    <p class="globo lg:mt-auto">Hola, quiero hacer este pedido en {{ c.nombre }}:<br><br>2 × Queso doble crema<br>1 × Jamón de pierna</p>
                    <p class="globo mio">Claro que sí, ya lo alistamos.</p>
                  </div>
                </div>
              }
              @case ('catalogo') {
                <div class="dos-lados">
                  <div class="lado">
                    <div class="field"><label for="c-ctit">Titular</label><textarea class="input py-2" id="c-ctit" name="catalogoTitulo" rows="2" [(ngModel)]="c.catalogoTitulo" maxlength="40" placeholder="Tradición en cada"></textarea></div>
                    <div class="field"><label for="c-cac">Final en cursiva</label><input class="input" id="c-cac" name="catalogoAcento" [(ngModel)]="c.catalogoAcento" maxlength="30" placeholder="bocado."></div>
                    <div class="field estira"><label for="c-csub">Texto</label><textarea class="input py-2" id="c-csub" name="catalogoSubtitulo" rows="3" [(ngModel)]="c.catalogoSubtitulo" maxlength="140"></textarea></div>
                  </div>
                  <div class="muestra noche justify-center" aria-hidden="true">
                    <p class="whitespace-pre-line font-display text-5xl font-semibold leading-[1.05] text-white">{{ c.catalogoTitulo || 'Tradición en cada' }} <em [style.color]="c.colorSecundario">{{ c.catalogoAcento || 'bocado.' }}</em></p>
                    @if (c.catalogoSubtitulo) { <p class="mt-5 max-w-[40ch] text-lg text-night-muted">{{ c.catalogoSubtitulo }}</p> }
                  </div>
                </div>
              }
              @case ('sellos') {
                <div class="dos-lados">
                  <div class="lado reparte">
                    @for (s of c.sellos; track $index; let i = $index) {
                      <div class="grid gap-2 rounded-2xl bg-[#F8F5EF] p-4">
                        <input class="input" [name]="'sello-tx-' + i" [(ngModel)]="s.texto" maxlength="48" [attr.aria-label]="'Texto del sello ' + (i + 1)">
                        <div class="flex gap-2">
                          <select class="input min-w-0 flex-1" [name]="'sello-ic-' + i" [(ngModel)]="s.icono" [attr.aria-label]="'Ícono del sello ' + (i + 1)">
                            @for (o of iconos; track o.valor) { <option [value]="o.valor">{{ o.texto }}</option> }
                          </select>
                          <button type="button" class="btn" [attr.aria-label]="'Quitar el sello ' + (i + 1)" (click)="quitar(c.sellos, i)">Quitar</button>
                        </div>
                      </div>
                    }
                    @if (c.sellos.length < 4) {
                      <button type="button" class="btn min-h-12" (click)="agregarSello(c)">+ Agregar sello</button>
                    }
                  </div>
                  <div class="muestra noche" aria-hidden="true">
                    <ul class="sellos-vivos">
                      @for (s of c.sellos; track $index) {
                        <li><svg [catIcono]="iconoSello[s.icono]" width="52" height="52" [style.color]="c.colorSecundario"></svg><span>{{ s.texto || 'Escribe la frase' }}</span></li>
                      } @empty { <li><svg catIcono="leafshield" width="52" height="52"></svg><span>Cuenta por qué te compran</span></li> }
                    </ul>
                  </div>
                </div>
              }
              @case ('visita') {
                <div class="flex flex-col gap-4 lg:h-full">
                  <div class="field lg:max-w-md"><label for="c-vnota">Nota escrita a mano</label><textarea class="input py-2" id="c-vnota" rows="2" name="visitaNota" [(ngModel)]="c.visitaNota" maxlength="40" placeholder="El buen sabor de siempre"></textarea></div>
                  <div class="locales" role="radiogroup" aria-label="Dibujo del local">
                    @for (f of fachadas; track f.valor) {
                      <label class="local">
                        <input type="radio" class="sr-only" name="fachada" [value]="f.valor" [(ngModel)]="c.fachada">
                        <span class="w-full [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full [&_svg]:max-w-[300px]" [innerHTML]="dibujo(f.valor)"></span>
                        <span class="font-semibold text-ink">{{ f.texto }}</span>
                      </label>
                    }
                    <label class="local sin-dibujo"><input type="radio" class="sr-only" name="fachada" [value]="null" [(ngModel)]="c.fachada"><span class="font-semibold">Sin dibujo</span></label>
                  </div>
                </div>
              }
              @case ('muestra') {
                <div class="dos-lados">
                  <div class="lado reparte">
                    <label class="interruptor"><span>Mostrar precios<small>Apagado, tampoco se ven las ofertas</small></span><input type="checkbox" class="switch" role="switch" name="mostrarPrecios" [(ngModel)]="c.mostrarPrecios"></label>
                    <!-- Sin el módulo, el catálogo no tiene carrito aunque este interruptor quede encendido. -->
                    @if (negocio.tiene('PEDIDO_WHATSAPP')) {
                      <label class="interruptor"><span>Pedido por WhatsApp<small>Apagado, cada producto tiene «Preguntar»</small></span><input type="checkbox" class="switch" role="switch" name="pedidosWhatsapp" [(ngModel)]="c.pedidosWhatsapp"></label>
                    }
                    <label class="interruptor"><span>Mostrar agotados<small>Con la etiqueta «Agotado»</small></span><input type="checkbox" class="switch" role="switch" name="mostrarAgotados" [(ngModel)]="c.mostrarAgotados"></label>
                    <label class="interruptor"><span>Hojas de adorno<small>Junto a los títulos, solo en computador</small></span><input type="checkbox" class="switch" role="switch" name="adornos" [(ngModel)]="c.adornos"></label>
                  </div>
                  <div class="muestra justify-center" aria-hidden="true">
                    <div class="grid grid-cols-2 gap-4">
                      @for (p of ejemplos(); track p.nombre) {
                        <div class="ejemplo" [class.invisible]="p.agotado && !c.mostrarAgotados" [class.opacity-60]="p.agotado">
                          <span class="foto-ejemplo">@if (fotos()[$index]; as f) { <img [src]="f" alt=""> } @else { {{ p.nombre.charAt(0) }} }@if (p.agotado) { <span class="chapa absolute left-2.5 top-2.5">Agotado</span> }</span>
                          <b class="font-display text-lg leading-tight">{{ p.nombre }}</b>
                          @if (c.mostrarPrecios) { <span class="font-bold tabular-nums">{{ cop(p.precio) }}</span> }
                          @if (!p.agotado) { <span class="rounded-lg px-3 py-2 text-center text-sm font-semibold text-white" [style.background]="c.colorPrimario">{{ c.pedidosWhatsapp && negocio.tiene('PEDIDO_WHATSAPP') ? 'Agregar' : 'Preguntar' }}</span> }
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }
              @case ('colores') {
                <div class="grid gap-5 lg:h-full lg:grid-cols-2">
                  <div class="muestra justify-between gap-8">
                    <div class="field">
                      <label for="c-prim" class="!font-display !text-2xl !text-ink">Color de botones</label>
                      @if (errorPrimario()) { <p class="err">{{ errorPrimario() }}</p> } @else { <p class="hint">Oscuro, para que el texto blanco se lea.</p> }
                    </div>
                    <span class="rounded-2xl px-6 py-5 text-center text-xl font-semibold text-white" aria-hidden="true" [style.background]="c.colorPrimario">Agregar al pedido</span>
                    <label class="color-grande">Cambiar color<input type="color" id="c-prim" name="colorPrimario" [(ngModel)]="c.colorPrimario"></label>
                  </div>
                  <div class="muestra noche justify-between gap-8">
                    <div class="field">
                      <label for="c-sec" class="!font-display !text-2xl !text-white">Color de acento</label>
                      @if (errorAcento()) { <p class="font-medium text-[#FFB4A6]">{{ errorAcento() }}</p> } @else { <p class="text-[13px] text-night-muted">Claro, para que se lea sobre la portada oscura.</p> }
                    </div>
                    <p class="text-center font-display text-5xl font-semibold italic" aria-hidden="true" [style.color]="c.colorSecundario">{{ c.portadaTituloAcento || 'un buen plan.' }}</p>
                    <label class="color-grande">Cambiar color<input type="color" id="c-sec" name="colorSecundario" [(ngModel)]="c.colorSecundario"></label>
                  </div>
                </div>
              }
            }
          </ng-template>
        </form>
      } @else if (error()) { <p class="alert-error m-6" role="alert">{{ error() }}</p> }
      @else { <p class="p-6 text-night-muted">Cargando…</p> }

      @if (edicion(); as e) {
        <app-recorte [titulo]="e.tipo === 'logo' ? 'Encuadrar el logo' : 'Encuadrar la portada'" [src]="e.src"
                     [proporcion]="e.tipo === 'logo' ? 1 : 1600 / 754" [puedeSalirse]="e.tipo === 'logo'"
                     [franjaCelular]="e.tipo === 'portada'" [inicial]="e.inicial"
                     (guardar)="guardarFoto(e, $event)" (otra)="elegirArchivo(e.tipo)" (quitar)="quitarFoto(e.tipo)" (cancelar)="edicion.set(null)" />
      }
    </app-panel-shell>
  `
})
export class ConfiguracionComponent implements OnInit {

  private readonly api = inject(AdminService);
  private readonly auth = inject(AuthService);
  readonly negocio = inject(NegocioService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly links = ADMIN_LINKS;
  readonly fachadas = FACHADAS;
  readonly iconos = ICONOS;
  readonly iconoSello = ICONO_SELLO;
  readonly escritorio = escritorio();
  readonly cop = cop;
  readonly version = version;
  readonly tamanos = tamanos;
  readonly minuto = minuto;
  private readonly propios = signal<Producto[]>([]);
  /** Un producto por foto distinta: con ellos se dibuja el catálogo en chico. */
  private readonly conFoto = computed(() => [...new Map(this.propios().filter(p => p.imagenThumbUrl).map(p => [p.imagenThumbUrl, p])).values()]);
  readonly fotos = computed(() => this.conFoto().slice(0, 4).map(p => p.imagenThumbUrl!));
  readonly ejemplos = computed(() => {
    const [a, b] = this.conFoto();
    return [{nombre: a?.nombre ?? 'Producto', precio: a?.precio ?? 18000, agotado: false}, {nombre: b?.nombre ?? 'Otro producto', precio: b?.precio ?? 12500, agotado: true}];
  });
  readonly secciones = SECCIONES;
  readonly opciones = SECCIONES.map((s, i) => ({id: i + 1, nombre: s.nombre}));
  private readonly params = toSignal(this.route.queryParamMap);
  /** El ajuste abierto, desde 1; va en la dirección para que «Atrás» vuelva a la lista en celular (0). */
  readonly indice = computed(() => SECCIONES.findIndex(s => s.id === this.params()?.get('ajuste')) + 1 || (this.escritorio() ? 1 : 0));
  readonly actual = computed(() => SECCIONES[Math.max(0, this.indice() - 1)]);
  private readonly archivoInput = viewChild<ElementRef<HTMLInputElement>>('archivo');

  readonly empresa = computed(() => this.auth.usuario()?.empresaNombre ?? 'Panel del negocio');
  cfg: Configuracion | null = null;
  readonly dias = DIAS;
  /** Los 7 días para editar; un día cerrado conserva sus horas por si se vuelve a abrir. */
  semana: {abre: boolean; desde: string; hasta: string}[] = [];
  readonly error = signal('');
  readonly aviso = signal('');
  readonly guardando = signal(false);
  readonly edicion = signal<Edicion | null>(null);
  private tipoPendiente: 'logo' | 'portada' = 'portada';

  ngOnInit(): void {
    this.api.todosLosProductos().subscribe({next: p => this.propios.set(p), error: () => undefined});
    this.api.configuracion().subscribe({
      next: c => this.usar(c),
      error: err => this.error.set(apiMessage(err))
    });
  }

  private usar(c: Configuracion): void {
    this.cfg = {...c, whatsapps: c.whatsapps.map(w => ({...w})), sellos: c.sellos.map(s => ({...s}))};
    this.semana = DIAS.map((_, i) => {
      const h = c.horarioSemana.find(x => x.dia === i + 1);
      return {abre: !!h, desde: h?.abre ?? '08:00', hasta: h?.cierra ?? '18:00'};
    });
  }

  abrir(i: number): void {
    this.aviso.set('');
    this.error.set('');
    this.router.navigate([], {queryParams: {ajuste: SECCIONES[i - 1]?.id}}).then(() => window.scrollTo(0, 0));
  }

  /** Lo que dice cada ajuste en la lista del celular. */
  resumen(id: string): string {
    const c = this.cfg!, cuenta = (n: number, uno: string, varios: string) => n === 1 ? '1 ' + uno : `${n} ${varios}`;
    switch (id) {
      case 'portada': return c.portadaTitulo || c.nombre;
      case 'negocio': return c.direccion || c.nombre;
      case 'horario': {
        const abre = this.semana.filter(d => d.abre).length;
        return abre ? 'Abre ' + cuenta(abre, 'día', 'días') : 'Sin horario';
      }
      case 'domicilios': return c.domicilioActivo ? 'Encendidos' : 'Apagados';
      case 'whatsapp': return cuenta(c.whatsapps.length, 'número', 'números');
      case 'catalogo': return [c.catalogoTitulo, c.catalogoAcento].filter(Boolean).join(' ') || 'Titular y texto';
      case 'sellos': return cuenta(c.sellos.length, 'sello', 'sellos');
      case 'visita': return FACHADAS.find(f => f.valor === c.fachada)?.texto ?? 'Sin dibujo';
      case 'muestra': return c.mostrarPrecios ? 'Con precios' : 'Sin precios';
      default: return 'Botones y acento';
    }
  }

  quitar(lista: unknown[], i: number): void {
    lista.splice(i, 1);
  }

  agregarNumero(c: Configuracion): void {
    c.whatsapps.push({numero: '', nombre: ''});
  }

  agregarSello(c: Configuracion): void {
    c.sellos.push({icono: 'CALIDAD', texto: ''});
  }

  dibujo(f: Fachada) {
    return this.sanitizer.bypassSecurityTrustHtml(fachadaSvg(f, this.cfg?.nombre ?? ''));
  }

  errorPrimario(): string {
    return this.cfg && contraste(this.cfg.colorPrimario, '#FFFFFF') < 4.5
      ? 'El texto blanco casi no se lee sobre este color. Elige un tono más oscuro.' : '';
  }

  errorAcento(): string {
    return this.cfg && contraste(this.cfg.colorSecundario, NOCHE) < 4.5
      ? 'Este color casi no se lee sobre la portada oscura. Elige un tono más claro.' : '';
  }

  guardar(): void {
    const c = this.cfg;
    if (!c) return;
    if (this.errorPrimario() || this.errorAcento()) {
      this.error.set('Revisa los colores: así no se leen bien.');
      return;
    }
    const whatsapps = c.whatsapps.map(w => ({numero: w.numero.replace(/\D/g, ''), nombre: w.nombre?.trim() || null}))
      .filter(w => w.numero);
    const sellos = c.sellos.filter(s => s.texto.trim());
    const horarioSemana = this.semana.flatMap((d, i) => d.abre ? [{dia: i + 1, abre: d.desde, cierra: d.hasta}] : []);
    this.guardando.set(true);
    this.error.set('');
    this.aviso.set('');
    this.api.guardarConfiguracion({...c, whatsapps, sellos, horarioSemana}).subscribe({
      next: nueva => {
        this.usar(nueva);
        this.negocio.actualizar(nueva);
        this.guardando.set(false);
        this.aviso.set('Cambios guardados. Ya se ven en tu catálogo.');
      },
      error: err => {
        this.guardando.set(false);
        this.error.set(apiMessage(err));
      }
    });
  }

  /** Con foto guardada abre el editor con el original; sin foto, el selector de archivo. */
  editar(tipo: 'logo' | 'portada'): void {
    const c = this.cfg!;
    const original = tipo === 'logo' ? c.logoOriginalUrl : c.portadaOriginalUrl;
    if (original) {
      this.edicion.set({tipo, src: original, archivo: null, inicial: tipo === 'logo' ? c.logoRecorte : c.portadaRecorte});
    } else {
      this.elegirArchivo(tipo);
    }
  }

  elegirArchivo(tipo: 'logo' | 'portada'): void {
    this.tipoPendiente = tipo;
    this.archivoInput()?.nativeElement.click();
  }

  async elegida(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement, elegida = input.files?.[0];
    input.value = '';
    if (!elegida) return;
    let f: File;
    try {
      f = await prepararFoto(elegida, this.tipoPendiente === 'logo' ? 1600 : 4000);
    } catch (err) {
      this.error.set((err as Error).message);
      return;
    }
    this.error.set('');
    this.edicion.set({tipo: this.tipoPendiente, src: URL.createObjectURL(f), archivo: f, inicial: null});
  }

  guardarFoto(e: Edicion, rect: Recorte): void {
    this.api.guardarImagenEmpresa(e.tipo, e.archivo, rect).subscribe({
      next: c => {
        this.actualizarFotos(c);
        this.edicion.set(null);
        this.aviso.set(e.tipo === 'logo' ? 'Logo guardado.' : 'Portada guardada.');
      },
      error: err => {
        this.edicion.set(null);
        this.error.set(apiMessage(err));
      }
    });
  }

  quitarFoto(tipo: 'logo' | 'portada'): void {
    this.api.quitarImagenEmpresa(tipo).subscribe({
      next: c => {
        this.actualizarFotos(c);
        this.edicion.set(null);
      },
      error: err => this.error.set(apiMessage(err))
    });
  }

  /** Solo las fotos: lo que el dueño esté escribiendo en el formulario no se pierde. */
  private actualizarFotos(c: Configuracion): void {
    this.negocio.actualizar({...c, nombre: this.negocio.negocio()?.nombre ?? c.nombre});
    if (!this.cfg) return;
    Object.assign(this.cfg, {
      logoUrl: c.logoUrl, logoOriginalUrl: c.logoOriginalUrl, logoRecorte: c.logoRecorte,
      portadaUrl: c.portadaUrl, portadaOriginalUrl: c.portadaOriginalUrl, portadaRecorte: c.portadaRecorte
    });
  }
}
