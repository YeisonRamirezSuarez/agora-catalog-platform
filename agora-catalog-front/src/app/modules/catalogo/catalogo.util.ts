import {Categoria, Filtros, Horario, Negocio, Presentacion, Producto, UnidadVenta} from './catalogo.models';

export const UNIDADES: Record<UnidadVenta, string> = {
  UNIDAD: 'unidad', LIBRA: 'libra', KILO: 'kilo', GRAMOS: 'gramos', PAQUETE: 'paquete', CAJA: 'caja'
};

/** Pesos colombianos sin decimales: 12500 -> "$12.500". */
export const cop = (n: number): string => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const plural = (n: number, palabra: string): string => `${n} ${palabra}${n === 1 ? '' : 's'}`;

/** Para buscar sin tildes ni mayúsculas. */
export const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const CONECTORES = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'con', 'para', 'y', 'en']);

/**
 * Lo que se escribe en un buscador, palabra por palabra: sin conectores («salsa de ajo») y sin el plural («chorizos»
 * también encuentra «Chorizo»). Quedan al menos tres letras: «tres» no puede volverse «tr».
 */
export function palabras(busqueda: string): string[] {
  const todas = norm(busqueda).split(/\s+/).filter(Boolean), utiles = todas.filter(w => !CONECTORES.has(w));
  return (utiles.length ? utiles : todas).map(w => w.replace(/^(.{3,}?)(?:es|s)$/, '$1'));
}

/** El texto tiene todas las palabras, en cualquier orden. */
export const contiene = (texto: string, buscadas: string[]): boolean => {
  const t = norm(texto);
  return buscadas.every(w => t.includes(w));
};

/** 573163218276 -> "+57 316 321 8276". */
export const phone = (n: string): string => n.replace(/^(\d{2})(\d{3})(\d{3})(\d+)$/, '+$1 $2 $3 $4');

/** El dueño parte las líneas de los titulares con Enter. */
export const lineas = (s: string | null | undefined): string[] => (s ?? '').split('\n');

/** La foto en un tamaño más liviano (lado mayor en px): el backend la crea la primera vez que alguien la pide. */
export const version = (url: string, lado: 200 | 400 | 1200 | 2000): string => url.replace(/\.jpg$/, `-${lado}.jpg`);

/** srcset de una foto a todo el ancho. PaginaPublicaService adelanta la portada con este mismo texto: van iguales. */
export const tamanos = (url: string): string => `${version(url, 1200)} 1200w, ${version(url, 2000)} 2000w, ${url} 3200w`;

export const MSG_GENERAL = 'Hola, vi su catálogo y quiero hacer un pedido.';
export const msgProducto = (p: Producto): string =>
  `Hola, vi en su catálogo: ${p.nombre}${p.presentacion ? ` (${p.presentacion})` : ''}. ¿Lo tiene disponible?`;
