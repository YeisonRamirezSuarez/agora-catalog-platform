import {jornada, marcasDia, radioGrada} from './agora-dia.component';
import {repisas, StockItem, Tablero} from './ruta.service';

const pedido = (hora: string, carroNombre: string, total: number, estado: 'CONFIRMADO' | 'ANULADO' = 'CONFIRMADO') =>
  ({id: 1, numero: 1, tiendaNombre: 'Tienda', carroNombre, total, estado, createdAt: `2026-11-23T${hora}:00`, rutaId: null});

describe('Ágora del día', () => {

  it('pone cada pedido en la grada de su carro y a su hora', () => {
    const t = {
      fecha: '2026-11-23', vendido: 30000, pedidos: 2, productos: [],
      rutas: [{carroNombre: 'Norte'}, {carroNombre: 'Sur'}],
      pedidosDia: [pedido('06:00', 'Norte', 30000), pedido('12:00', 'Sur', 0, 'ANULADO')]
    } as unknown as Tablero;
    const [a, b] = marcasDia(t);
    expect([Math.round(a.x), Math.round(a.y), a.r]).toEqual([200 - radioGrada(0, 2), 206, 11]);
    expect([Math.round(b.x), Math.round(b.y), b.r]).toEqual([200, 206 - radioGrada(1, 2), 5]);
    expect(b.anulado).toBe(true);
  });

  it('la jornada se estira si se vende antes de las 6 o después de las 18', () => {
    expect(jornada([])).toEqual([6, 18]);
    expect(jornada([pedido('05:10', 'N', 1), pedido('20:30', 'N', 1)])).toEqual([5, 21]);
  });
});

describe('Repisas', () => {

  it('agrupa por categoría en el orden en que llega y deja al final lo que no tiene', () => {
    const s = (categoriaId?: number, categoria?: string) => ({categoriaId, categoria}) as StockItem;
    expect(repisas([s(2, 'Quesos'), s(1, 'Carnes'), s(2, 'Quesos'), s()]).map(r => [r.nombre, r.items.length]))
      .toEqual([['Quesos', 2], ['Carnes', 1], ['Otros', 1]]);
  });
});
