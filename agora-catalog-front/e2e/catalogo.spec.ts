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

  test('mover el filtro de precio no sube la página', async ({page, isMobile}) => {
    test.skip(isMobile, 'en el celular los filtros van en una hoja');
    await page.goto(CATALOGO + '/catalogo');
    const rango = page.getByLabel('Precio máximo');
    // Sin catálogo pintado la página no alcanza a bajar y el control queda fuera de la pantalla.
    await expect(rango).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);
    const antes = await page.evaluate(() => window.scrollY);
    expect(antes, 'la página bajó antes de mover el filtro').toBeGreaterThan(0);
    const b = (await rango.boundingBox())!;
    await page.mouse.move(b.x + b.width - 6, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, {steps: 8});
    await page.mouse.up();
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
