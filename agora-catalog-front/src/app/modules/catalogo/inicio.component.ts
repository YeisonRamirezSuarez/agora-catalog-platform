import {afterRenderEffect, Component, computed, ElementRef, inject, input, viewChild} from '@angular/core';
import {DomSanitizer} from '@angular/platform-browser';
import {Router, RouterLink} from '@angular/router';

import {tamanos, version} from '@app/shared/utils/foto';
import {CatalogoStore} from './catalogo.store';
import {lineas, MSG_GENERAL, phone, porRelevancia, resumenDomicilio, resumenHorario, waHref} from './catalogo.util';
import {fachadaSvg, FLECHA_NOTA, OLA, selloSvg} from './fachadas';
import {ICONO_SELLO, IconoComponent} from './icono.component';
import {FotoComponent, TarjetaComponent, VacioComponent} from './piezas.component';

/** Inicio del catálogo: portada, sellos, categorías, favoritos (precios antes que planes), planes, franja y contacto. */
@Component({
  selector: 'cat-inicio',
  imports: [RouterLink, IconoComponent, FotoComponent, TarjetaComponent, VacioComponent],
  host: {style: 'display:contents'},
  template: `
    @let n = store.negocio();
    <section class="hero" aria-labelledby="hero-h">
      @if (n.portadaUrl) { <img [srcset]="tamanos(n.portadaUrl)" sizes="100vw" [src]="version(n.portadaUrl, 1200)" alt="" fetchpriority="high"> }
      @if (n.portadaAntetitulo) { <p class="eyebrow">{{ n.portadaAntetitulo }}</p> }
      <h1 id="hero-h" [class.largo]="!n.portadaTitulo && n.nombre.length > 40">
        @for (l of lineas(n.portadaTitulo || n.nombre); track $index) { @if (!$first) {<br>}{{ l }} }
        @if (n.portadaTituloAcento) {
          <em>@for (l of lineas(n.portadaTituloAcento); track $index) { @if (!$first) {<br>}{{ l }} }</em>
        }
      </h1>
      @if (n.portadaSubtitulo) { <p class="hero-sub">{{ n.portadaSubtitulo }}</p> }
      @if (store.productos().length) {
        <form class="hero-find" role="search" (submit)="buscar($event, hq.value)">
          <label class="sr" for="hq">Buscar productos</label>
          <input #hq id="hq" name="q" type="search" [placeholder]="store.pistaBusqueda()" enterkeyhint="search" autocomplete="off">
          <button aria-label="Buscar"><svg catIcono="search"></svg></button>
        </form>
        <a class="hero-cta" [routerLink]="[store.base(), 'catalogo']">Explorar el catálogo<svg catIcono="arrow"></svg></a>
      }
      @if (n.portadaNota) {
        <p class="hero-note" aria-hidden="true">@for (l of lineas(n.portadaNota); track $index) { @if (!$first) {<br>}{{ l }} }<span [innerHTML]="flechaNota"></span></p>
      }
      <span [innerHTML]="sello()"></span>
    </section>

    @if (store.data()!.sellos.length) {
      <ul class="sellos">
        @for (s of store.data()!.sellos; track $index) {
          <li><svg [catIcono]="iconoSello[s.icono]"></svg><span>{{ s.texto }}</span></li>
        }
      </ul>
    }

    <div class="counter">
      <span [innerHTML]="ola"></span>
      <nav class="circles" aria-label="Categorías">
        @for (c of circulos(); track c.id) {
          <a class="circle" [routerLink]="[store.base(), 'catalogo']" [queryParams]="{cat: c.id}">
            <cat-foto [src]="c.foto" /><span>{{ c.nombre }}</span>
          </a>
        }
        @if (store.categorias().length > circulos().length) {
          <a class="circle circle-all" [routerLink]="[store.base(), 'catalogo']">
            <span class="ph"><svg catIcono="grid"></svg></span><span>Ver todas</span>
          </a>
        }
      </nav>

      @if (store.productos().length) {
        <section class="favs" aria-labelledby="fv-h">
          <div class="favs-head">
            <h2 class="script" id="fv-h">Nuestros favoritos</h2>
            <div class="favs-act">
              <a class="see-all" [routerLink]="[store.base(), 'catalogo']"><span class="sa-c">Ver todos</span><span class="sa-pc">Ver todo el catálogo</span><svg catIcono="arrow"></svg></a>
              <button type="button" class="rail-btn" aria-label="Productos anteriores" (click)="desplazar(-1)"><svg catIcono="back"></svg></button>
              <button type="button" class="rail-btn" aria-label="Más productos" (click)="desplazar(1)"><svg catIcono="chev"></svg></button>
            </div>
          </div>
          <div class="prow" #fila>
            @for (p of favoritos(); track p.id) { <cat-tarjeta [p]="p" [masVendido]="false" /> }
          </div>
          @if (store.categorias().length) {
            <nav class="favs-cats" aria-labelledby="fc-h">
              <h3 id="fc-h">Compra por categoría</h3>
              @for (c of store.categorias().slice(0, 7); track c.id) {
                <a class="cat-chip" [routerLink]="[store.base(), 'catalogo']" [queryParams]="{cat: c.id}">{{ c.nombre }} <small>{{ store.conteo().get(c.id) ?? 0 }}</small></a>
              }
              @if (store.categorias().length > 7) {
                <a class="see-all" [routerLink]="[store.base(), 'catalogo']">Todas las categorías<svg catIcono="arrow"></svg></a>
              }
            </nav>
          }
        </section>
      } @else {
        <cat-vacio />
      }

      @if (planes().length) {
        <section class="planes" aria-labelledby="pl-h">
          @if (n.adornos) {
            <img class="deco deco-laurel" src="catalogo/deco-laurel.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
            <img class="deco deco-perejil" src="catalogo/deco-perejil.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
          }
          @if (n.coleccionesNota) {
            <p class="side-note" aria-hidden="true">@for (l of lineas(n.coleccionesNota); track $index) { @if (!$first) {<br>}{{ l }} }</p>
          }
          <h2 class="sec-title" id="pl-h">{{ n.coleccionesTitulo }}</h2>
          @if (n.coleccionesTexto) { <p class="sec-sub">{{ n.coleccionesTexto }}</p> }
          <div class="plan-rail">
            @for (c of planes(); track c.id) {
              <a class="plan" [routerLink]="[store.base(), 'catalogo']" [queryParams]="{col: c.id}">
                @if (c.imagenUrl) { <img [src]="version(c.imagenUrl, 400)" alt="" loading="lazy"> } @else { <span class="ph-none"><svg catIcono="photo"></svg></span> }
                <span class="plan-txt">
                  <b>{{ c.nombre }}</b>
                  @if (c.descripcion) { <span class="plan-desc">{{ c.descripcion }}</span> }
                  <span class="plan-go" aria-hidden="true"><svg catIcono="arrow"></svg></span>
                </span>
              </a>
            }
          </div>
          @if (n.adornos) {
            <img class="deco deco-laurel-b" src="catalogo/deco-laurel.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
          }
        </section>
      }
    </div>

    @if (store.franja(); as f) {
      <section class="band" aria-labelledby="bd-h">
        @if (f.imagenUrl) { <img [srcset]="tamanos(f.imagenUrl)" sizes="100vw" [src]="version(f.imagenUrl, 1200)" alt="" loading="lazy"> }
        <span [innerHTML]="ola"></span>
        @if (f.nota) { <p class="band-tag" aria-hidden="true">@for (l of lineas(f.nota); track $index) { @if (!$first) {<br>}{{ l }} }</p> }
        <div class="band-in">
          <h2 id="bd-h">@for (l of lineas(f.titulo || f.categoria.nombre); track $index) { @if (!$first) {<br>}{{ l }} }</h2>
          @if (f.frase) { <p>{{ f.frase }}</p> }
          <a class="hero-cta" [routerLink]="[store.base(), 'catalogo']" [queryParams]="{cat: f.categoriaId}">Ver {{ f.categoria.nombre.toLowerCase() }}<svg catIcono="arrow"></svg></a>
        </div>
      </section>
    }

    <section class="visit" id="contacto" aria-labelledby="vs-h" #contacto>
      <span [innerHTML]="ola"></span>
      <div class="v-in">
        @if (n.fachada) { <span [innerHTML]="fachada()"></span> }
        @if (n.visitaNota) { <p class="visit-note" aria-hidden="true">@for (l of lineas(n.visitaNota); track $index) { @if (!$first) {<br>}{{ l }} }</p> }
        <h2 id="vs-h" [class.largo]="nombreVisita().length > 40">Nos vemos en <em>{{ nombreVisita() }}</em></h2>
        <p class="v-sub">{{ store.hayWhatsapp() ? 'Escríbenos por WhatsApp para pedir o preguntar, o pasa por el local.' : 'Pasa por el local; te atendemos con gusto.' }}</p>
        @if (store.hayWhatsapp()) {
          <div class="v-was">
            @for (w of store.whatsapps(); track w.numero) {
              <a class="v-wa" [href]="waHref(w.numero, msgGeneral)" target="_blank" rel="noopener">
                <span class="v-wa-ic"><svg catIcono="wa"></svg></span>
                <span><small>{{ w.nombre || 'WhatsApp' }}</small><b>{{ phone(w.numero) }}</b></span>
              </a>
            }
          </div>
        }
        <dl class="v-info">
          @if (n.direccion) {
            <div class="v-item"><dt>Dirección</dt><dd><span>{{ n.direccion }}</span>
              <a class="v-link" [href]="mapa()" target="_blank" rel="noopener">Cómo llegar<svg catIcono="arrow"></svg></a></dd></div>
          }
          @if (resumenHorario().length || n.horario) {
            <div class="v-item"><dt>Horario</dt><dd>
              @if (store.horarioAhora(); as e) { <span class="v-estado" [class.on]="e.abierto">{{ e.abierto ? 'Abierto' : 'Cerrado' }} · {{ e.texto }}</span> }
              @if (resumenHorario().length) { <span>@for (l of resumenHorario(); track $index) { @if (!$first) {<br>}{{ l }} }</span> }
              @if (n.horario) { <span>@for (l of frases(n.horario); track $index) { @if (!$first) {<br>}{{ l }} }</span> }
            </dd></div>
          }
          @if (resumenDomicilio() || n.infoDomicilios) {
            <div class="v-item"><dt>Domicilios</dt><dd>
              @if (resumenDomicilio()) { <span>{{ resumenDomicilio() }}</span> }
              @if (n.infoDomicilios) { <span>@for (l of frases(n.infoDomicilios); track $index) { @if (!$first) {<br>}{{ l }} }</span> }
            </dd></div>
          }
        </dl>
      </div>
    </section>
  `
})
export class InicioComponent {
  readonly store = inject(CatalogoStore);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  /** Ruta /contacto: baja a la sección de contacto. */
  readonly irAContacto = input(false);

