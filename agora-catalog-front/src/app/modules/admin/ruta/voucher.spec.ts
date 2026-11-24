import {paginas} from './voucher';

describe('paginas del voucher', () => {
  const b = (alto: number) => ({alto});

  it('un pedido corto va en una imagen', () => expect(paginas([b(40), b(60)], 100)).toEqual([[b(40), b(60)]]));

  it('uno largo se reparte en orden, sin partir un producto ni dejar una imagen vacía', () => {
    expect(paginas([b(60), b(50), b(50), b(130), b(10)], 100)).toEqual([[b(60)], [b(50), b(50)], [b(130)], [b(10)]]);
    expect(paginas([b(130)], 100)).toEqual([[b(130)]]);
  });
});
