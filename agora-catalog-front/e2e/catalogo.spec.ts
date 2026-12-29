import {expect, test} from '@playwright/test';

import {CATALOGO, HASH, sinDesbordeHorizontal, sinWhatsapp} from './ayudas';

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
});
