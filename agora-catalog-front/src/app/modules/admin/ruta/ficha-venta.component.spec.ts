import {etiquetas, familias} from './ficha-venta.component';
import {StockItem} from './ruta.service';

const s = (codigo: string, nombre: string, presentacion: string | null) => ({codigo, nombre, presentacion, unidadVenta: 'LIBRA'}) as StockItem;

describe('Ficha de venta', () => {

  it('junta los productos del mismo nombre y distingue por código las presentaciones iguales', () => {
    const items = [s('A', 'Queso', 'Bloque'), s('B', 'Jamón', null), s('C', 'queso ', null), s('D', 'Queso', null)];
    const [queso, jamon] = familias(items);
    expect([queso.length, jamon.length]).toEqual([3, 1]);
    expect(etiquetas(queso)).toEqual(['Bloque', expect.stringMatching(/^Por .+ · C$/), expect.stringMatching(/^Por .+ · D$/)]);
  });
});
