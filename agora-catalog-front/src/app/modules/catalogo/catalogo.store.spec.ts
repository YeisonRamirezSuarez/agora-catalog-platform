import {TestBed} from '@angular/core/testing';
import {Router} from '@angular/router';
import {vi} from 'vitest';

import {commonTestProviders} from 'src/testing/test-providers';
import {CatalogoPublico, Producto} from './catalogo.models';
import {CatalogoStore} from './catalogo.store';
import {conPresentacion, FILTROS_VACIOS} from './catalogo.util';

describe('CatalogoStore.registrar', () => {
  let store: CatalogoStore;
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    fetchSpy = vi.fn().mockResolvedValue(new Response(null, {status: 204}));
    vi.stubGlobal('fetch', fetchSpy);
    TestBed.configureTestingModule({providers: [...commonTestProviders, CatalogoStore]});
    store = TestBed.inject(CatalogoStore);
    store.data.set({negocio: {publicHash: 'x7k2m9ab'}} as unknown as CatalogoPublico);
  });

  afterEach(() => vi.unstubAllGlobals());

  const cuerpos = () => fetchSpy.mock.calls.map(c => JSON.parse((c[1] as RequestInit).body as string));

  it('cuenta la visita y cada producto una sola vez por sesión', () => {
    store.registrar('VISITA');
    store.registrar('VISITA');
    store.registrar('PRODUCTO', 5);
    store.registrar('PRODUCTO', 5);
    store.registrar('PRODUCTO', 6);
    expect(cuerpos()).toEqual([{tipo: 'VISITA', productoId: null}, {tipo: 'PRODUCTO', productoId: 5}, {tipo: 'PRODUCTO', productoId: 6}]);
    expect(fetchSpy.mock.calls[0][0]).toBe('/api/public/catalogos/x7k2m9ab/eventos');
  });

  it('cuenta cada pedido y cada clic a WhatsApp', () => {
    store.registrar('PEDIDO');
    store.registrar('PEDIDO');
    store.registrar('WHATSAPP');
    expect(cuerpos().map(c => c.tipo)).toEqual(['PEDIDO', 'PEDIDO', 'WHATSAPP']);
  });

  it('no cuenta nada con una sesión del panel abierta en el navegador', () => {
    localStorage.setItem('ac-sesion', '{}');
    store.registrar('VISITA');
    store.registrar('PEDIDO');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('CatalogoStore: pedido con otras presentaciones', () => {
  const queso = {
    id: 1, nombre: 'Queso', presentacion: 'Libra', unidadVenta: 'LIBRA', precio: 18000, precioFinal: 18000, disponible: true,
    presentaciones: [{nombre: 'Media libra', precio: 9500, precioFinal: 9000, ofertaVigente: true}]
  } as Producto;
  let store: CatalogoStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({providers: [...commonTestProviders, CatalogoStore]});
    store = TestBed.inject(CatalogoStore);
    store.data.set({negocio: {publicHash: 'p1'}, productos: [queso]} as unknown as CatalogoPublico);
  });

  it('cada presentación es su propia línea, con su precio, y vuelve del navegador', () => {
    store.agregar(queso, 1);
    store.agregar(conPresentacion(queso, queso.presentaciones[0]), 2);
    const lineas = () => store.lineas().map(l => [l.clave, l.producto.presentacion, l.cantidad]);
    expect(lineas()).toEqual([['1', 'Libra', 1], ['1|Media libra', 'Media libra', 2]]);
    expect(store.total()).toBe(18000 + 2 * 9000);

    // Una presentación que el negocio quitó sale del pedido al volver.
    localStorage.setItem('ec-pedido-p1', JSON.stringify({'1': 1, '1|Media libra': 2, '1|Kilo': 3}));
    store['leerNavegador']();
    expect(lineas()).toEqual([['1', 'Libra', 1], ['1|Media libra', 'Media libra', 2]]);
  });
});

