import {afterRenderEffect, Component, computed, effect, ElementRef, inject, linkedSignal, signal, untracked, viewChild} from '@angular/core';
import {RouterLink} from '@angular/router';

import {CatalogoStore} from './catalogo.store';
import {
  conPresentacion, cop, costoDomicilio, efectivo, FILTROS_VACIOS, mensajePedido, msgProducto, ORDENES, phone, plural, waHref
} from './catalogo.util';
import {FiltrosComponent} from './catalogo-page.component';
import {IconoComponent} from './icono.component';
import {menuCatalogo} from './marco.component';
import {CantidadComponent, EnPedidoComponent, EtiquetaComponent, FotoComponent, PrecioComponent} from './piezas.component';

/**
 * Hojas del catálogo: producto abierto, Mi pedido, menú, filtros y elegir número de WhatsApp. En celular
 * suben desde abajo; en computador son un modal (o un panel lateral, Mi pedido).
 */
@Component({
  selector: 'cat-hojas',
  imports: [RouterLink, IconoComponent, FotoComponent, PrecioComponent, EtiquetaComponent, CantidadComponent, EnPedidoComponent, FiltrosComponent],
  host: {style: 'display:contents', '(document:keydown.escape)': 'cerrar()', '(window:popstate)': 'store.hoja.set(null)'},
  template: `
    @if (store.hoja(); as h) {
      <div class="sheet-bg" (click)="$event.target === $event.currentTarget ? cerrar() : null">
        <div [class]="'sheet cat-sheet' + (h.tipo === 'pedido' ? ' drawer' : '')" role="dialog" aria-modal="true" [attr.aria-label]="titulo()">
          <button #cerrarBtn type="button" class="round sheet-close" aria-label="Cerrar" (click)="cerrar()"><svg catIcono="x"></svg></button>

          @switch (h.tipo) {
            @case ('producto') {
              @if (producto(); as p) {
                <span class="grab" aria-hidden="true"></span>
                <div class="sheet-scroll">
                  <div class="ps-ph">
                    <span class="pc-badge"><cat-etiqueta [p]="elegido()!" /></span>
                    <cat-foto clase="sheet-ph" [src]="p.imagenUrl" [previa]="p.imagenThumbUrl" />
                  </div>
                  <div class="ps-body">
                    <h2>{{ p.nombre }}</h2>
                    <p class="ps-meta">
                      @if (opciones().length === 1 && p.presentacion) { <span>{{ p.presentacion }} · </span> }
                      @if (categoria(); as c) {
                        <a [routerLink]="[store.base(), 'catalogo']" [queryParams]="{cat: c.id}" [replaceUrl]="true" (click)="store.hoja.set(null)">Ver más de {{ c.nombre }}</a>
                      }
                    </p>
                    @if (opciones().length > 1) {
                      <div class="ps-vars" role="radiogroup" aria-label="Presentación">
                        @for (o of opciones(); track o.presentacion; let i = $index) {
                          <label><input type="radio" name="presentacion" [checked]="i === variante()" (change)="variante.set(i)"><b>{{ o.presentacion }}</b>@if (store.precios()) {<small>{{ cop(o.precioFinal ?? 0) }}</small>}</label>
                        }
                      </div>
                    }
                    @if (p.disponible) { <cat-precio [p]="elegido()!" clase="price big" /> }
                    @if (p.descripcion) { <p class="ps-desc">{{ p.descripcion }}</p> }
                  </div>
                </div>
                <div class="ps-foot">
                  @if (store.pedidos() && p.disponible) {
                    <div class="ps-buy">
                      <cat-cantidad clase="big" #cant />
                      <button type="button" class="btn btn-brand" (click)="store.agregar(elegido()!, cant.n()); cerrar()"><svg catIcono="cart"></svg>{{ textoAgregar(cant.n()) }}</button>
                    </div>
                  }
                  <div class="ps-two">
                    @if (store.hayWhatsapp()) {
                      <a [class]="'btn ' + (store.pedidos() && p.disponible ? 'ps-ghost' : 'btn-brand ps-ask-btn')" [href]="store.hrefWhatsapp(msgProducto(elegido()!))"
                         target="_blank" rel="noopener" (click)="elegirNumero($event, msgProducto(elegido()!))"
                         [attr.aria-label]="(p.disponible ? 'Preguntar' : 'Preguntar cuándo llega') + ' por WhatsApp'">
                        <svg catIcono="wa"></svg>{{ p.disponible ? 'Preguntar' : 'Preguntar cuándo llega' }}
                      </a>
                    }
                    <button type="button" class="btn ps-ghost" (click)="store.compartir(p)"><svg catIcono="share"></svg>Compartir</button>
                  </div>
                </div>
              }
            }

            @case ('pedido') {
              <div class="sheet-scroll">
                <div class="order" id="order">
                  <div class="o-head">
                    <h2>Mi pedido</h2>
                    @if (store.unidades()) {
                      <p class="muted">{{ plural(store.unidades(), 'producto') }}</p>
                      <button type="button" class="btn link o-vaciar" (click)="vaciar()">Vaciar</button>
                    }
                  </div>
                  @if (!store.lineas().length) {
                    <div class="o-empty">
                      <p>Tu pedido está vacío. Suma productos con el botón «Agregar».</p>
                      <a class="btn" [routerLink]="[store.base(), 'catalogo']" [replaceUrl]="true" (click)="store.hoja.set(null)">Explorar el catálogo</a>
                    </div>
                  } @else {
                    <ul class="olines">
                      @for (l of store.lineas(); track l.clave) {
                        <li class="oline">
                          <cat-foto [src]="l.producto.imagenThumbUrl ?? l.producto.imagenUrl" />
                          <div class="oline-txt">
                            <b>{{ l.producto.nombre }}</b>
                            @if (l.producto.presentacion) { <span class="muted">{{ l.producto.presentacion }}</span> }
                            @if (store.precios()) {
                              @if (l.cantidad > 1) { <small class="oline-x">{{ l.cantidad }} × {{ cop(efectivo(l.producto)) }}</small> }
                              <span class="oline-sub">{{ cop(efectivo(l.producto) * l.cantidad) }}</span>
                            }
                          </div>
                          <cat-en-pedido [clave]="l.clave" [nombre]="l.producto.nombre" clase="sm" />
                        </li>
                      }
                    </ul>
                    <form class="o-form" id="o-form" novalidate (submit)="enviar($event)">
                      @if (store.negocio().domicilioActivo) {
                        <div class="o-modo" role="radiogroup" aria-label="¿Cómo recibes tu pedido?">
                          <label><input type="radio" name="modo" value="domicilio" [checked]="modo() === 'domicilio'" (change)="modo.set('domicilio')"><svg catIcono="moto"></svg>Domicilio</label>
                          <label><input type="radio" name="modo" value="recoger" [checked]="modo() === 'recoger'" (change)="modo.set('recoger')"><svg catIcono="store"></svg>Recoger en la tienda</label>
                        </div>
                      }
                      <div class="o-fields">
                        <label>Tu nombre (opcional)<input class="input" name="nombre" autocomplete="name" placeholder="Ej.: Rosa"></label>
                        @if (!store.negocio().domicilioActivo) {
                          <label>Dirección, o «paso a recoger» (opcional)<input class="input" name="entrega" autocomplete="street-address" placeholder="Calle, número y barrio"></label>
                        } @else if (modo() === 'domicilio') {
                          <label>Dirección para el domicilio<input #direccion class="input" name="entrega" autocomplete="street-address" placeholder="Calle, número y barrio" required
                                 [attr.aria-invalid]="faltaDireccion() || null" [attr.aria-describedby]="faltaDireccion() ? 'o-dir-err' : null" (input)="faltaDireccion.set(false)"></label>
                          @if (faltaDireccion()) { <p class="o-err" id="o-dir-err">Escribe la dirección para el domicilio.</p> }
                        }
                      </div>
                    </form>
                  }
                </div>
              </div>
              @if (store.unidades()) {
                <div class="order-foot">
                  <div id="o-sum">
                    @if (store.precios()) {
                      @if (envio() !== undefined) {
                        @if (envio() !== null) { <div class="o-linea"><span>Subtotal</span><span>{{ cop(store.total()) }}</span></div> }
                        <div class="o-linea"><span>Domicilio</span><span>{{ envio() === null ? 'Por confirmar' : envio() ? cop(envio()!) : 'Gratis' }}</span></div>
                      }
                      <div class="total"><span>Total</span><b>{{ cop(store.total() + (envio() ?? 0)) }}</b></div>
                      @if (falta()) {
                        <p class="o-aviso">El pedido mínimo para domicilio es {{ cop(store.negocio().domicilioMinimo!) }}: te faltan {{ cop(falta()) }}. También puedes recogerlo en la tienda.</p>
                      } @else if (gratisFalta()) {
                        <p class="hint">Te faltan {{ cop(gratisFalta()) }} para el domicilio gratis.</p>
                      } @else {
                        <p class="hint">{{ store.negocio().nombre }} te confirma {{ store.negocio().domicilioActivo ? 'el pedido' : 'el total y el domicilio' }} por WhatsApp.</p>
                      }
                    } @else {
                      <p class="hint">{{ store.negocio().nombre }} te confirma precios y domicilio por WhatsApp.</p>
                    }
                    @if (store.horarioAhora(); as e) {
                      @if (!e.abierto) { <p class="o-aviso">Ahora está cerrado: puedes enviar tu pedido y te responden cuando abran ({{ e.texto }}).</p> }
                    }
                  </div>
                  @if (store.hayWhatsapp()) {
                    <button form="o-form" class="btn btn-brand" [disabled]="falta() > 0"><svg catIcono="wa"></svg>Enviar pedido por WhatsApp</button>
                  } @else {
                    <p class="hint">{{ store.negocio().nombre }} todavía no tiene WhatsApp en su catálogo.</p>
                  }
                </div>
              }
            }

            @case ('menu') {
              <div class="sheet-scroll">
                <nav class="menu" aria-label="Secciones">
                  @for (m of menu(); track m.clave) {
                    <a [routerLink]="m.ruta" [queryParams]="m.query" [replaceUrl]="true" (click)="store.hoja.set(null)">{{ m.texto }}</a>
                  }
                </nav>
                <div class="menu-foot">
                  @if (store.hayWhatsapp()) {
                    <a class="btn btn-brand" [href]="store.hrefWhatsapp()" target="_blank" rel="noopener" (click)="elegirNumero($event)"><svg catIcono="wa"></svg>Escribir por WhatsApp</a>
                  }
                  <button type="button" class="btn" (click)="store.compartir()"><svg catIcono="share"></svg>Compartir catálogo</button>
                  <img class="ec" src="assets/images/brand/logo.svg" alt="Agorá Catalog" width="123" height="26">
                </div>
              </div>
            }

            @case ('filtros') {
              <div class="sheet-scroll fsheet">
                <h2>Filtrar y ordenar</h2>
                <div class="f-body">
                  <div class="f-group">
                    <h3 id="f-orden">Ordenar</h3>
                    <div class="f-pills" role="radiogroup" aria-labelledby="f-orden">
                      @for (o of ordenes; track o.valor) {
                        <label class="f-pill"><input type="radio" name="f-orden" [checked]="store.filtros().orden === o.valor" (change)="store.filtrar({orden: o.valor})">{{ o.texto }}</label>
                      }
                    </div>
                  </div>
                  <cat-filtros />
                </div>
              </div>
              <div class="sheet-cta f-foot">
                <button type="button" class="btn f-clear" [disabled]="!store.activos() && store.filtros().orden === 'rel'" (click)="limpiar()">Limpiar</button>
                <button #verBtn type="button" class="btn btn-brand" (click)="cerrar()">Ver {{ plural(store.resultados().length, 'producto') }}</button>
              </div>
            }

            @case ('whatsapp') {
              <div class="sheet-scroll m-pad">
                <h2>¿A qué número le escribes?</h2>
                <p class="muted">El mensaje ya va escrito.</p>
                <div class="wa-list">
                  @for (w of store.whatsapps(); track w.numero) {
                    <a class="btn btn-brand" [href]="waHref(w.numero, h.mensaje)" target="_blank" rel="noopener" (click)="store.registrar('WHATSAPP'); cerrar()">
                      <svg catIcono="wa"></svg>
                      <span>@if (w.nombre) { {{ w.nombre }}<small>{{ phone(w.numero) }}</small> } @else { {{ phone(w.numero) }} }</span>
                    </a>
                  }
                </div>
              </div>
            }
          }
        </div>
      </div>
    }
  `
})
export class HojasComponent {
  readonly store = inject(CatalogoStore);
  readonly cop = cop;
  readonly plural = plural;
  readonly phone = phone;
  readonly efectivo = efectivo;
  readonly waHref = waHref;
  readonly msgProducto = msgProducto;
  readonly menu = computed(() => menuCatalogo(this.store));
  readonly ordenes = ORDENES;
  private readonly cerrarBtn = viewChild<ElementRef<HTMLButtonElement>>('cerrarBtn');
  private readonly verBtn = viewChild<ElementRef<HTMLButtonElement>>('verBtn');
  private readonly direccion = viewChild<ElementRef<HTMLInputElement>>('direccion');