export const waHref = (numero: string, mensaje = MSG_GENERAL): string =>
  `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;

/** Precio que paga el visitante: el de oferta si está vigente. */
export const efectivo = (p: Producto): number => p.precioFinal ?? p.precio ?? 0;

/** Orden "Más relevantes": disponibles primero, luego destacados y ofertas, sin perder el orden del negocio. */
export function porRelevancia(lista: Producto[]): Producto[] {
  const peso = (p: Producto) => (p.disponible ? 0 : 4) + (p.destacado ? 0 : 1) + (p.ofertaVigente ? 0 : 1);
  return lista.map((p, i) => [p, i] as const).sort((a, b) => peso(a[0]) - peso(b[0]) || a[1] - b[1]).map(x => x[0]);
}

/** El producto visto en otra de sus presentaciones: su nombre y sus precios reemplazan a los de la principal. */
export const conPresentacion = (p: Producto, v: Presentacion): Producto => ({
  ...p, presentacion: v.nombre, precio: v.precio, precioOferta: v.precioOferta, precioFinal: v.precioFinal,
  ofertaVigente: v.ofertaVigente, descuento: v.descuento, variante: v.nombre
});

/** Clave del producto en el pedido: "12", o "12|Media libra" en otra presentación. */
export const claveDe = (p: Producto): string => p.variante ? `${p.id}|${p.variante}` : String(p.id);

/** La clave del pedido de vuelta al producto (en su presentación); null si ya no existe. */
export function deClave(clave: string, porId: Map<number, Producto>): Producto | null {
  const corte = clave.indexOf('|'), p = porId.get(+(corte < 0 ? clave : clave.slice(0, corte)));
  if (!p || corte < 0) return p ?? null;
  const v = p.presentaciones.find(x => x.nombre === clave.slice(corte + 1));
  return v ? conPresentacion(p, v) : null;
}

export interface LineaPedido {
  clave: string;
  producto: Producto;
  cantidad: number;
}

/**
 * Mensaje de WhatsApp del pedido; sin precios visibles no lleva montos. {@code envio}: sin él, no hay
 * línea de domicilio (recoge en la tienda o el negocio no configuró domicilio); null, el negocio
 * confirma el costo; 0, gratis.
 */
export function mensajePedido(lineasPedido: Omit<LineaPedido, 'clave'>[], precios: boolean,
                              datos: {nombre?: string; entrega?: string; envio?: number | null} = {}): string {
  const total = lineasPedido.reduce((s, l) => s + efectivo(l.producto) * l.cantidad, 0);
  const {nombre, entrega, envio} = datos, conEnvio = precios && envio !== undefined;
  return [
    'Hola, quiero hacer este pedido:',
    ...lineasPedido.map(({producto: p, cantidad: n}) =>
      `• ${n} × ${p.nombre}${p.presentacion ? ` (${p.presentacion})` : ''}${precios ? `: ${cop(efectivo(p) * n)}` : ''}`),
    conEnvio && envio !== null ? `Subtotal: ${cop(total)}` : '',
    conEnvio ? `Domicilio: ${envio === null ? 'por confirmar' : envio ? cop(envio) : 'gratis'}` : '',
    precios ? `Total: ${cop(total + (envio ?? 0))}` : '',
    nombre ? `Nombre: ${nombre}` : '',
    entrega ? `Entrega: ${entrega}` : ''
  ].filter(Boolean).join('\n');
}

/** Costo del domicilio para este subtotal: null si lo confirma el negocio, 0 si es gratis. */
export function costoDomicilio(n: Negocio, subtotal: number): number | null {
  return n.domicilioGratisDesde && subtotal >= n.domicilioGratisDesde ? 0 : n.domicilioCosto;
}

/** "Domicilio $3.000 · gratis desde $50.000 · pedido mínimo $20.000" para la sección de contacto. */
export function resumenDomicilio(n: Negocio, precios: boolean): string {
  if (!n.domicilioActivo || !precios) return '';
  const t = [
    n.domicilioCosto === null ? '' : n.domicilioCosto ? `domicilio ${cop(n.domicilioCosto)}` : 'domicilio gratis',
    n.domicilioCosto && n.domicilioGratisDesde ? `gratis desde ${cop(n.domicilioGratisDesde)}` : '',
    n.domicilioMinimo ? `pedido mínimo ${cop(n.domicilioMinimo)}` : ''
  ].filter(Boolean).join(' · ');
  return t && t[0].toUpperCase() + t.slice(1);
}

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** "07:00" -> "7:00 a. m."; "19:30" -> "7:30 p. m." */
export function hora(hhmm: string): string {
  const [h, m] = hhmm.split(':');
  return `${+h % 12 || 12}:${m} ${+h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Día (1 = lunes) y "HH:mm" de este momento en la zona del negocio. */
function enZona(ahora: Date, zona: string): {dia: number; hhmm: string} {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US',
    {timeZone: zona, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
    .formatToParts(ahora).map(x => [x.type, x.value]));
  return {dia: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p['weekday']) + 1, hhmm: `${p['hour']}:${p['minute']}`};
}

/** Abierto ("cierra 7:00 p. m.") o cerrado ("abre mañana 7:00 a. m."); null si el negocio no puso horario. */
export function estadoHorario(semana: Horario[], zona: string, ahora: Date): {abierto: boolean; texto: string} | null {
  if (!semana.length) return null;
  const {dia, hhmm} = enZona(ahora, zona);
  const hoy = semana.find(h => h.dia === dia);
  if (hoy && hoy.abre <= hhmm && hhmm < hoy.cierra) return {abierto: true, texto: `cierra ${hora(hoy.cierra)}`};
  // El próximo día que abre; i = 7 es el mismo día de la semana que viene.
  for (let i = 0; i <= 7; i++) {
    const d = (dia - 1 + i) % 7 + 1, h = semana.find(x => x.dia === d);
    if (h && (i > 0 || hhmm < h.abre)) {
      return {abierto: false, texto: `abre ${i === 0 ? 'hoy' : i === 1 ? 'mañana' : 'el ' + DIAS[d - 1]} ${hora(h.abre)}`};
    }
  }
  return null;
}