describe('CatalogoStore: pastillas y tandas de la página de catálogo', () => {
  const producto = (id: number, categoriaId: number) =>
    ({id, nombre: `P${id}`, categoriaId, disponible: true, presentaciones: [], precioFinal: 1000}) as unknown as Producto;
  let store: CatalogoStore;

  beforeEach(() => {
    TestBed.configureTestingModule({providers: [...commonTestProviders, CatalogoStore]});
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    store = TestBed.inject(CatalogoStore);
    store.data.set({
      negocio: {slug: 'javier', publicHash: 'h1', mostrarPrecios: true}, colecciones: [],
      categorias: [{id: 1, nombre: 'Carnes'}, {id: 2, nombre: 'Lácteos'}],
      productos: Array.from({length: 30}, (_, i) => producto(i + 1, i < 20 ? 1 : 2))
    } as unknown as CatalogoPublico);
  });

  it('cuenta los productos de cada categoría', () => {
    expect([store.conteo().get(1), store.conteo().get(2)]).toEqual([20, 10]);
  });

  it('una pastilla deja ver una sola categoría, los favoritos o todo', () => {
    const viendo = () => [store.filtros().cats, store.filtros().favs, store.filtros().col];
    store.filtrar({cats: [1, 2], col: 7});
    store.ver(2);
    expect(viendo()).toEqual([[2], false, 0]);
    store.ver(2);
    expect(viendo()).toEqual([[], false, 0]);
    store.ver('favs');
    expect(viendo()).toEqual([[], true, 0]);
    store.ver(1);
    expect(viendo()).toEqual([[1], false, 0]);
    store.ver('favs');
    store.ver('favs');
    expect(viendo()).toEqual([[], false, 0]);
    store.filtrar({cats: [2], favs: true});
    store.ver('todo');
    expect(viendo()).toEqual([[], false, 0]);
  });

  it('dibuja los resultados por tandas y otro filtro vuelve a la primera', () => {
    expect(store.visibles().length).toBe(24);
    store.verMas();
    expect(store.visibles().length).toBe(30);
    // Los mismos filtros otra vez (la URL vuelve a emitir) no hacen perder lo que ya se mostró.
    store.filtros.set({...store.filtros()});
    expect(store.visibles().length).toBe(30);
    store.ver(1);
    expect(store.visibles().length).toBe(20);
    store.ver('todo');
    expect(store.visibles().length).toBe(24);
  });

  it('un link viejo no filtra por categorías, colecciones ni favoritos que ya no están', () => {
    const f = store.validos({...FILTROS_VACIOS, cats: [1, 99], col: 7, favs: true});
    expect([f.cats, f.col, f.favs]).toEqual([[1], 0, false]);
    store.toggleFavorito(3);
    expect(store.validos({...FILTROS_VACIOS, favs: true}).favs).toBe(true);
  });

  it('un valor dañado en el navegador no impide abrir el catálogo', () => {
    localStorage.setItem('ec-favoritos-h1', '{"3":true}');
    localStorage.setItem('ec-pedido-h1', '"texto"');
    store['leerNavegador']();
    expect([store.favoritos().size, store.lineas().length]).toEqual([0, 0]);
  });
});

describe('CatalogoStore: aviso con «Deshacer»', () => {
  const producto = (id: number) =>
    ({id, nombre: `P${id}`, disponible: true, presentaciones: [], precioFinal: 1000}) as unknown as Producto;
  let store: CatalogoStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({providers: [...commonTestProviders, CatalogoStore]});
    store = TestBed.inject(CatalogoStore);
    store.data.set({negocio: {publicHash: 'u1'}, productos: [producto(1), producto(2)]} as unknown as CatalogoPublico);
  });

  afterEach(() => vi.useRealTimers());

  it('deshace solo lo último que se agregó', () => {
    store.agregar(producto(1), 2);
    store.agregar(producto(1), 3);
    expect([store.aviso(), store.deshacible()]).toEqual(['Agregaste 3 × P1', true]);
    store.deshacer();
    expect(store.pedido()).toEqual({'1': 2});
    expect(JSON.parse(localStorage.getItem('ec-pedido-u1')!)).toEqual({'1': 2});
    expect([store.aviso(), store.deshacible()]).toEqual(['', false]);
  });

  it('vaciar se deshace sin perder lo que se agregó después', () => {
    store.agregar(producto(1), 2);
    store.vaciar();
    expect([store.aviso(), store.pedido()]).toEqual(['Pedido vaciado', {}]);
    store.setCantidad('2', 1);
    store.deshacer();
    expect(store.pedido()).toEqual({'1': 2, '2': 1});
  });

  it('el «Deshacer» se va con el aviso o con otro aviso', () => {
    vi.useFakeTimers();
    store.agregar(producto(1), 1);
    vi.advanceTimersByTime(5900);
    expect(store.deshacible()).toBe(true);
    vi.advanceTimersByTime(200);
    expect([store.aviso(), store.deshacible()]).toEqual(['', false]);

    store.agregar(producto(2), 1);
    store.toggleFavorito(2);
    expect(store.deshacible()).toBe(false);
    store.deshacer();
    expect(store.pedido()).toEqual({'1': 1, '2': 1});
  });
});