  /** Con domicilio configurado, el cliente elige cómo recibe el pedido. */
  readonly modo = signal<'domicilio' | 'recoger'>('domicilio');
  readonly domicilio = computed(() => this.store.negocio().domicilioActivo && this.modo() === 'domicilio');
  /** undefined: sin línea de domicilio; null: lo confirma el negocio; 0: gratis. */
  readonly envio = computed(() => this.domicilio() ? costoDomicilio(this.store.negocio(), this.store.total()) : undefined);
  /** Lo que falta para el pedido mínimo del domicilio (sin precios visibles no se puede saber). */
  readonly falta = computed(() => {
    const min = this.store.negocio().domicilioMinimo, total = this.store.total();
    return this.domicilio() && this.store.precios() && min && total < min ? min - total : 0;
  });
  readonly gratisFalta = computed(() => {
    const n = this.store.negocio(), total = this.store.total();
    return this.domicilio() && n.domicilioCosto && n.domicilioGratisDesde && total < n.domicilioGratisDesde
      ? n.domicilioGratisDesde - total : 0;
  });
  /** Se intentó enviar sin dirección: el aviso va junto al campo y se va al escribir o al cerrar la hoja. */
  readonly faltaDireccion = linkedSignal({source: this.store.hoja, computation: () => false});
  /** Cuándo se envió el último pedido: un doble toque no abre WhatsApp dos veces ni cuenta dos pedidos. */
  private enviado = 0;
  private anterior: HTMLElement | null = null;
  private abierta = false;

