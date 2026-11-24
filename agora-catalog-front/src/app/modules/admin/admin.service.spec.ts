import {fotoPorCategoria} from './admin.service';

describe('fotoPorCategoria', () => {
  it('prefiere la foto de un producto disponible y salta los que no tienen', () => {
    const p = (categoriaId: number, imagenThumbUrl: string | null, disponible = true) => ({categoriaId, imagenThumbUrl, disponible});
    const fotos = fotoPorCategoria([p(1, 'agotado', false), p(1, null), p(1, 'bueno'), p(2, 'solo', false), p(3, null)]);
    expect([...fotos].sort()).toEqual([[1, 'bueno'], [2, 'solo']]);
  });
});
