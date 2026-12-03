// node --test tests/site-models.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildSiteModels, pinterestRef, styleFromReference} from '../site-models.mjs';

const company = {name: 'Casa <b>X</b>', category: 'Pet shop', services: ['Banho|Tosa'], whatsapp: '11989437671', email: 'a@b.com'};

test('gera 2 modelos sem script e escapando HTML', () => {
  const models = buildSiteModels(company);
  assert.equal(models.length, 2);
  for (const m of models) {
    assert.ok(!/<script/i.test(m.html));
    assert.ok(!m.html.includes('<b>X</b>'));
    assert.ok(m.html.includes('wa.me/5511989437671'));
  }
});
test('aceita só links https do Pinterest', () => {
  assert.ok(pinterestRef('https://br.pinterest.com/pin/1/'));
  assert.equal(pinterestRef('http://pinterest.com/pin/1/'), null);
  assert.equal(pinterestRef('https://pinterest.com.evil.com/pin/1/'), null);
  assert.equal(pinterestRef('https://user:pw@pinterest.com/pin/1/'), null);
});
test('palavras do pin ajustam o estilo', () => {
  assert.equal(styleFromReference({title: 'luxury dark website'}).accent, '#c9a24b');
});
