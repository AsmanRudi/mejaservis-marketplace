import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { storePage } from '../src/store-page.js';

const html = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');

test('shop page HTML carries the shop name and logo, escaped', () => {
  const page = storePage(
    html,
    { storeName: `A&B "$&" <b>`, storeIntro: '</script><b>', contactAddress: 'Jl. "A" 1', logoVersion: 7 },
    'https://toko.test/'
  );
  const name = 'A&#38;B &#34;$&#38;&#34; &#60;b&#62;';
  assert.ok(page.includes(`<title>${name} | Servis HP dan laptop</title>`));
  assert.ok(page.includes(`property="og:title" content="${name} | Servis HP dan laptop"`));
  assert.ok(page.includes(`property="og:site_name" content="${name}"`));
  assert.ok(page.includes('href="/api/store/logo?v=7"'));
  assert.doesNotMatch(page, /mejaservis/i);
  assert.ok(page.includes('<link rel="canonical" href="https://toko.test/" />'));
  assert.ok(page.includes('content="https://toko.test/api/store/logo?v=7"'));
  const business = JSON.parse(page.match(/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(business.name, `A&B "$&" <b>`);
  assert.equal(business.description, '</script><b>');
  assert.equal(business.address, 'Jl. "A" 1');
  assert.ok(!('telephone' in business));
});

test('page stays unchanged until the shop has a name', () => {
  assert.equal(storePage(html, { storeName: '', logoVersion: null }), html);
});
