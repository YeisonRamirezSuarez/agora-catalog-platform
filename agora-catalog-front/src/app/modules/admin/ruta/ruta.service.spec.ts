import {enlaceWhatsapp, ItemPedido, Pedido, textoComprobante} from './ruta.service';

describe('textoComprobante', () => {

  const item = (i: Partial<ItemPedido>): ItemPedido => ({
    productoId: 1, productoNombre: 'Queso costeño', presentacion: null, etiqueta: null, unidadVenta: 'LIBRA',
    cantidad: 1, precioSugerido: 1000, precioUnitario: 1000, subtotal: 1000, ...i
  });
  const pedido = (items: ItemPedido[], otros: Partial<Pedido> = {}): Pedido => ({
    id: 1, numero: 12, carroId: 1, carroNombre: 'Carro 1', carroEliminado: false, tiendaNombre: 'Don Pedro', formaPago: 'CONTADO',
    total: 5000, estado: 'CONFIRMADO', notas: null, usuarioNombre: null, createdAt: '2026-11-23T15:00:00Z', editadoAt: null, items, ...otros
  });
  const texto = (p: Pedido) => textoComprobante(p, 'Mi negocio', n => '$' + n);

  it('junta el mismo producto y distingue cada presentación, también la principal', () => {
    expect(texto(pedido([
      item({etiqueta: 'Libra', cantidad: 1.5, subtotal: 1500}),
      item({productoId: 3, productoNombre: 'Jamón', unidadVenta: 'UNIDAD', cantidad: 2, subtotal: 2000}),
      item({productoId: 2, etiqueta: 'Media libra', presentacion: 'Media libra'})
    ]))).toContain([
      '*Queso costeño*', '• Libra: 1,5 lb × $1000 = *$1500*', '• Media libra: 1 und × $1000 = *$1000*', '',
      '*Jamón*', '• 2 und × $1000 = *$2000*', '──────────', '*TOTAL: $5000*'
    ].join('\n'));
  });

  it('un nombre con signos de formato no daña las negrillas', () => {
    const t = texto(pedido([item({productoNombre: 'Queso *doble* crema'})], {tiendaNombre: ' La *14* '}));
    expect(t).toContain('*Queso doble crema*');
    expect(t).toContain('Tienda: *La 14*');
  });

  it('un pedido viejo sin etiqueta usa la presentación y dice si se corrigió', () => {
    const t = texto(pedido([item({presentacion: 'Bloque'})], {editadoAt: '2026-11-23T16:00:00Z', notas: 'Paga el viernes'}));
    expect(t).toContain('• Bloque: 1 und');
    expect(t).toContain('N° 0012 (corregido)');
    expect(t).toMatch(/Notas: Paga el viernes$/);
  });
});

describe('enlaceWhatsapp', () => {

  it('sin texto solo abre el chat de ese número', () => expect(enlaceWhatsapp('', '300 123 4567')).toBe('https://wa.me/573001234567'));

  it('sin número lleva el texto y WhatsApp deja escoger el contacto', () => expect(enlaceWhatsapp('Hola a todos', '')).toBe('https://wa.me/?text=Hola%20a%20todos'));
});
