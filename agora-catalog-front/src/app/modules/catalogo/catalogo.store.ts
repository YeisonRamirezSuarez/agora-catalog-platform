import {computed, DestroyRef, inject, Injectable, linkedSignal, signal} from '@angular/core';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Router} from '@angular/router';

import {escritorio} from '@app/shared/utils/escritorio';

import {CatalogoPublico, Filtros, Hoja, Producto} from './catalogo.models';
import {
  claveDe, deClave, efectivo, estadoHorario, FILTROS_VACIOS, filtrosAQuery, LineaPedido, MSG_GENERAL, norm, porRelevancia, tramosDePrecio, waHref
} from './catalogo.util';

type Estado = 'cargando' | 'listo' | 'no-disponible' | 'error';
/** Productos que la página de catálogo agrega con cada «Ver más productos». */
const TANDA = 24;
/** Lo que el catálogo cuenta para las estadísticas del negocio (sin datos de quien visita). */
export type Evento = 'VISITA' | 'PRODUCTO' | 'PEDIDO' | 'WHATSAPP';

/**
 * Estado del catálogo público de un negocio. Se crea con la página (providers del shell) y muere con
 * ella. El pedido y los favoritos viven solo en el navegador del visitante (localStorage por negocio):
 * no hay cuentas ni pedidos en el servidor.
 */
@Injectable()
export class CatalogoStore {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly estado = signal<Estado>('cargando');
  /** El error fue de la red (sin conexión), no del servidor: cambia lo que se le pide al visitante. */
  readonly sinConexion = signal(false);
  readonly data = signal<CatalogoPublico | null>(null);
  readonly pedido = signal<Record<string, number>>({});
  readonly favoritos = signal<ReadonlySet<number>>(new Set());
  readonly hoja = signal<Hoja | null>(null);
  readonly aviso = signal('');
  readonly filtros = signal<Filtros>(FILTROS_VACIOS);
  readonly animarCarrito = signal(0);
  private avisoTimer?: ReturnType<typeof setTimeout>;
  /** Lo que deshace el cambio del pedido que anuncia el aviso (agregar o vaciar); se va con el aviso. */
  private readonly revertir = signal<(() => void) | null>(null);
  readonly deshacible = computed(() => !!this.revertir());

