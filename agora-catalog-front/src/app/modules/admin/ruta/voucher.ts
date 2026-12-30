import {Negocio} from '@app/core/services/negocio.service';
import {cop} from '../admin.service';
import {abrevUnidad, cantidad, fechaHora, numeroPedido, Pedido, productosDe} from './ruta.service';

/** Medidas en píxeles de la imagen: 1080 de ancho se lee bien en el chat del celular. */
const ANCHO = 1080, BORDE = 44, X = 108, R = ANCHO - X, CENTRO = ANCHO / 2;
/** WhatsApp reduce las imágenes muy altas hasta que no se leen: pasado este alto de renglones, sigue en otra. */
const ALTO_RENGLONES = 1500;

const TINTA = '#1C1814', SUAVE = '#6B6259', PAPEL = '#FFFDF9', FONDO = '#E9E1D4', LINEA = '#CFC4B2', ORO = '#E0A43A';
// La letra de título trae números de altura dispareja y el canvas no deja cambiarlos: solo va en el nombre del negocio.
const TITULO = '"Playfair Display", Georgia, serif', TEXTO = 'Onest, system-ui, sans-serif';

/** Un pedazo del voucher: lo que mide de alto y cómo se dibuja desde esa altura. */
interface Bloque {
  alto: number;
  dibujar(y: number): void;
}

/** Reparte los renglones en imágenes, en orden; un producto nunca se parte en dos. */
export function paginas<T extends {alto: number}>(bloques: T[], max: number): T[][] {
  const r: T[][] = [[]];
  let alto = 0;
  for (const b of bloques) {
    if (alto && alto + b.alto > max) { r.push([]); alto = 0; }
    r[r.length - 1].push(b);
    alto += b.alto;
  }
  return r;
}

