import {Tablero} from './ruta.service';
import {callesDelDia} from './tablero-rutas.component';

describe('Calles del día', () => {

  it('reparte los pedidos por ruta, la que sigue en curso primero y los sueltos al final', () => {
    const ruta = (id: number, cerradaAt: string | null) => ({id, carroNombre: 'Carro ' + id, cerradaAt});
    const calles = callesDelDia({
      rutas: [ruta(1, '2026-11-23T12:00:00'), ruta(2, null)],
      pedidosDia: [{id: 13, rutaId: null}, {id: 12, rutaId: 1}, {id: 11, rutaId: 2}, {id: 10, rutaId: 2}]
    } as unknown as Tablero);
    expect(calles.map(c => [c.id, c.pedidos.map(p => p.id)])).toEqual([[2, [10, 11]], [1, [12]], [0, [13]]]);
  });
});
