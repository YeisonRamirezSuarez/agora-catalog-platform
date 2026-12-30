import {paginas, voucher} from './voucher';

describe('paginas del voucher', () => {
  const b = (alto: number) => ({alto});

  it('un pedido corto va en una imagen', () => expect(paginas([b(40), b(60)], 100)).toEqual([[b(40), b(60)]]));

  it('uno largo se reparte en orden, sin partir un producto ni dejar una imagen vacía', () => {
    expect(paginas([b(60), b(50), b(50), b(130), b(10)], 100)).toEqual([[b(60)], [b(50), b(50)], [b(130)], [b(10)]]);
    expect(paginas([b(130)], 100)).toEqual([[b(130)]]);
  });
});

describe('voucher', () => {

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('con mala señal sale igual, sin esperar las letras ni el logo que no bajan', async () => {
    vi.useFakeTimers();
    const pincel = new Proxy({}, {get: (_, k) => k === 'measureText' ? () => ({width: 10}) : () => undefined, set: () => true});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pincel as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(listo => listo(new Blob(['voucher'], {type: 'image/png'})));
    const load = vi.fn().mockRejectedValueOnce(new Error('A network error occurred.')).mockReturnValue(new Promise(() => undefined));
    Object.defineProperty(document, 'fonts', {configurable: true, value: {load}});
    vi.stubGlobal('Image', class { src = ''; });

    const listo = vi.fn();
    void voucher({
      id: 7, numero: 2, carroId: 1, carroNombre: 'Carro 1', carroEliminado: false, tiendaNombre: 'Miguel', formaPago: 'CONTADO', total: 9500,
      estado: 'CONFIRMADO', notas: null, usuarioNombre: null, createdAt: '2026-12-30T18:25:00Z', editadoAt: null, items: []
    }, {nombre: 'Salsamentaria Javier', logoUrl: '/api/uploads/1/logo.jpg'}).then(listo);
    await vi.advanceTimersByTimeAsync(2000);
    expect(listo).toHaveBeenCalledOnce();
    expect(listo.mock.calls[0][0]).toHaveLength(1);
  });
});