  constructor() {
    const reloj = setInterval(() => this.ahora.set(new Date()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  readonly negocio = computed(() => this.data()!.negocio);
  readonly precios = computed(() => this.negocio().mostrarPrecios);
  readonly pedidos = computed(() => this.negocio().pedidosWhatsapp);
  readonly whatsapps = computed(() => this.data()?.whatsapps ?? []);
  readonly hayWhatsapp = computed(() => this.whatsapps().length > 0);
  readonly base = computed(() => `/c/${this.negocio().slug}-${this.negocio().publicHash}`);
  readonly productos = computed(() => this.data()?.productos ?? []);
  readonly porId = computed(() => new Map(this.productos().map(p => [p.id, p])));
  readonly categorias = computed(() => (this.data()?.categorias ?? [])
    .filter(c => this.productos().some(p => p.categoriaId === c.id)));
  readonly franja = computed(() => {
    const f = this.data()?.franja;
    const cat = f && this.categorias().find(c => c.id === f.categoriaId);
    return f && cat ? {...f, categoria: cat} : null;
  });
  readonly enOferta = computed(() => this.productos().filter(p => p.ofertaVigente && p.disponible));
  /** Cuántos productos tiene cada categoría (id de categoría -> cantidad). */
  readonly conteo = computed(() => {
    const m = new Map<number, number>();
    for (const p of this.productos()) m.set(p.categoriaId, (m.get(p.categoriaId) ?? 0) + 1);
    return m;
  });

  /** Cambia solo cada minuto: "abierto ahora" se actualiza sin recargar la página. */
  private readonly ahora = signal(new Date());
  readonly horarioAhora = computed(() => {
    const d = this.data();
    return d ? estadoHorario(d.horario, d.zonaHoraria, this.ahora()) : null;
  });

  /** Una línea por producto y presentación ("12" o "12|Media libra"). */
  readonly lineas = computed<LineaPedido[]>(() => Object.entries(this.pedido())
    .map(([clave, cantidad]) => ({clave, producto: deClave(clave, this.porId())!, cantidad}))
    .filter(l => l.producto));
  readonly unidades = computed(() => this.lineas().reduce((s, l) => s + l.cantidad, 0));
  readonly total = computed(() => this.lineas().reduce((s, l) => s + efectivo(l.producto) * l.cantidad, 0));

  /** El link se resuelve por el hash (lo que va después del último guion); el slug es solo legible. */
  cargar(publicId: string): void {
    const hash = publicId.split('-').pop() ?? '';
    this.estado.set('cargando');
    this.http.get<CatalogoPublico>(`/public/catalogos/${encodeURIComponent(hash)}`).subscribe({
      next: data => {
        this.data.set(data);
        this.leerNavegador();
        this.estado.set('listo');
        this.registrar('VISITA');
        // Slug viejo o mal escrito: se corrige la URL sin romper el link (en producción también responde el backend).
        const correcto = `${data.negocio.slug}-${data.negocio.publicHash}`;
        if (publicId !== correcto) {
          const url = this.router.url.replace(`/c/${publicId}`, `/c/${correcto}`);
          void this.router.navigateByUrl(url, {replaceUrl: true});
        }
      },
      error: (e: unknown) => {
        const status = e instanceof HttpErrorResponse ? e.status : -1;
        this.sinConexion.set(status === 0);
        this.estado.set(status === 404 ? 'no-disponible' : 'error');
      }
    });
  }

  // ---------- Pedido ----------

  cantidad(clave: string): number {
    return this.pedido()[clave] ?? 0;
  }

  setCantidad(clave: string, n: number): void {
    const next = {...this.pedido()};
    if (n > 0) next[clave] = Math.min(n, 99); else delete next[clave];
    this.pedido.set(next);
    this.guardar('pedido', next);
  }

  /** {@code p} puede venir en otra presentación (conPresentacion): cada una es su propia línea. */
  agregar(p: Producto, n: number): void {
    const clave = claveDe(p);
    this.setCantidad(clave, this.cantidad(clave) + n);
    this.animarCarrito.update(v => v + 1);
    // Un nombre de 120 letras no puede llenar media pantalla durante el aviso.
    const nombre = p.nombre.length > 48 ? `${p.nombre.slice(0, 46).trimEnd()}…` : p.nombre;
    this.avisar(`Agregaste ${n} × ${nombre}${p.variante ? ` (${p.variante})` : ''}`,
      () => this.setCantidad(clave, this.cantidad(clave) - n));
  }

  /** Deshacer devuelve lo que había sin borrar lo que se haya agregado después. */
  vaciar(): void {
    const antes = this.pedido();
    this.pedido.set({});
    this.guardar('pedido', {});
    this.avisar('Pedido vaciado', () => {
      for (const [clave, n] of Object.entries(antes)) this.setCantidad(clave, this.cantidad(clave) + n);
    });
  }

  // ---------- Favoritos ----------

  esFavorito(id: number): boolean {
    return this.favoritos().has(id);
  }

  toggleFavorito(id: number): void {
    const next = new Set(this.favoritos());
    const on = !next.has(id);
    if (on) next.add(id); else next.delete(id);
    this.favoritos.set(next);
    this.guardar('favoritos', [...next]);
    if (!next.size && this.filtros().favs) this.filtros.update(f => ({...f, favs: false}));
    this.avisar(on ? 'Guardado en tus favoritos' : 'Quitado de tus favoritos');
  }

  // ---------- WhatsApp ----------

  /** Con un número abre WhatsApp directo; con varios, la hoja para elegir a cuál escribir. */
  escribir(mensaje = MSG_GENERAL): void {
    const numeros = this.whatsapps();
    if (numeros.length === 1) {
      this.registrar('WHATSAPP');
      window.open(waHref(numeros[0].numero, mensaje), '_blank', 'noopener');
    } else if (numeros.length > 1) {
      this.hoja.set({tipo: 'whatsapp', mensaje});
    }
  }

  hrefWhatsapp(mensaje = MSG_GENERAL): string {
    const n = this.whatsapps()[0]?.numero;
    return n ? waHref(n, mensaje) : '#';
  }

  // ---------- Filtros de la página de catálogo ----------

  /** Precio por tramos en los filtros (hasta, entre, desde), calculados con los precios de este catálogo. */
  readonly tramos = computed(() => this.precios() ? tramosDePrecio(this.productos().map(efectivo)) : []);

  /** Cuántos filtros hay puestos (el orden y la búsqueda no cuentan). */
  readonly activos = computed(() => {
    const f = this.filtros();
    return (f.col ? 1 : 0) + f.cats.length + +f.promo + +f.mas + +f.disp + +f.favs + (f.min || f.max ? 1 : 0);
  });

  readonly resultados = computed(() => {
    const f = this.filtros(), q = norm(f.q), precios = this.precios();
    const col = this.data()?.colecciones.find(c => c.id === f.col);
    const cats = new Map(this.categorias().map(c => [c.id, c.nombre]));
    const L = this.productos().filter(p =>
      (!f.cats.length || f.cats.includes(p.categoriaId))
      && (!f.promo || (precios && !!p.ofertaVigente)) && (!f.mas || p.destacado) && (!f.disp || p.disponible)
      && (!f.favs || this.favoritos().has(p.id)) && (!col || col.productos.includes(p.id))
      && (!q || norm(`${p.nombre} ${p.presentacion ?? ''} ${p.presentaciones.map(v => v.nombre).join(' ')} ${p.descripcion ?? ''} ${cats.get(p.categoriaId) ?? ''}`).includes(q))
      && (!precios || ((!f.min || efectivo(p) >= f.min) && (!f.max || efectivo(p) <= f.max))));
    if (f.orden === 'menor') return L.sort((a, b) => efectivo(a) - efectivo(b));
    if (f.orden === 'mayor') return L.sort((a, b) => efectivo(b) - efectivo(a));
    if (f.orden === 'az') return L.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return porRelevancia(L);
  });

  /**
   * Lo que llega en un link viejo o copiado de otro celular: sin categorías ni colecciones que ya no están ni
   * «Mis favoritos» sin favoritos en este navegador; si no, el visitante vería «Ningún producto» sin saber por qué.
   */
  validos(f: Filtros): Filtros {
    const cats = new Set(this.categorias().map(c => c.id)), cols = new Set(this.data()?.colecciones.map(c => c.id));
    return {...f, cats: f.cats.filter(id => cats.has(id)), col: cols.has(f.col) ? f.col : 0, favs: f.favs && this.favoritos().size > 0};
  }

  /** Cambia filtros y los deja en la URL (replaceUrl: escribir en el buscador no llena el historial). */
  filtrar(cambio: Partial<Filtros>): void {
    this.filtros.update(f => ({...f, ...cambio}));
    void this.router.navigate([this.base(), 'catalogo'], {queryParams: filtrosAQuery(this.filtros()), replaceUrl: true});
  }

  /**
   * Pastillas de la página de catálogo: todo, solo favoritos o una sola categoría. Cada una reemplaza lo que se
   * estaba viendo (categorías, favoritos y colección); tocar otra vez la que está puesta vuelve a todo.
   */
  ver(alcance: 'todo' | 'favs' | number): void {
    const f = this.filtros();
    const otra = typeof alcance === 'number' && !(f.cats.length === 1 && f.cats[0] === alcance);
    this.filtrar({cats: otra ? [alcance] : [], favs: alcance === 'favs' && !f.favs, col: 0});
  }

  /** La página de catálogo dibuja los resultados por tandas; con otros filtros vuelve a la primera. */
  private readonly claveFiltros = computed(() => JSON.stringify(this.filtros()));
  private readonly limite = linkedSignal({source: this.claveFiltros, computation: () => TANDA});
  readonly visibles = computed(() => this.resultados().slice(0, this.limite()));

  verMas(): void {
    this.limite.update(n => n + TANDA);
  }

  /** "Busca salchichón, queso, …" con los primeros productos. */
  /** El mismo corte del CSS del catálogo (960 px). */
  private readonly ancho = escritorio(960);
  /** En computador, ejemplos del catálogo; en el celular, «Busca un producto», que se lee completo (los ejemplos se cortaban). */
  readonly pistaBusqueda = computed(() => this.ancho() ? `Busca ${[...new Set(porRelevancia(this.productos())
    .map(p => p.nombre.split(' ')[0].toLowerCase()))].slice(0, 4).join(', ')}…` : 'Busca un producto');

  // ---------- Avisos y compartir ----------

  avisar(mensaje: string, deshacer: (() => void) | null = null): void {
    this.aviso.set(mensaje);
    this.revertir.set(deshacer);
    clearTimeout(this.avisoTimer);
    // Con «Deshacer» el aviso dura más: tiene que alcanzar a tocarse.
    this.avisoTimer = setTimeout(() => this.callar(), deshacer ? 6000 : 2800);
  }

  deshacer(): void {
    const revertir = this.revertir();
    this.callar();
    revertir?.();
  }

  /** Quita el aviso (y su «Deshacer») antes de tiempo. */
  callar(): void {
    clearTimeout(this.avisoTimer);
    this.aviso.set('');
    this.revertir.set(null);
  }

  /** El catálogo, o un producto: su link abre la hoja del producto y en WhatsApp sale con su foto y precio. */
  async compartir(p?: Producto): Promise<void> {
    const url = location.origin + this.base() + (p ? `/catalogo?p=${p.id}` : '');
    const title = p ? `${p.nombre} · ${this.negocio().nombre}` : this.negocio().nombre;
    if (navigator.share) {
      try {
        await navigator.share({title, url});
        return;
      } catch (e) {
        if ((e as DOMException | null)?.name === 'AbortError') return; // El visitante cerró el diálogo de compartir.
      }
    }
    // Sin compartir del sistema, o si falló: se copia. En el navegador de WhatsApp a veces tampoco se puede.
    try {
      await navigator.clipboard.writeText(url);
      this.avisar('Link copiado');
    } catch {
      this.avisar('No pudimos copiar el link. Cópialo desde el menú del navegador.');
    }
  }

  // ---------- Navegador ----------

  private clave(k: string): string {
    return `ec-${k}-${this.negocio().publicHash}`;
  }

  // ---------- Estadísticas ----------

  /**
   * Avisa al backend para las estadísticas del dueño. Visita y producto cuentan una vez por sesión
   * del navegador (recargar no infla); pedido y WhatsApp, cada vez. Con una sesión del panel abierta
   * en este navegador no cuenta: es el dueño o alguien probando, no un cliente.
   */
  registrar(tipo: Evento, productoId?: number): void {
    const hash = this.data()?.negocio.publicHash;
    if (!hash) return;
    try {
      if (localStorage.getItem('ac-sesion')) return;
      if (tipo === 'VISITA' || tipo === 'PRODUCTO') {
        const clave = `ac-ev-${hash}-${tipo}-${productoId ?? ''}`;
        if (sessionStorage.getItem(clave)) return;
        sessionStorage.setItem(clave, '1');
      }
    } catch {
      // Sin almacenamiento se cuenta igual.
    }
    // keepalive: el aviso sale aunque el clic abra WhatsApp y el navegador deje la página.
    void fetch(`/api/public/catalogos/${encodeURIComponent(hash)}/eventos`, {
      method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({tipo, productoId: productoId ?? null})
    }).catch(() => undefined);
  }

  private guardar(k: string, v: unknown): void {
    try {
      localStorage.setItem(this.clave(k), JSON.stringify(v));
    } catch {
      // Sin almacenamiento (modo privado) dura mientras la página esté abierta.
    }
  }

  private leerNavegador(): void {
    const leer = <T>(k: string, vacio: T): T => {
      try {
        return JSON.parse(localStorage.getItem(this.clave(k)) ?? 'null') ?? vacio;
      } catch {
        return vacio;
      }
    };
    // Los productos (o presentaciones) que ya no están disponibles salen del pedido al cargar.
    const pedido: Record<string, number> = {};
    for (const [clave, n] of Object.entries(leer<Record<string, number>>('pedido', {}))) {
      if (deClave(clave, this.porId())?.disponible && n > 0) pedido[clave] = Math.min(n, 99);
    }
    this.pedido.set(pedido);
    // Un valor dañado en el navegador no puede dejar el catálogo sin abrir (antes rompía la carga para siempre).
    const favoritos = leer<unknown>('favoritos', []);
    this.favoritos.set(new Set((Array.isArray(favoritos) ? favoritos : []).filter(id => this.porId().has(id))));
  }
}
