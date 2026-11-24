import {filas, relleno, tamanos} from './mosaico.component';

describe('Mosaico', () => {

  it('con cinco o más cuadros no deja huecos en las cuatro columnas', () => {
    for (let n = 5; n <= 24; n++) {
      const puestos = tamanos(n).reduce((t, x) => t + (x === 'grande' ? 4 : x === 'ancho' ? 2 : 1), 0);
      expect([n, puestos % 4, tamanos(n).filter(x => x === 'grande').length]).toEqual([n, 0, 1]);
    }
    expect(tamanos(3)).toEqual(['', '', '']);
  });

  it('el cuadro de agregar llena la última fila, y si queda solo la fila es baja', () => {
    expect([relleno(11, 4), relleno(10, 4), relleno(0, 3)]).toEqual([1, 2, 3]);
    expect([filas(0, 3), filas(4, 3)]).toEqual(['none', 'none']);
    expect(filas(6, 3)).toContain('repeat(2,');
  });
});