  readonly producto = computed(() => {
    const h = this.store.hoja();
    return h?.tipo === 'producto' ? this.store.porId().get(h.id) ?? null : null;
  });
  readonly categoria = computed(() => this.store.categorias().find(c => c.id === this.producto()?.categoriaId));

  /** La principal y las otras presentaciones; la elegida es la que se agrega y se pregunta. */
  readonly variante = signal(0);
  readonly opciones = computed(() => {
    const p = this.producto();
    return p ? [p, ...p.presentaciones.map(v => conPresentacion(p, v))] : [];
  });
  readonly elegido = computed(() => this.opciones()[this.variante()] ?? this.producto());

  readonly titulo = computed(() => {
    const h = this.store.hoja();
    return h?.tipo === 'producto' ? this.producto()?.nombre ?? '' : h?.tipo === 'pedido' ? 'Mi pedido'
      : h?.tipo === 'menu' ? 'Menú' : h?.tipo === 'filtros' ? 'Filtrar y ordenar' : 'Elegir número de WhatsApp';
  });

  constructor() {
    // Cada producto abierto cuenta para "los más vistos" del dueño (una vez por sesión).
    effect(() => {
      const h = this.store.hoja();
      this.variante.set(0);
      if (h?.tipo === 'producto') this.store.registrar('PRODUCTO', h.id);
      // «Agregaste…» tapaba los campos de Mi pedido, donde la línea ya se ve y se puede quitar. «Pedido vaciado» sigue.
      if (h?.tipo === 'pedido' && untracked(this.store.unidades)) this.store.callar();
    });
    // «Atrás» (el gesto del celular o el botón del navegador) cierra la hoja sin mover la página: al abrirla se
    // agrega al historial una entrada con la misma URL, que cerrar() gasta y que los enlaces de la hoja reemplazan.
    effect(() => {
      const abierta = !!this.store.hoja();
      if (abierta && !this.abierta) history.pushState({...history.state, catHoja: true}, '');
      this.abierta = abierta;
    });
    // Al abrir: el foco va a "Cerrar", la página de atrás no se desplaza ni recibe el foco. Al cerrar: vuelve a donde estaba.
    afterRenderEffect(() => {
      const abierta = !!this.store.hoja(), btn = this.cerrarBtn()?.nativeElement;
      // html y body: en iPhone solo body no frena el gesto. No fijar la página con position:fixed: con cientos
      // de productos esa capa gigante agota la memoria de iOS y Chrome muestra «No se puede abrir esta página».
      const raiz = document.documentElement;
      // En computador se reserva el ancho de la barra de desplazamiento: sin ella, la página se corría al abrir y al cerrar.
      if (abierta && !raiz.style.overflow) raiz.style.setProperty('--barra', `${innerWidth - raiz.clientWidth}px`);
      raiz.style.overflow = document.body.style.overflow = abierta ? 'hidden' : '';
      if (abierta && btn && !btn.closest('.sheet')?.contains(document.activeElement)) {
        this.anterior ??= document.activeElement as HTMLElement | null;
        btn.focus();
      }
      // inert después de guardar el foco: un elemento enfocado que queda inerte lo suelta.
      document.querySelector('.cat-root .store')?.toggleAttribute('inert', abierta);
      if (!abierta && this.anterior) {
        this.anterior.focus?.({preventScroll: true});
        this.anterior = null;
      }
    });
    // En el celular el aviso sale encima del pie de la hoja abierta (Agregar, Enviar) y no tapa sus botones.
    afterRenderEffect(() => {
      this.store.hoja();
      this.store.aviso();
      const pie = document.querySelector<HTMLElement>('.sheet > .ps-foot, .sheet > .order-foot, .sheet > .sheet-cta');
      document.documentElement.style.setProperty('--pie', `${pie?.offsetHeight ?? 0}px`);
    });
  }

