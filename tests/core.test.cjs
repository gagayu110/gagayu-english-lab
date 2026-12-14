const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const hash = (s, alg = 'sha256', enc = 'hex') => crypto.createHash(alg).update(s).digest(enc);
const site = read('dist/web/index.html');
const standalone = read('dist/Gagayu-English-Lab-0.0.3.html');
const scripts = [...site.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const atlas = read('data/word-atlas/word-atlas.json');
const rows = JSON.parse(atlas);
const words = JSON.parse(scripts[0].split('Gagayu.words=')[1].trim().slice(0, -1));
const asset = site.match(/\.\/(atlas-[a-f0-9]{14}\.js)/)[1];
const detail = read('dist/web/' + asset);
const context = vm.createContext({});
context.window = context;
context.Gagayu = {};
for (const name of ['scenarios', 'tense-engine', 'lexicon', 'comparisons', 'atlas']) {
  vm.runInContext(read('src/' + name + '.js'), context, { filename: name + '.js' });
}
const lab = context.Gagayu;

test('only the reviewed dictionary feeds the index, with no legacy ranks or segmentations', () => {
  assert.equal(hash(atlas), 'c892cccac179b3812693282b84f9f0c4653b224f302a111cd2f980e091c91ca5');
  assert.equal(words.length, 7298);
  assert.equal(words.filter((w) => w.starter).length, 785);
  assert.equal(new Set(words.map((w) => w.topic)).size, 19);
  assert.equal(words.length, rows.length);
  for (const [i, w] of words.entries()) {
    const r = rows[i];
    assert.equal(w.ai, i);
    assert.equal(w.w, r.w);
    assert.equal(w.ipa, r.us.replace(/^\/|\/$/g, ''));
    assert.equal(w.cn, [...new Set(r.senses.map((s) => s.zh.trim()).filter(Boolean))].join('；'));
    assert.equal(w.starter, r.cefr === 'A1');
    for (const field of ['rank', 'sy', 'mo', 'ph', 'glossSource']) assert.ok(!(field in w));
  }
});
test('detail asset name and SRI match the bytes, including the offline copy', () => {
  assert.equal(asset, 'atlas-' + hash(detail).slice(0, 14) + '.js');
  assert.ok(site.includes('sha384-' + hash(detail, 'sha384', 'base64')));
  assert.ok(standalone.includes(detail));
  assert.ok(!standalone.includes(asset));
  assert.deepEqual(fs.readdirSync(path.join(root, 'dist/web')).sort(), [asset, 'index.html']);
});
test('both artifacts retain attribution, changes, version, and license notices', () => {
  for (const file of [site, standalone, detail]) {
    assert.ok(file.includes('Word Atlas contributors'));
    assert.ok(file.includes('https://creativecommons.org/licenses/by/4.0/'));
    assert.ok(file.includes('2f241394246f03099dbc74b2a416ffb47ecfffea'));
    assert.ok(file.includes('Changes:'));
  }
  for (const html of [site, standalone]) {
    assert.ok(html.includes('v' + JSON.parse(read('package.json')).version));
    assert.ok(html.includes(read('LICENSE')));
    assert.ok(html.includes('自编教学内容 © 2026'));
    assert.ok(html.includes('github.com/gagayu110/gagayu-english-lab/blob/main/CONTENT_LICENSE.md'));
    assert.doesNotMatch(html, /<script\s+src=|<img\b|<audio\b|@font-face|data:(image|audio)\//i);
  }
  assert.equal(scripts.length, 10);
  for (const code of scripts) new vm.Script(code);
});
test('Chinese and normalized English lookup, including irregular inflections', () => {
  const index = lab.lexicon.create(words, lab.tenseData);
  for (const [q, result] of [[' ＤＲＩＮＫ ', 'drink'], ['图书馆', 'library'], ['drank', 'drink']]) {
    assert.equal(index.search(q)[0].w, result);
  }
  assert.equal(index.search('zzzz_no_such_card').length, 0);
});
test('every comparison destination exists in the shipped dictionary', () => {
  const names = new Set(words.map((w) => w.w.toLowerCase()));
  assert.equal(lab.compareGroups.length, 10);
  for (const group of lab.compareGroups) {
    assert.ok(group.words.length >= 2);
    for (const w of group.words) assert.ok(names.has(w.w) && w.ex && w.cn && w.focus, w.w);
  }
});
test('verb agreement, irregular question and perfect continuous forms', () => {
  const drink = lab.tenseData.find((d) => d[0] === 'drink');
  const build = (t, a, m) => lab.tenseEngine.build(t, a, m, drink, 3, 'She').sentence;
  assert.equal(build(0, 0, 0), 'She drinks coffee every day.');
  assert.equal(build(1, 0, 2), 'Did she drink coffee yesterday?');
  assert.equal(build(0, 2, 1), 'She has not drunk coffee.');
  assert.match(build(3, 3, 0), /^I thought she would have been drinking coffee/);
});
test('local import rejects invalid packs, deduplicates words and bounds audio IDs', () => {
  for (const bad of [null, {}, [], [null], Array(40001)]) assert.throws(() => lab.atlas.convert(bad));
  const sample = { w: 'sample', id: 'a/b', us: '/test/', senses: [{ zh: '样例' }] };
  const result = lab.atlas.convert([sample, { ...sample, w: 'SAMPLE' }, null]);
  assert.equal(result.skipped, 2);
  assert.equal(result.words[0].atlasId, '');
  assert.equal(result.words[0].ipa, 'test');
});
