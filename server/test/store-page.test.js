import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { storePage } from '../src/store-page.js';

const html = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');

test('shop page HTML carries the shop name and logo, escaped', () => {
  const page = storePage(html, { storeName: `A&B "$&" <b>`, logoVersion: 7 });
  const name = 'A&#38;B &#34;$&#38;&#34; &#60;b&#62;';
  assert.ok(page.includes(`<title>${name}</title>`));
  assert.ok(page.includes(`property="og:title" content="${name}"`));
  assert.ok(page.includes(`property="og:site_name" content="${name}"`));
  assert.ok(page.includes('href="/api/store/logo?v=7"'));
  assert.doesNotMatch(page, /mejaservis/i);
});

test('page stays unchanged until the shop has a name', () => {
  assert.equal(storePage(html, { storeName: '', logoVersion: null }), html);
});
