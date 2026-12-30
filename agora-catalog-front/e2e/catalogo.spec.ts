import {expect, Page, test} from '@playwright/test';

import type {CatalogoPublico} from '../src/app/modules/catalogo/catalogo.models';
import {CATALOGO, HASH, sinDesbordeHorizontal, sinWhatsapp} from './ayudas';

/** La respuesta del catálogo de Javier, para cambiarle datos en la prueba (un negocio nuevo, la API caída...). */
const API = (u: URL) => u.pathname === `/api/public/catalogos/${HASH}`;

/** Responde el catálogo real con algunos datos cambiados. */
async function conCatalogo(page: Page, cambiar: (c: CatalogoPublico) => CatalogoPublico): Promise<void> {
  await page.route(API, async route => {
    const respuesta = await route.fetch();
    await route.fulfill({response: respuesta, json: cambiar(await respuesta.json())});
  });
}

/** El catálogo público como lo usa un cliente. */
test.describe('catálogo público', () => {
  test.beforeEach(async ({page}) => {
    await sinWhatsapp(page);
    await page.goto(CATALOGO + '/catalogo');
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  });

  test('nada se sale de los lados en inicio, catálogo y contacto', async ({page}) => {
    for (const ruta of ['', '/catalogo', '/contacto']) {
      await page.goto(CATALOGO + ruta);
      await expect(page.locator('.cat-root .store')).toBeVisible();
      await sinDesbordeHorizontal(page);
    }
  });

  test('el pedido sale por WhatsApp al número de los pedidos, con el mensaje armado', async ({page}) => {
    await page.goto(CATALOGO + '/catalogo');
    await page.locator('.add').first().click();
    await page.locator('.cart-btn').click();

    // Javier tiene dos números: el pedido va al primero sin preguntar, abre WhatsApp en una pestaña nueva y cuenta
    // para las estadísticas.
    const evento = page.waitForRequest(r => r.url().endsWith(`/api/public/catalogos/${HASH}/eventos`) && r.postData()!.includes('PEDIDO'));
    const pestana = page.context().waitForEvent('page');
    await page.getByRole('button', {name: 'Enviar pedido por WhatsApp'}).click();
    await evento;
    const wa = await pestana;
    await wa.waitForURL(/wa\.me/);
    const href = decodeURIComponent(wa.url());
    expect(href).toContain('https://wa.me/573163218276?text=');
    expect(href).toContain('Hola, quiero hacer este pedido');
    await wa.close();
  });

  test('atrás cierra la hoja sin cambiar de página', async ({page}) => {
    await page.goto(CATALOGO + '/catalogo');
    await page.locator('.pc-hit').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${CATALOGO}/catalogo$`));
  });

  test('en el inicio los favoritos van antes que los planes y una categoría abre el catálogo filtrado', async ({page, isMobile}) => {
    await page.goto(CATALOGO);
    const favoritos = page.getByRole('region', {name: 'Nuestros favoritos'});
    await expect(favoritos.getByRole('article').first()).toBeVisible();
    // Ahí todos son los más vendidos: la etiqueta no dice nada.
    await expect(favoritos.getByText('Más vendido')).toHaveCount(0);
    expect((await page.locator('#fv-h').boundingBox())!.y).toBeLessThan((await page.locator('#pl-h').boundingBox())!.y);
    await expect(page.getByRole('contentinfo').getByRole('button', {name: 'Compartir catálogo'})).toBeVisible();
    await page.getByRole('navigation', {name: isMobile ? 'Categorías' : 'Compra por categoría'}).getByRole('link').first().click();
    await expect(page).toHaveURL(/\/catalogo\?cat=\d+$/);
  });

  test('elegir un tramo de precio no sube la página', async ({page, isMobile}) => {
    test.skip(isMobile, 'en el celular los filtros van en una hoja');
    await page.goto(CATALOGO + '/catalogo');
    const tramo = page.getByRole('complementary', {name: 'Filtros'}).getByRole('group', {name: 'Precio'}).getByRole('button').first();
    // Sin catálogo pintado la página no alcanza a bajar.
    await expect(tramo).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);
    const antes = await page.evaluate(() => window.scrollY);
    expect(antes, 'la página bajó antes de elegir el tramo').toBeGreaterThan(0);
    await tramo.click();
    await expect(tramo).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/max=/);
    expect(Math.abs(await page.evaluate(() => window.scrollY) - antes)).toBeLessThan(40);
  });

  test('el link de un producto abre su hoja y se puede compartir', async ({page, request}) => {
    const catalogo = await (await request.get(`/api/public/catalogos/${HASH}`)).json();
    const producto = catalogo.productos[0];
    await page.goto(`${CATALOGO}/catalogo?p=${producto.id}`);
    const hoja = page.getByRole('dialog', {name: producto.nombre});
    await expect(hoja.getByRole('heading', {name: producto.nombre})).toBeVisible();
    await expect(hoja.getByRole('button', {name: 'Compartir', exact: true})).toBeVisible();

    // La vista previa de WhatsApp de ese link (la arma el backend).
    const html = await (await request.get(`${CATALOGO}/catalogo?p=${producto.id}`)).text();
    expect(html).toContain(`<meta property="og:title" content="${producto.nombre} · Salsamentaria Javier">`);
  });

  test('la visita cuenta para las estadísticas una sola vez por sesión', async ({page}) => {
    const visitas: string[] = [];
    page.on('request', r => { if (r.url().endsWith('/eventos') && r.postData()?.includes('VISITA')) visitas.push(r.url()); });
    await page.goto(CATALOGO);
    await expect(page.locator('.cat-root .store')).toBeVisible();
    await page.reload();
    await expect(page.locator('.cat-root .store')).toBeVisible();
    await page.waitForTimeout(500);
    expect(visitas).toHaveLength(1);
  });

  test('un negocio que recién empieza, sin productos, invita a escribir en vez de mostrar estantes vacíos', async ({page}) => {
    await conCatalogo(page, c => ({...c, productos: [], categorias: [], colecciones: [], franja: null}));
    await page.goto(CATALOGO);
    await expect(page.getByText('Estamos preparando el catálogo')).toBeVisible();
    await expect(page.getByRole('region', {name: 'Nuestros favoritos'})).toHaveCount(0);
    await expect(page.getByRole('link', {name: 'Explorar el catálogo'})).toHaveCount(0);
    await page.goto(CATALOGO + '/catalogo');
    await expect(page.getByText('Estamos preparando el catálogo')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Quitar filtros'})).toHaveCount(0);
    await expect(page.getByRole('search')).toHaveCount(0);
    // Javier tiene dos números: primero se elige a cuál escribir.
    await page.getByRole('button', {name: 'Escribir por WhatsApp'}).click();
    await expect(page.getByRole('dialog', {name: 'Elegir número de WhatsApp'})).toBeVisible();
  });

  test('si el catálogo no responde lo dice y se puede reintentar', async ({page}) => {
    await page.route(API, r => r.fulfill({status: 503}));
    await page.goto(CATALOGO);
    await expect(page.getByRole('heading', {name: 'No pudimos cargar el catálogo'})).toBeVisible();
    await expect(page.getByText('El catálogo no respondió')).toBeVisible();
    await page.unroute(API);
    await page.getByRole('button', {name: 'Intentar de nuevo'}).click();
    await expect(page.locator('.cat-root .store')).toBeVisible();
  });

  test('sin conexión lo dice y el catálogo carga solo cuando vuelve la señal', async ({page}) => {
    await page.route(API, r => r.abort('internetdisconnected'));
    await page.goto(CATALOGO);
    await expect(page.getByText('Revisa tu conexión a internet')).toBeVisible();
    await page.unroute(API);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.locator('.cat-root .store')).toBeVisible();
  });

  test('un link viejo, con una categoría o un producto que ya no están, igual muestra el catálogo', async ({page}) => {
    await page.goto(`${CATALOGO}/catalogo?cat=999999&p=999999`);
    await expect(page.locator('#toast')).toContainText('Ese producto no está disponible por ahora');
    await expect(page.getByRole('article').first()).toBeVisible();
    await expect(page.getByRole('button', {name: 'Quitar filtros'})).toHaveCount(0);
  });

  test('sin resultados: quitar los filtros conserva lo escrito, y la búsqueda se borra aparte', async ({page}) => {
    await page.goto(`${CATALOGO}/catalogo?q=zzz&max=5000`);
    await expect(page.getByText('No encontramos «zzz»')).toBeVisible();
    await page.getByRole('button', {name: 'Quitar filtros'}).click();
    await expect(page).toHaveURL(/\/catalogo\?q=zzz$/);
    // Javier tiene dos números: primero se elige a cuál escribir.
    await page.getByRole('button', {name: 'Preguntar por WhatsApp'}).click();
    await expect(page.getByRole('dialog', {name: 'Elegir número de WhatsApp'}).getByRole('link').first()).toHaveAttribute('href', /zzz/);
    await page.getByRole('button', {name: 'Cerrar'}).click();
    await page.getByRole('button', {name: 'Borrar la búsqueda'}).click();
    await expect(page.getByRole('article').first()).toBeVisible();
    await expect(page.getByRole('searchbox', {name: 'Buscar productos'})).toBeFocused();
  });

  test('«Pide en tres pasos» cabe en su celda y Mi pedido abre sin el aviso encima', async ({page}) => {
    // Con un producto queda libre el resto de la fila: en el celular, una sola celda.
    await conCatalogo(page, c => ({...c, productos: c.productos.filter(p => p.disponible && !p.presentaciones.length).slice(0, 1)}));
    await page.goto(CATALOGO + '/catalogo');
    const pasos = page.getByRole('complementary', {name: 'Cómo pedir'});
    await expect(pasos).toBeVisible();
    expect(await pasos.evaluate(e => e.scrollWidth - e.clientWidth), 'el contenido se sale de la tarjeta').toBeLessThanOrEqual(0);
    await page.locator('.add').first().click();
    await expect(page.locator('#toast')).toHaveClass(/show/);
    await pasos.getByRole('button', {name: 'Ver mi pedido'}).click();
    await expect(page.getByRole('dialog', {name: 'Mi pedido'})).toBeVisible();
    await expect(page.locator('#toast')).not.toHaveClass(/show/);
  });

  test('Mi pedido: sin dirección lo dice junto al campo, y un doble toque abre WhatsApp una sola vez', async ({page}) => {
    await conCatalogo(page, c => ({...c, negocio: {...c.negocio, domicilioActivo: true, domicilioMinimo: null}}));
    await page.goto(CATALOGO + '/catalogo');
    await page.locator('.add').first().click();
    await page.locator('.cart-btn').click();
    const enviar = page.getByRole('button', {name: 'Enviar pedido por WhatsApp'});
    await enviar.click();
    const direccion = page.getByRole('textbox', {name: 'Dirección para el domicilio'});
    const error = page.getByText('Escribe la dirección para el domicilio.');
    await expect(direccion).toBeFocused();
    await expect(direccion).toHaveAttribute('aria-invalid', 'true');
    await expect(error).toBeVisible();
    await expect(page.locator('#toast'), 'el aviso de «Agregaste…» no tapa el error').not.toHaveClass(/show/);
    await direccion.fill('Calle 10 # 5-20');
    await expect(error).toHaveCount(0);

    const pestanas: Page[] = [];
    page.context().on('page', p => pestanas.push(p));
    await enviar.dblclick();
    await expect.poll(() => pestanas.length).toBe(1);
    await page.waitForTimeout(800);
    expect(pestanas, 'WhatsApp se abrió más de una vez').toHaveLength(1);
  });
});