/** El comprobante como imagen (o varias, si el pedido es largo), para compartir en un chat. */
export async function voucher(p: Pedido, negocio: Pick<Negocio, 'nombre' | 'logoUrl'>): Promise<File[]> {
  const [logo] = await Promise.all([
    negocio.logoUrl ? aTiempo(imagen(negocio.logoUrl)) : null,
    ...[`600 60px ${TITULO}`, `400 32px ${TEXTO}`, `600 32px ${TEXTO}`].map(f => aTiempo(document.fonts.load(f)))
  ]);
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;

  const fuente = (peso: number, tam: number, familia = TEXTO) => c.font = `${peso} ${tam}px ${familia}`;
  /** Un texto en los renglones que necesite. */
  const texto = (t: string, o: {peso?: number; tam: number; familia?: string; color?: string; ancho?: number; x?: number; centrado?: boolean; abajo?: number}): Bloque => {
    const alto = Math.round(o.tam * 1.3);
    fuente(o.peso ?? 400, o.tam, o.familia);
    const renglones = partir(c, t, o.ancho ?? R - X);
    return {
      alto: renglones.length * alto + (o.abajo ?? 0),
      dibujar: y => {
        fuente(o.peso ?? 400, o.tam, o.familia);
        c.fillStyle = o.color ?? TINTA;
        c.textAlign = o.centrado ? 'center' : 'left';
        renglones.forEach((r, i) => c.fillText(r, o.centrado ? CENTRO : o.x ?? X, y + i * alto + o.tam));
      }
    };
  };
  const derecha = (t: string, y: number, peso: number, tam: number, color = TINTA) => {
    fuente(peso, tam);
    c.fillStyle = color;
    c.textAlign = 'right';
    c.fillText(t, R, y + tam);
  };
  const corte = (y: number) => {
    c.strokeStyle = LINEA;
    c.lineWidth = 3;
    c.setLineDash([14, 12]);
    c.beginPath(); c.moveTo(X - 12, y); c.lineTo(R + 12, y); c.stroke();
    c.setLineDash([]);
  };

  const nombre = texto(negocio.nombre, {peso: 600, tam: 60, familia: TITULO, color: '#FFFFFF', centrado: true});
  const altoLogo = logo ? 150 : 0;
  const altoCabeza = 48 + altoLogo + nombre.alto + 100;
  const tienda = texto(p.tiendaNombre, {peso: 600, tam: 46});
  const altoDatos = 190 + tienda.alto;

  const renglones = productosDe(p).map((g): Bloque => {
    const titulo = texto(g.nombre, {peso: 600, tam: 36});
    const lineas = g.items.map(i => {
      const etiqueta = i.etiqueta ?? i.presentacion;
      return {
        subtotal: cop(i.subtotal),
        t: texto(`${cantidad(i.cantidad)} ${abrevUnidad(i.unidadVenta, i.presentacion)}${etiqueta ? ' · ' + etiqueta : ''} × ${cop(i.precioUnitario)}`,
          {tam: 31, color: SUAVE, ancho: R - X - 210, abajo: 8})
      };
    });
    return {
      alto: titulo.alto + lineas.reduce((s, l) => s + l.t.alto, 0) + 28,
      dibujar: y => {
        titulo.dibujar(y);
        y += titulo.alto + 4;
        for (const l of lineas) {
          l.t.dibujar(y);
          derecha(l.subtotal, y - 3, 600, 34); // misma línea base que el detalle
          y += l.t.alto;
        }
      }
    };
  });

  const notas = p.notas ? texto('Notas: ' + p.notas, {tam: 30, abajo: 24}) : null;
  const aviso = texto('Este comprobante no es una factura de venta.', {tam: 26, color: SUAVE, centrado: true});
  const grupos = paginas(renglones, ALTO_RENGLONES);
  const archivos: File[] = [];

  for (const [n, grupo] of grupos.entries()) {
    const ultima = n === grupos.length - 1;
    const altoPie = (ultima ? 150 + (notas?.alto ?? 0) : 70) + aviso.alto + 60;
    const alto = BORDE * 2 + altoCabeza + altoDatos + 36 + grupo.reduce((s, b) => s + b.alto, 0) + altoPie;
    canvas.width = ANCHO;
    canvas.height = alto;
    c.fillStyle = FONDO;
    c.fillRect(0, 0, ANCHO, alto);

    // El papel, con la sombra de estar sobre la mesa y el borde de abajo rasgado.
    const izq = BORDE, der = ANCHO - BORDE, pie = alto - BORDE;
    c.save();
    c.shadowColor = 'rgba(60, 40, 10, .28)';
    c.shadowBlur = 30;
    c.shadowOffsetY = 12;
    c.fillStyle = PAPEL;
    c.beginPath();
    c.moveTo(izq, BORDE + 30);
    c.arcTo(izq, BORDE, der, BORDE, 30);
    c.arcTo(der, BORDE, der, pie, 30);
    c.lineTo(der, pie);
    const dientes = 31, paso = (der - izq) / dientes;
    for (let i = 0; i < dientes; i++) {
      c.lineTo(der - (i + .5) * paso, pie - 16);
      c.lineTo(der - (i + 1) * paso, pie);
    }
    c.closePath();
    c.fill();
    c.restore();

    // Cabeza de tinta con el negocio.
    c.fillStyle = TINTA;
    c.beginPath();
    c.moveTo(izq, BORDE + altoCabeza);
    c.lineTo(izq, BORDE + 30);
    c.arcTo(izq, BORDE, der, BORDE, 30);
    c.arcTo(der, BORDE, der, pie, 30);
    c.lineTo(der, BORDE + altoCabeza);
    c.closePath();
    c.fill();
    let y = BORDE + 48;
    if (logo) {
      c.save();
      c.beginPath(); c.arc(CENTRO, y + 60, 60, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF'; c.fill(); c.clip();
      const k = 120 / Math.max(logo.width, logo.height), w = logo.width * k, h = logo.height * k;
      c.drawImage(logo, CENTRO - w / 2, y + 60 - h / 2, w, h);
      c.restore();
      y += altoLogo;
    }
    nombre.dibujar(y);
    y += nombre.alto + 12;
    c.fillStyle = ORO;
    c.fillRect(CENTRO - 36, y, 72, 3);
    texto('Comprobante de entrega', {tam: 30, color: '#D8CEBF', centrado: true}).dibujar(y + 16);

    // Número, fecha y tienda; a los lados, las muescas de tiquete.
    y = BORDE + altoCabeza + 36;
    texto(numeroPedido(p.numero) + (p.editadoAt ? ' · corregido' : ''), {peso: 600, tam: 34}).dibujar(y);
    derecha(fechaHora(p.createdAt), y + 2, 400, 30, SUAVE);
    y += 72;
    texto('Entregado a', {tam: 28, color: SUAVE}).dibujar(y);
    if (grupos.length > 1) derecha(`Parte ${n + 1} de ${grupos.length}`, y, 600, 28);
    tienda.dibujar(y + 38);
    y = BORDE + altoCabeza + altoDatos;
    corte(y);
    c.fillStyle = FONDO;
    c.beginPath(); c.arc(izq, y, 20, -Math.PI / 2, Math.PI / 2); c.fill();
    c.beginPath(); c.arc(der, y, 20, Math.PI / 2, Math.PI * 1.5); c.fill();

    y += 36;
    for (const b of grupo) { b.dibujar(y); y += b.alto; }
    corte(y);
    y += 30;
    if (ultima) {
      texto('Total', {peso: 600, tam: 38}).dibujar(y + 26);
      derecha(cop(p.total), y, 600, 72);
      y += 120;
      if (notas) { notas.dibujar(y); y += notas.alto; }
    } else {
      y += 10;
    }
    aviso.dibujar(y + 12);

    const blob = await new Promise<Blob | null>(listo => canvas.toBlob(listo, 'image/png'));
    if (!blob) throw new Error('No se pudo crear la imagen');
    const parte = grupos.length > 1 ? `-${n + 1}` : '';
    archivos.push(new File([blob], `comprobante-${String(p.numero).padStart(4, '0')}${parte}.png`, {type: 'image/png'}));
  }
  return archivos;
}

/** Con mala señal no se espera más de 2 segundos: el voucher sale con las letras del celular, o sin el logo. */
function aTiempo<T>(carga: Promise<T>): Promise<T | null> {
  return Promise.race([carga.catch(() => null), new Promise<null>(listo => setTimeout(() => listo(null), 2000))]);
}

/** El logo, o null si no carga: el voucher sale sin él. */
function imagen(url: string): Promise<HTMLImageElement | null> {
  return new Promise(listo => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => listo(img);
    img.onerror = () => listo(null);
    img.src = url;
  });
}

/** Parte un texto en renglones que quepan en `ancho`; una palabra más larga que el renglón se corta. */
function partir(c: CanvasRenderingContext2D, t: string, ancho: number): string[] {
  const renglones: string[] = [];
  let actual = '';
  for (let palabra of t.split(/\s+/).filter(Boolean)) {
    const junto = actual ? actual + ' ' + palabra : palabra;
    if (c.measureText(junto).width <= ancho) { actual = junto; continue; }
    if (actual) renglones.push(actual);
    while (c.measureText(palabra).width > ancho) {
      let n = palabra.length - 1;
      while (n > 1 && c.measureText(palabra.slice(0, n)).width > ancho) n--;
      renglones.push(palabra.slice(0, n));
      palabra = palabra.slice(n);
    }
    actual = palabra;
  }
  return actual ? [...renglones, actual] : renglones;
}
