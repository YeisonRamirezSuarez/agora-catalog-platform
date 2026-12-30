import {afterEach, describe, expect, it, vi} from 'vitest';

import {prepararFoto, tamanos, version} from './foto';

const KB = 1024;
const archivo = (kb: number, nombre = 'salchichon.png'): File => new File([new Uint8Array(kb * KB)], nombre, {type: 'image/png'});

function abrir(decode: () => Promise<void>, ancho = 0, alto = 0): void {
  vi.stubGlobal('Image', class { src = ''; naturalWidth = ancho; naturalHeight = alto; decode = decode; });
  vi.stubGlobal('URL', {createObjectURL: () => 'blob:foto', revokeObjectURL: () => undefined});
}

/** jsdom no abre ni dibuja fotos: aquí la foto mide `ancho` × `alto` y el JPG que sale pesa `kb`. */
function navegador(ancho: number, alto: number, ...kb: number[]): {medidas: number[]} {
  const visto = {medidas: [] as number[]};
  abrir(async () => undefined, ancho, alto);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({fillRect: () => undefined, drawImage: () => undefined} as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, listo: BlobCallback, tipo?: string) {
    visto.medidas = [this.width, this.height];
    listo(new Blob([new Uint8Array((kb.length > 1 ? kb.shift()! : kb[0]) * KB)], {type: tipo}));
  });
  return visto;
}

describe('prepararFoto', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('achica toda foto de celular al tamaño que se usa, aunque pese menos de 5 MB', async () => {
    const visto = navegador(3000, 4000, 400);
    const lista = await prepararFoto(archivo(4000), 1600);
    expect(visto.medidas).toEqual([1200, 1600]);
    expect(lista.size).toBe(400 * KB);
    expect([lista.name, lista.type]).toEqual(['salchichon.jpg', 'image/jpeg']);
  });

  it('una foto que ya es liviana sale tal cual, sin perder calidad', async () => {
    navegador(1000, 1000, 180);
    const original = archivo(150);
    expect(await prepararFoto(original, 1600)).toBe(original);
  });

  it('una liviana pero más grande que lo que se usa también se achica: el servidor no abre enteras las de más de 4000 px', async () => {
    const visto = navegador(6000, 3000, 180);
    expect((await prepararFoto(archivo(150), 4000)).size).toBe(180 * KB);
    expect(visto.medidas).toEqual([4000, 2000]);
  });

  it('baja la calidad hasta que quepa en 5 MB', async () => {
    navegador(4000, 4000, 7000, 4500);
    expect((await prepararFoto(archivo(9000), 4000)).size).toBe(4500 * KB);
  });

  it('si el navegador no la puede abrir, la revisa el servidor, y si pasa de 5 MB avisa', async () => {
    abrir(async () => { throw new Error('formato'); });
    const original = archivo(300);
    expect(await prepararFoto(original, 1600)).toBe(original);
    await expect(prepararFoto(archivo(6000), 1600)).rejects.toThrow('No pudimos abrir la foto');
  });
});

describe('tamaños de una foto', () => {
  it('pide cada foto en el tamaño que se ve', () => {
    expect(version('/api/uploads/1/logo/a.jpg', 200)).toBe('/api/uploads/1/logo/a-200.jpg');
    // Lo mismo que adelanta el backend (PaginaPublicaIntegrationTest): si cambia un solo lado, la portada se baja dos veces.
    expect(tamanos('/api/uploads/1/portada/a.jpg')).toBe('/api/uploads/1/portada/a-1200.jpg 1200w, '
      + '/api/uploads/1/portada/a-2000.jpg 2000w, /api/uploads/1/portada/a.jpg 3200w');
  });

  it('una foto recién elegida, que aún no está en el servidor, se ve tal cual', () => {
    expect(version('blob:http://localhost/1f0e', 1200)).toBe('blob:http://localhost/1f0e');
  });
});