/** "Lunes a sábado: 7:00 a. m. – 7:00 p. m.", juntando los días seguidos con el mismo horario. */
export function resumenHorario(semana: Horario[]): string[] {
  const grupos: {desde: number; hasta: number; h: Horario}[] = [];
  for (const h of [...semana].sort((a, b) => a.dia - b.dia)) {
    const g = grupos.at(-1);
    if (g && g.hasta === h.dia - 1 && g.h.abre === h.abre && g.h.cierra === h.cierra) g.hasta = h.dia;
    else grupos.push({desde: h.dia, hasta: h.dia, h});
  }
  return grupos.map(({desde, hasta, h}) => {
    const dias = desde === hasta ? DIAS[desde - 1] : `${DIAS[desde - 1]} ${hasta - desde === 1 ? 'y' : 'a'} ${DIAS[hasta - 1]}`;
    return `${dias[0].toUpperCase()}${dias.slice(1)}: ${hora(h.abre)} – ${hora(h.cierra)}`;
  });
}

/** Formas de ordenar la página de catálogo, con el texto que ve el cliente. */
export const ORDENES: {valor: Filtros['orden']; texto: string}[] = [
  {valor: 'rel', texto: 'Más relevantes'}, {valor: 'menor', texto: 'Menor precio'},
  {valor: 'mayor', texto: 'Mayor precio'}, {valor: 'az', texto: 'Nombre de la A a la Z'}
];

/** Un número redondo cercano (1; 1,5; 2; 3 o 5 por potencia de 10), para que los cortes de precio se lean solos. */
const redondo = (x: number): number => {
  const m = 10 ** Math.floor(Math.log10(x));
  return [1, 1.5, 2, 3, 5, 10].reduce((a, b) => Math.abs(b * m - x) < Math.abs(a * m - x) ? b : a) * m;
};

/** Tramos de precio por tercios del catálogo, con cortes redondos; 0 es «sin límite». Pocos precios o todos iguales: ninguno. */
export function tramosDePrecio(precios: number[]): {min: number; max: number}[] {
  const ps = precios.filter(v => v > 0).sort((a, b) => a - b);
  if (ps.length < 6) return [];
  const cortes = [...new Set([redondo(ps[Math.floor(ps.length / 3)]), redondo(ps[Math.floor(ps.length * 2 / 3)])])]
    .filter(c => c > ps[0] && c < ps[ps.length - 1]);
  return cortes.length ? [0, ...cortes].map((min, i) => ({min, max: cortes[i] ?? 0})) : [];
}

export const textoPrecio = (min: number, max: number): string =>
  min && max ? `${cop(min)} a ${cop(max)}` : max ? `Hasta ${cop(max)}` : `Desde ${cop(min)}`;

/**
 * Categorías de los filtros: las primeras `cuantas` en el orden del panel (más las elegidas, que no se esconden),
 * todas de la A a la Z, o las que coinciden con la búsqueda.
 */
export function categoriasVisibles(cats: Categoria[], o: {q: string; todas: boolean; cuantas: number; elegidas: number[]}): Categoria[] {
  const q = palabras(o.q), az = (a: Categoria, b: Categoria) => a.nombre.localeCompare(b.nombre, 'es');
  if (q.length) return cats.filter(c => contiene(c.nombre, q)).sort(az);
  if (o.todas) return [...cats].sort(az);
  return cats.filter((c, i) => i < o.cuantas || o.elegidas.includes(c.id));
}

export const FILTROS_VACIOS: Filtros = {
  cats: [], promo: false, mas: false, disp: false, favs: false, col: 0, q: '', min: 0, max: 0, orden: 'rel', lista: false
};

/** ?cat=1,3&promo=1&q=queso&orden=menor -> Filtros */
export function leerFiltros(q: Record<string, string | undefined>): Filtros {
  const orden = q['orden'];
  // Un link editado a mano no deja precios negativos, con decimales ni infinitos.
  const precio = (v?: string) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return {
    cats: (q['cat'] ?? '').split(',').filter(Boolean).map(Number).filter(n => n > 0),
    promo: q['promo'] === '1', mas: q['mas'] === '1', disp: q['disp'] === '1', favs: q['fav'] === '1',
    col: Number(q['col']) || 0, q: q['q'] ?? '', min: precio(q['min']), max: precio(q['max']),
    orden: orden === 'menor' || orden === 'mayor' || orden === 'az' ? orden : 'rel',
    lista: q['vista'] === 'lista'
  };
}

/** Filtros -> query params (solo los que tienen valor, para que el link sea corto). */
export function filtrosAQuery(f: Filtros): Record<string, string> {
  const q: Record<string, string> = {};
  if (f.cats.length) q['cat'] = f.cats.join(',');
  if (f.promo) q['promo'] = '1';
  if (f.mas) q['mas'] = '1';
  if (f.disp) q['disp'] = '1';
  if (f.favs) q['fav'] = '1';
  if (f.col) q['col'] = String(f.col);
  if (f.q) q['q'] = f.q;
  if (f.min) q['min'] = String(f.min);
  if (f.max) q['max'] = String(f.max);
  if (f.orden !== 'rel') q['orden'] = f.orden;
  if (f.lista) q['vista'] = 'lista';
  return q;
}