  cerrar(): void {
    if (!this.store.hoja()) return;
    this.store.hoja.set(null);
    if (history.state?.catHoja) history.back();
  }

  /** Quita filtros y orden (no la búsqueda ni la vista); el foco pasa a «Ver n productos», porque «Limpiar» se apaga. */
  limpiar(): void {
    const f = this.store.filtros();
    this.store.filtrar({...FILTROS_VACIOS, q: f.q, lista: f.lista});
    this.verBtn()?.nativeElement.focus();
  }

  /** El foco pasa a "Cerrar": «Vaciar» desaparece con las líneas. */
  vaciar(): void {
    this.store.vaciar();
    this.cerrarBtn()?.nativeElement.focus();
  }

  /** «Agregar · $25.000»: el botón dice cuánto suma la cantidad elegida; sin precios a la vista, «Agregar al pedido». */
  textoAgregar(n: number): string {
    const precio = efectivo(this.elegido()!);
    return this.store.precios() && precio ? `Agregar · ${cop(precio * n)}` : 'Agregar al pedido';
  }

  elegirNumero(e: Event, mensaje?: string): void {
    if (this.store.whatsapps().length > 1) {
      e.preventDefault();
      this.store.escribir(mensaje);
    }
  }

  enviar(e: Event): void {
    e.preventDefault();
    if (!this.store.unidades() || !this.store.hayWhatsapp() || this.falta()) return;
    const datos = new FormData(e.target as HTMLFormElement);
    const nombre = String(datos.get('nombre') ?? '').trim(), entrega = String(datos.get('entrega') ?? '').trim();
    if (this.domicilio() && !entrega) {
      this.faltaDireccion.set(true);
      this.store.callar(); // El aviso de «Agregaste…» tapaba el error de la dirección.
      this.direccion()?.nativeElement.focus();
      return;
    }
    if (Date.now() - this.enviado < 3000) return;
    this.enviado = Date.now();
    const msg = mensajePedido(this.store.lineas(), this.store.precios(), {
      nombre, envio: this.envio(),
      entrega: !this.store.negocio().domicilioActivo ? entrega : this.domicilio() ? `domicilio a ${entrega}` : 'recojo en la tienda'
    });
    // El pedido va al primer número de Configuración; elegir número queda para preguntar.
    this.store.registrar('PEDIDO');
    window.open(waHref(this.store.whatsapps()[0].numero, msg), '_blank', 'noopener');
    this.store.avisar('Abrimos WhatsApp con tu pedido');
  }
}