  readonly lineas = lineas;
  readonly tamanos = tamanos;
  readonly version = version;
  readonly phone = phone;
  readonly waHref = waHref;
  readonly msgGeneral = MSG_GENERAL;
  readonly iconoSello = ICONO_SELLO;
  // Una sola vez: creado en la plantilla era un objeto nuevo en cada ciclo, y las olas se volvían a dibujar con cada scroll.
  readonly ola = this.svg(OLA);
  readonly flechaNota = this.svg(FLECHA_NOTA);
  private readonly fila = viewChild<ElementRef<HTMLElement>>('fila');
  private readonly contacto = viewChild<ElementRef<HTMLElement>>('contacto');

  constructor() {
    // Efecto y no solo el primer render: desde el inicio, Contáctanos cambia la ruta sin volver a crear la página.
    afterRenderEffect(() => {
      const seccion = this.irAContacto() ? this.contacto()?.nativeElement : undefined;
      // Un turno después: el router cambia la URL justo al terminar y eso corta un desplazamiento suave ya empezado.
      if (seccion) setTimeout(() => seccion.scrollIntoView({behavior: 'smooth'}));
    });
  }

  private svg(html: string) {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  readonly sello = computed(() => {
    const n = this.store.negocio();
    const letra = (n.nombreCorto || n.nombre).trim().split(/\s+/).pop()![0].toUpperCase();
    return this.svg(selloSvg(n.portadaSelloTexto || (n.nombre.length > 30 && n.nombreCorto) || n.nombre, letra));
  });

  readonly fachada = computed(() => {
    const n = this.store.negocio();
    return n.fachada ? this.svg(fachadaSvg(n.fachada, n.nombre.length > 24 && n.nombreCorto ? n.nombreCorto : n.nombre)) : '';
  });

  /** Círculos de categorías (celular): las 8 primeras del orden del panel, cada una con la foto de un producto suyo. */
  readonly circulos = computed(() => this.store.categorias().slice(0, 8).map(c => {
    const p = this.store.productos().find(x => x.categoriaId === c.id && (x.imagenThumbUrl || x.imagenUrl));
    return {id: c.id, nombre: c.nombre, foto: c.imagenUrl || p?.imagenThumbUrl || p?.imagenUrl || null};
  }));

  readonly planes = computed(() => this.store.data()!.colecciones);

  /** «Nos vemos en Javier.»: sin punto doble si el nombre ya termina en uno («… S.A.S.»). */
  readonly nombreVisita = computed(() => {
    const n = this.store.negocio(), t = n.nombreCorto || n.nombre;
    return /[.!?…]$/.test(t) ? t : `${t}.`;
  });

  readonly favoritos = computed(() => porRelevancia(this.store.productos()).slice(0, 12));

  readonly resumenHorario = computed(() => resumenHorario(this.store.data()!.horario));
  readonly resumenDomicilio = computed(() => resumenDomicilio(this.store.negocio(), this.store.precios()));

  readonly mapa = computed(() => {
    const n = this.store.negocio();
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${n.nombre}, ${n.direccion}`)}`;
  });

  /** Cada frase en su línea, como en el prototipo ("Lunes a sábado... Domingos..."). */
  frases(s: string): string[] {
    return s.split('\n').flatMap(l => l.split(/(?<=\.) (?=[A-ZÁÉÍÓÚÑ])/));
  }

  desplazar(d: number): void {
    const el = this.fila()?.nativeElement;
    el?.scrollBy({left: d * el.clientWidth * 0.8, behavior: 'smooth'});
  }

  buscar(e: Event, q: string): void {
    e.preventDefault();
    const texto = q.trim();
    void this.router.navigate([this.store.base(), 'catalogo'], {queryParams: texto ? {q: texto} : {}});
  }
}
