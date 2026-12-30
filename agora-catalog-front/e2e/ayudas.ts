import {expect, Locator, Page} from '@playwright/test';
import path from 'node:path';

/** Negocio de la semilla (db/seed/R__semilla_local.sql) y su administrador de prueba. */
export const HASH = 'x7k2m9ab';
export const CATALOGO = '/c/salsamentaria-javier-x7k2m9ab';
export const ADMIN = {email: 'javier@agora.local', password: 'Agora123*'};
export const FOTO = path.join(__dirname, 'fixtures', 'foto.jpg');

/** WhatsApp nunca se abre de verdad: se responde una página vacía y la prueba mira el link. */
export async function sinWhatsapp(page: Page): Promise<void> {
  for (const url of ['https://wa.me/**', 'https://api.whatsapp.com/**']) {
    await page.context().route(url, r => r.fulfill({body: 'whatsapp', contentType: 'text/plain'}));
  }
}

export async function entrarAlPanel(page: Page, cuenta = ADMIN): Promise<void> {
  await page.goto('/login');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await page.getByLabel('Correo').fill(cuenta.email);
  await page.getByLabel('Contraseña', {exact: true}).fill(cuenta.password);
  await page.getByRole('button', {name: 'Ingresar'}).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

/** Nada se sale de los lados de la pantalla. */
export async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const [ancho, vista] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(ancho, 'ancho de la página').toBeLessThanOrEqual(vista);
}

/** Va a una opción del menú: en computador está en la banda; en celular, todas están en «Más» (o «Abrir menú»). */
export async function irEnElPanel(page: Page, opcion: string): Promise<void> {
  await (await menuDelPanel(page)).getByRole('link', {name: opcion, exact: true}).click();
}

/** El menú con todos los enlaces, abriéndolo si es el de celular. */
export async function menuDelPanel(page: Page): Promise<Locator> {
  const mas = page.getByRole('button', {name: /^(Más|Abrir menú)$/}).filter({visible: true});
  const banda = page.getByRole('navigation', {name: 'Menú', exact: true}).filter({visible: true});
  await expect(mas.or(banda).first()).toBeVisible();
  if (!await mas.count()) return banda;
  await mas.click();
  return page.getByRole('navigation', {name: 'Menú completo'});
}

/** La app guardada en la pantalla de inicio de un iPhone: Chrome no cumple esas condiciones de CSS, así que se dan por cumplidas. */
export async function comoAppDeIphone(page: Page): Promise<void> {
  await page.route('**/*.css', async r => {
    const res = await r.fetch();
    const css = (await res.text()).replace(/\(-webkit-touch-callout:\s*none\)/g, '(display:block)').replace(/\(display-mode:\s*standalone\)/g, '(min-width:0)');
    await r.fulfill({response: res, body: css});
  });
  await page.reload();
}

/** Desliza un dedo de `desde` a `hasta` (px desde arriba) y devuelve cuánto quedó desplazada la página. */
export async function deslizar(page: Page, desde: number, hasta: number): Promise<number> {
  const cdp = await page.context().newCDPSession(page), x = page.viewportSize()!.width / 2;
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y: desde}]});
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x, y: desde + (hasta - desde) * i / 10}]});
    await page.waitForTimeout(15);
  }
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await page.waitForTimeout(400);
  return page.evaluate(() => Math.round(scrollY));
}
