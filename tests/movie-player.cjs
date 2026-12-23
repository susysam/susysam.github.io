// Isolated player regression: no real media, Firebase session or saved user data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = path.resolve(root, '.' + name);
    if (!target.startsWith(root + path.sep)) return res.writeHead(403).end();
    try {
      const data = fs.readFileSync(target);
      res.setHeader('Content-Type', target.endsWith('.js') ? 'text/javascript' : target.endsWith('.css') ? 'text/css' : 'text/html');
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' });
  const context = await browser.newContext();
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === base && url.pathname === '/firebase-config.js') return route.fulfill({ contentType: 'text/javascript', body: '' });
    if (url.origin === base) return route.continue();
    if (url.hostname === 'v3-cinemeta.strem.io') {
      return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ meta: { name: 'Test title', moviedb_id: 24428 } }) });
    }
    if (['vidsrc.me', 'vidsrc.sh', 'player.videasy.org', 'catflix.mov'].includes(url.hostname)) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Test provider</title><p>Test player ready</p>' });
    }
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto(base + '/movie+tv.html');
  assert.equal(await page.title(), 'Entertainment Player');
  assert.equal(await page.locator('.source-dialog').isVisible(), false);

  await page.getByRole('button', { name: 'Extras', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'MeowTV', exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'GoTV Series', exact: true }).isVisible(), true);
  await page.getByRole('button', { name: 'Extras', exact: true }).click();

  await page.getByRole('button', { name: 'Movie', exact: true }).click();
  await page.getByLabel('IMDb title ID').fill('tt1234567');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Source 1/ }).count(), 1);
  assert.equal(await page.getByRole('button', { name: /Source 2/ }).count(), 1);
  assert.equal(await page.locator('#extrasPanel .source-option').count(), 0);
  assert.equal(await page.locator('.source-option').count(), 2);
  assert.match(await page.locator('#sourceVidSrc').innerText(), /VidSrc/);
  assert.match(await page.locator('#sourceVideasy').innerText(), /Videasy/);

  // Source 1 opens the original VidSrc player with an IMDb ID.
  let popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Source 1/ }).click();
  let popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.equal(await popup.locator('#playerFrame').getAttribute('sandbox'), null);
  assert.equal(await popup.locator('#playerFrame').getAttribute('src'), 'https://vidsrc.sh/embed/movie?imdb=tt1234567');
  assert.equal(await popup.locator('#playerFrame').getAttribute('referrerpolicy'), 'no-referrer');
  assert.notEqual(await popup.locator('#playerFrame').getAttribute('allowfullscreen'), null);
  assert.equal(await popup.evaluate(() => window.opener === null), true);
  await popup.frameLocator('#playerFrame').getByText('Test player ready').waitFor();
  assert.equal(await popup.locator('#directLink').getAttribute('href'), 'https://vidsrc.sh/embed/movie?imdb=tt1234567');
  await popup.close();

  // Source 2 opens Videasy with the resolved TMDB ID.
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: /Source 2/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  const videasyMovie = await popup.locator('#playerFrame').getAttribute('src');
  assert.match(videasyMovie, /^https:\/\/player\.videasy\.org\/movie\/24428\?/);
  assert.match(videasyMovie, /color=6C0BA9/);
  assert.equal(await popup.evaluate(() => window.opener === null), true);
  await popup.close();

  // TV shows send season and episode to both sources.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'TV Show', exact: true }).click();
  assert.equal(await page.getByLabel('Season').isVisible(), true);
  await page.getByLabel('IMDb title ID').fill('tt0944947');
  await page.getByLabel('Season').fill('2');
  await page.getByLabel('Episode').fill('3');
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: /Source 1/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.equal(await popup.locator('#playerFrame').getAttribute('src'), 'https://vidsrc.sh/embed/tv?imdb=tt0944947&season=2&episode=3');
  await popup.close();

  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: /Source 2/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  const videasyTv = await popup.locator('#playerFrame').getAttribute('src');
  assert.match(videasyTv, /^https:\/\/player\.videasy\.org\/tv\/24428\/2\/3\?/);
  assert.match(videasyTv, /episodeSelector=true/);
  await popup.close();

  // Continue Watching reopens the saved source and episode.
  await page.reload();
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Continue Watching', exact: true }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.equal(await popup.locator('#playerFrame').getAttribute('src'), videasyTv);
  await popup.close();

  // Cancel closes the picker without saving playback.
  await page.getByRole('button', { name: 'Movie', exact: true }).click();
  await page.getByLabel('IMDb title ID').fill('bad-id');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  assert.equal(await page.locator('#sourceOverlay').evaluate(el => el.classList.contains('show')), false);
  await page.getByLabel('IMDb title ID').fill('tt1234567');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#sourceOverlay').evaluate(el => el.classList.contains('show')), false);

  await page.reload();
  await page.getByRole('button', { name: 'Extras', exact: true }).click();
  await page.getByRole('button', { name: 'Cinecat', exact: true }).click();
  assert.equal(await page.locator('#targetIframe').getAttribute('sandbox'), null);
  await page.frameLocator('#targetIframe').getByText('Test player ready').waitFor();
  const newTabEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open in New Tab', exact: true }).click();
  const newTab = await newTabEvent;
  await newTab.waitForLoadState('domcontentloaded');
  assert.equal(newTab.url(), 'https://catflix.mov/');
  assert.equal(await newTab.evaluate(() => window.opener === null), true);
  await newTab.close();
  const secondPopupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open in about:blank', exact: true }).click();
  const secondPopup = await secondPopupEvent;
  await secondPopup.frameLocator('#playerFrame').getByText('Test player ready').waitFor();
  assert.equal(await secondPopup.locator('#playerFrame').getAttribute('sandbox'), null);
  await secondPopup.close();
  assert.equal(await page.evaluate(() => openAboutBlankWindow('javascript:alert(1)')), false);
  assert.equal(await context.pages().length, 1);
  console.log('PASS: Movie playback source picker (VidSrc + Videasy), TV season/episode URLs, Continue Watching source restore, Extras inline/popup, opener isolation and unsafe-URL rejection. Test providers only.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await browser?.close(); server?.close();
});
