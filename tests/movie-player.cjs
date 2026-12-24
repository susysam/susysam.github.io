// Isolated player regression: no real media, Firebase session or saved user data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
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
    if (url.hostname === 'images.metahub.space') return route.fulfill({ contentType: 'image/png', body: PIXEL });
    if (url.hostname === 'v3-cinemeta.strem.io') {
      if (url.pathname.startsWith('/catalog/')) {
        const kind = url.pathname.split('/')[2];
        const query = decodeURIComponent(url.pathname.split('search=')[1] || '').replace(/\.json$/, '').toLowerCase();
        let metas = [];
        if (kind === 'series') {
          if (query.includes('breaking bad')) metas = [
            { imdb_id: 'tt0903747', name: 'Breaking Bad', releaseInfo: '2008–2013', type: 'series' },
            { imdb_id: 'tt2387761', name: 'Breaking Bad: Original Minisodes', releaseInfo: '2009', type: 'series' }
          ];
          else if (query.includes('unmatched show')) metas = [
            { imdb_id: 'tt9999999', name: 'Unmatched Show', releaseInfo: '2020', type: 'series' }
          ];
        } else if (query.includes('home alon')) {
          metas = [
            { imdb_id: 'tt0099785', name: 'Home Alone', releaseInfo: '1990', type: 'movie' },
            { imdb_id: 'tt0104431', name: 'Home Alone 2: Lost in New York', releaseInfo: '1992', type: 'movie' },
            { imdb_id: 'tt11012066', name: 'Home Sweet Home Alone', releaseInfo: '2021', type: 'movie' }
          ];
        } else if (query.includes('test movie')) {
          metas = [
            { imdb_id: 'tt1234567', name: 'Test Movie', releaseInfo: '2024', type: 'movie' }
          ];
        }
        return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ metas }) });
      }
      if (url.pathname === '/meta/series/tt9999999.json') {
        return route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
      }
      let meta = { name: 'Test title', moviedb_id: 24428 };
      if (url.pathname === '/meta/movie/tt1234567.json') meta = { name: 'Test Movie', moviedb_id: 24428 };
      if (url.pathname === '/meta/movie/tt0099785.json') meta = { name: 'Home Alone', moviedb_id: 771 };
      if (url.pathname === '/meta/movie/tt0104431.json') meta = { name: 'Home Alone 2: Lost in New York', moviedb_id: 772 };
      if (url.pathname === '/meta/series/tt0903747.json') meta = {
        name: 'Breaking Bad', moviedb_id: 1396, videos: [
          { season: 1, episode: 1, name: 'Pilot' },
          { season: 1, episode: 2, name: "Cat's in the Bag..." },
          { season: 2, episode: 1, name: 'Seven Thirty-Seven' },
          { season: 2, episode: 2, name: 'Grilled' },
          { season: 0, episode: 1, name: 'Special' }
        ]
      };
      return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ meta }) });
    }
    if (['vidsrc.me', 'vidsrc.sh', 'player.videasy.org'].includes(url.hostname)) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Test provider</title><p>Test player ready</p>' });
    }
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto(base + '/movie+tv.html');
  assert.equal(await page.title(), 'Entertainment Player');
  assert.equal(await page.locator('.source-overlay.show').count(), 0);
  assert.equal(await page.locator('#continueButton').evaluate(el => el.hidden), true);
  assert.equal(await page.locator('#continueInfo').isVisible(), false);

  // Extras and IMDb ID entry controls are retired.
  assert.equal(await page.getByRole('button', { name: 'Extras', exact: true }).count(), 0);
  assert.equal(await page.locator('#extrasPanel').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Cinecat', exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'GoTV Series', exact: true }).count(), 0);
  assert.equal(await page.locator('#iframeWorkspace').count(), 0);
  assert.equal(await page.locator('#idModeToggle').count(), 0);
  assert.equal(await page.locator('#tvFields').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Anime', exact: true }).isVisible(), true);

  // Movie name search opens confirmation, then the source picker with both sources.
  await page.getByRole('button', { name: 'Movie', exact: true }).click();
  assert.equal(await page.locator('#media-id').getAttribute('placeholder'), 'Enter movie name');
  await page.getByLabel('Movie name', { exact: true }).fill('Test Movie');
  await page.getByLabel('Movie name', { exact: true }).press('Enter');
  await page.locator('#confirmOverlay.show').waitFor();
  assert.equal(await page.locator('#confirmTitle').innerText(), 'Test Movie');
  assert.equal(await page.locator('#confirmMeta').innerText(), '2024 · Movie');
  await page.locator('#confirmYes').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Source 1/ }).count(), 1);
  assert.equal(await page.getByRole('button', { name: /Source 2/ }).count(), 1);
  assert.equal(await page.locator('.source-option').count(), 2);
  assert.match(await page.locator('#sourceVidSrc').innerText(), /VidSrc/);
  assert.match(await page.locator('#sourceVideasy').innerText(), /Videasy/);
  assert.match(await page.locator('#sourceSub').innerText(), /Test Movie \(2024\)/);

  // Cancel closes the picker without saving playback.
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#sourceOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('lastWatched')), null);
  assert.equal(await page.locator('#continueButton').evaluate(el => el.hidden), true);

  let popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('dialog', { name: 'Test Movie' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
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
  assert.equal(await page.locator('#continueButton').evaluate(el => !el.hidden && !el.disabled), true);
  assert.match(await page.locator('#continueInfo').innerText(), /Continue Watching: Test Movie \(2024\)/);

  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('dialog', { name: 'Test Movie' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  await page.getByRole('button', { name: /Source 2/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  const videasyMovie = await popup.locator('#playerFrame').getAttribute('src');
  assert.match(videasyMovie, /^https:\/\/player\.videasy\.org\/movie\/24428\?/);
  assert.match(videasyMovie, /color=6C0BA9/);
  assert.equal(await popup.evaluate(() => window.opener === null), true);
  await popup.close();

  // TV shows use the season and episode picker, then both sources.
  await page.locator('#inputContainer').getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'TV Show', exact: true }).click();
  assert.equal(await page.locator('#media-id').getAttribute('aria-label'), 'TV show name');
  await page.getByLabel('TV show name', { exact: true }).fill('Breaking Bad');
  await page.getByLabel('TV show name', { exact: true }).press('Enter');
  await page.getByRole('dialog', { name: 'Breaking Bad' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.locator('#tvOverlay.show').waitFor();
  await page.locator('#seasonSelect').waitFor();
  await page.locator('#seasonSelect').selectOption('2');
  await page.locator('#episodeSelect').selectOption('1');
  await page.locator('#tvContinue').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Source 2/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  const videasyTv = await popup.locator('#playerFrame').getAttribute('src');
  assert.match(videasyTv, /^https:\/\/player\.videasy\.org\/tv\/1396\/2\/1\?/);
  assert.match(videasyTv, /episodeSelector=true/);
  await popup.close();

  // Continue Watching shows the saved season and episode and reopens the saved source.
  await page.reload();
  assert.equal(await page.getByRole('button', { name: 'Continue Watching', exact: true }).isVisible(), true);
  assert.match(await page.locator('#continueInfo').innerText(), /Continue Watching: Breaking Bad \(2008–2013\) · Season 2, Episode 1/);
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Continue Watching', exact: true }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.equal(await popup.locator('#playerFrame').getAttribute('src'), videasyTv);
  await popup.close();

  // A saved TV show opens the season and episode step without the confirmation window.
  await page.getByRole('button', { name: 'TV Show', exact: true }).click();
  await page.locator('.recommendation').first().waitFor();
  await page.locator('.recommendation').first().click();
  await page.locator('#tvOverlay.show').waitFor();
  assert.equal(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.locator('#tvStepTitle').innerText(), 'Breaking Bad');
  assert.match(await page.locator('#tvStepMeta').innerText(), /^2008–2013 · TV Show$/);
  await page.locator('#seasonSelect').waitFor();
  assert.equal(await page.locator('#seasonSelect').inputValue(), '2');
  assert.equal(await page.locator('#episodeSelect').inputValue(), '1');
  await page.locator('#tvClose').click();
  await page.locator('#inputContainer').getByRole('button', { name: 'Back', exact: true }).click();

  // Removing history hides Continue Watching; saving history again shows it without a reload.
  const savedHistory = await page.evaluate(() => localStorage.getItem('lastWatched'));
  await page.evaluate(() => window.siteStorage.setItem('lastWatched', JSON.stringify({
    type: 'standard', mediaId: 'tt0903747', selectedMediaType: 'tv', season: 1, episode: 1, source: 'vidsrc', title: 'Breaking Bad', year: '2008'
  })));
  assert.match(await page.locator('#continueInfo').innerText(), /Continue Watching: Breaking Bad \(2008\) · Season 1, Episode 1/);
  await page.evaluate(() => window.siteStorage.setItem('lastWatched', JSON.stringify({ type: 'external', url: 'https://example.com/' })));
  assert.equal(await page.locator('#continueButton').evaluate(el => el.hidden), true);
  assert.equal(await page.locator('#continueInfo').isVisible(), false);
  await page.evaluate(() => window.siteStorage.setItem('lastWatched', JSON.stringify({
    type: 'standard', mediaId: 'tt0903747', selectedMediaType: 'tv', season: 1, episode: 1, source: 'vidsrc', title: 'Breaking Bad', year: '2008'
  })));
  assert.equal(await page.getByRole('button', { name: 'Continue Watching', exact: true }).isVisible(), true);
  await page.evaluate(history => window.siteStorage.setItem('lastWatched', history), savedHistory);
  assert.equal(await page.getByRole('button', { name: 'Continue Watching', exact: true }).isVisible(), true);

  // Name search: confirmation shows poster, title, year and question.
  await page.getByRole('button', { name: 'Movie', exact: true }).click();
  await page.getByLabel('Movie name', { exact: true }).fill('Home Alone');
  await page.getByLabel('Movie name', { exact: true }).press('Enter');
  await page.locator('#confirmOverlay.show').waitFor();
  assert.equal(await page.locator('#confirmTitle').innerText(), 'Home Alone');
  assert.equal(await page.locator('#confirmMeta').innerText(), '1990 · Movie');
  assert.equal(await page.locator('#confirmQuestion').innerText(), 'Is this the movie you wanted?');
  assert.equal(await page.locator('#confirmPoster').getAttribute('src'), 'https://images.metahub.space/poster/medium/tt0099785/img');
  assert.equal(await page.locator('#confirmPoster').isVisible(), true);
  assert.equal(await page.locator('#confirmYes').isVisible(), true);
  assert.equal(await page.locator('#confirmNo').isVisible(), true);
  assert.equal(await page.locator('#confirmClose').isVisible(), true);

  // No lists other matches and removes them once dismissed.
  await page.locator('#confirmNo').click();
  assert.equal(await page.locator('#otherMatches').isVisible(), true);
  assert.deepEqual(await page.locator('#otherMatchesList .other-match strong').allInnerTexts(),
    ['Home Alone 2: Lost in New York', 'Home Sweet Home Alone']);
  await page.locator('#otherMatchesList .other-match', { hasText: 'Home Alone 2' }).click();
  assert.equal(await page.locator('#confirmTitle').innerText(), 'Home Alone 2: Lost in New York');
  assert.equal(await page.locator('#confirmMeta').innerText(), '1992 · Movie');
  assert.deepEqual(await page.locator('#otherMatchesList .other-match strong').allInnerTexts(), ['Home Sweet Home Alone']);

  // Escape closes the window and keeps the search text.
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.getByLabel('Movie name', { exact: true }).inputValue(), 'Home Alone');

  // Enter searches again, and Yes opens the source picker with the title name.
  await page.getByLabel('Movie name', { exact: true }).press('Enter');
  await page.getByRole('dialog', { name: 'Home Alone' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  assert.match(await page.locator('#sourceSub').innerText(), /Home Alone \(1990\)/);
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Source 2/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.match(await popup.locator('#playerFrame').getAttribute('src'), /^https:\/\/player\.videasy\.org\/movie\/771\?/);
  await popup.close();
  assert.equal(await page.locator('#continueInfo').innerText(), 'Continue Watching: Home Alone (1990)');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lastWatched')).title), 'Home Alone');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('recentImdbMedia'))[0].title), 'Home Alone');

  // Recommended list shows the saved title with its poster; Continue Watching keeps the title.
  await page.reload();
  assert.match(await page.locator('#continueInfo').innerText(), /Continue Watching: Home Alone \(1990\)/);
  await page.getByRole('button', { name: 'Movie', exact: true }).click();
  await page.locator('.recommendation').first().waitFor();
  assert.equal(await page.locator('.recommendation strong').first().innerText(), 'Home Alone');
  assert.equal(await page.locator('.recommendation small').first().innerText(), 'Click to choose a source');
  assert.equal(await page.locator('.recommendation .recommendation-poster').first().getAttribute('src'), 'https://images.metahub.space/poster/small/tt0099785/img');

  // A saved movie opens the source picker without the confirmation window.
  await page.locator('.recommendation').first().click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  assert.equal(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.locator('#sourceSub').innerText(), 'Pick a source for Home Alone (1990).');
  await page.locator('#sourceOverlay').getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#sourceOverlay').evaluate(el => el.classList.contains('show')), false);

  // Removing the saved title clears history and hides Continue Watching after reload.
  await page.locator('.recommendation-remove').first().click();
  assert.equal(await page.evaluate(() => localStorage.getItem('lastWatched')), null);
  assert.equal(await page.locator('#continueButton').evaluate(el => el.hidden), true);
  await page.reload();
  assert.equal(await page.locator('#continueButton').isVisible(), false);
  await page.getByRole('button', { name: 'Movie', exact: true }).click();

  // Missing results show an error and keep the text for a retry.
  await page.getByLabel('Movie name', { exact: true }).fill('nothing here');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('#mediaStatus').filter({ hasText: 'No matches for “nothing here”. Check the spelling or add the year.' }).waitFor();
  assert.equal(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.getByLabel('Movie name', { exact: true }).inputValue(), 'nothing here');

  // An IMDb ID or IMDb link is now treated as a plain name search.
  await page.getByLabel('Movie name', { exact: true }).fill('tt1234567');
  assert.equal(await page.locator('#media-id').getAttribute('aria-label'), 'Movie name');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('#mediaStatus').filter({ hasText: 'No matches for “tt1234567”. Check the spelling or add the year.' }).waitFor();
  assert.equal(await page.locator('#sourceOverlay').evaluate(el => el.classList.contains('show')), false);
  await page.getByLabel('Movie name', { exact: true }).fill('https://www.imdb.com/title/tt1234567/');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('#mediaStatus').filter({ hasText: 'No matches for “https://www.imdb.com/title/tt1234567/”. Check the spelling or add the year.' }).waitFor();
  assert.equal(await page.locator('#sourceOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.locator('#media-id').getAttribute('aria-label'), 'Movie name');

  // An empty name shows a name prompt.
  await page.getByLabel('Movie name', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  assert.equal(await page.locator('#mediaStatus').innerText(), 'Type a movie name.');

  // TV name search: confirmation, season and episode dropdowns, then both sources.
  await page.locator('#inputContainer').getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'TV Show', exact: true }).click();
  await page.getByLabel('TV show name', { exact: true }).fill('Breaking Bad');
  await page.getByLabel('TV show name', { exact: true }).press('Enter');
  await page.getByRole('dialog', { name: 'Breaking Bad' }).waitFor();
  assert.equal(await page.locator('#confirmQuestion').innerText(), 'Is this the show you wanted?');
  assert.equal(await page.locator('#confirmMeta').innerText(), '2008–2013 · TV Show');
  await page.locator('#confirmYes').click();
  await page.locator('#tvOverlay.show').waitFor();
  await page.locator('#seasonSelect').waitFor();
  assert.equal(await page.locator('#tvSelects').isVisible(), true);
  assert.deepEqual(await page.locator('#seasonSelect option').allInnerTexts(), ['Season 1', 'Season 2']);
  assert.deepEqual(await page.locator('#episodeSelect option').allInnerTexts(), ['1. Pilot', "2. Cat's in the Bag..."]);
  await page.locator('#seasonSelect').selectOption('2');
  assert.deepEqual(await page.locator('#episodeSelect option').allInnerTexts(), ['1. Seven Thirty-Seven', '2. Grilled']);
  await page.locator('#episodeSelect').selectOption('1');
  await page.locator('#tvContinue').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  assert.match(await page.locator('#sourceSub').innerText(), /Breaking Bad \(2008–2013\), season 2, episode 1/);
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Source 1/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.equal(await popup.locator('#playerFrame').getAttribute('src'), 'https://vidsrc.sh/embed/tv?imdb=tt0903747&season=2&episode=1');
  await popup.close();

  // Enter on Play also searches; No then Search again keeps the typed name.
  await page.locator('#inputContainer').getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'TV Show', exact: true }).click();
  await page.getByLabel('TV show name', { exact: true }).fill('Breaking Bad');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('dialog', { name: 'Breaking Bad' }).waitFor();
  await page.locator('#confirmNo').click();
  assert.deepEqual(await page.locator('#otherMatchesList .other-match strong').allInnerTexts(), ['Breaking Bad: Original Minisodes']);
  await page.locator('#searchAgain').click();
  assert.equal(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.getByLabel('TV show name', { exact: true }).inputValue(), 'Breaking Bad');

  // TV Back from the season step returns to confirmation; X closes to the input.
  await page.getByLabel('TV show name', { exact: true }).press('Enter');
  await page.getByRole('dialog', { name: 'Breaking Bad' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.locator('#tvOverlay.show').waitFor();
  await page.locator('#tvOverlay').getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('dialog', { name: 'Breaking Bad' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.locator('#tvOverlay.show').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Breaking Bad' }).waitFor();
  assert.equal(await page.locator('#tvOverlay').evaluate(el => el.classList.contains('show')), false);
  await page.locator('#confirmYes').click();
  await page.locator('#tvOverlay.show').waitFor();
  await page.locator('#tvClose').click();
  assert.equal(await page.locator('#tvOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('show')), false);
  assert.equal(await page.getByLabel('TV show name', { exact: true }).inputValue(), 'Breaking Bad');

  // A missing episode list falls back to number inputs.
  await page.getByLabel('TV show name', { exact: true }).fill('Unmatched Show');
  await page.getByLabel('TV show name', { exact: true }).press('Enter');
  await page.getByRole('dialog', { name: 'Unmatched Show' }).waitFor();
  await page.locator('#confirmYes').click();
  await page.locator('#tvOverlay.show').waitFor();
  await page.locator('#tvFallback').waitFor();
  assert.equal(await page.locator('#tvFallback').isVisible(), true);
  await page.locator('#tvSeasonInput').fill('3');
  await page.locator('#tvEpisodeInput').fill('4');
  await page.locator('#tvContinue').click();
  await page.getByRole('dialog', { name: 'Choose a source' }).waitFor();
  popupEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Source 1/ }).click();
  popup = await popupEvent;
  await popup.locator('#playerFrame').waitFor();
  assert.equal(await popup.locator('#playerFrame').getAttribute('src'), 'https://vidsrc.sh/embed/tv?imdb=tt9999999&season=3&episode=4');
  await popup.close();

  // Anime keeps its about:blank workspace; unsafe URLs are rejected.
  await page.locator('#inputContainer').getByRole('button', { name: 'Back', exact: true }).click();
  const animeEvent = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Anime', exact: true }).click();
  const animePopup = await animeEvent;
  await animePopup.locator('#directLink').waitFor();
  assert.equal(await animePopup.locator('#directLink').getAttribute('href'), 'https://kitsunee.moe/');
  assert.equal(await animePopup.evaluate(() => window.opener === null), true);
  await animePopup.close();
  assert.equal(await page.evaluate(() => openAboutBlankWindow('javascript:alert(1)')), false);
  assert.equal(await context.pages().length, 1);
  console.log('PASS: Movie playback source picker (VidSrc + Videasy), name-only search with confirmation (poster, title, year, Yes/No/X), other matches without repeats, TV season/episode dropdowns and fallback, Continue Watching hidden without history and auto-shown with history, source/title/poster restore, Anime workspace, opener isolation and unsafe-URL rejection. Extras and IMDb ID entry removed. Test providers only.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await browser?.close(); server?.close();
});
