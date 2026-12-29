import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { syncPortfolio } from '../scripts/sync-portfolio.mjs';

const read = name => readFileSync(new URL('../'+name+'/index.html', import.meta.url),'utf8');
const source = read('portfolio');
const menu = read('institution-menu');
const cards = source.match(/<a class="rn-card"[^>]*>[\s\S]*?<\/a>/g);
const [first, second] = cards;
const added = '<a class="rn-card" href="/sample/"><img src="/sample.jpg"><h3>교육_실습</h3></a>';
test('new cards, reordering and removal propagate with no duplicates', () => {
  const next = source.replace(second,first).replace(first,added+second);
  const {html,count} = syncPortfolio(next,menu);
  assert.equal(count,cards.length+1);
  assert.deepEqual(html.match(/<a class="rn-card"[^>]*>[\s\S]*?<\/a>/g),[added,second,first,...cards.slice(2)]);
  assert.equal(syncPortfolio(next,html).html,html);
  assert.equal(syncPortfolio(source,html).html,syncPortfolio(source,menu).html);
});
test('reject empty, duplicate, malformed or ambiguous input', () => {
  for (const bad of [source.replace(first,second),source.replace(first,'broken'),source.replace(/<div class="works-grid">[\s\S]*?<\/div><\/main>/,'<div class="works-grid"></div></main>')]) {
    assert.throws(()=>syncPortfolio(bad,menu));
  }
  assert.throws(()=>syncPortfolio(source,menu+menu));
});
