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
const standalone = read('dist/Gagayu-English-Lab-' + JSON.parse(read('package.json')).version + '.html');
const scripts = [...site.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const atlas = read('data/word-atlas/word-atlas.json');
const rows = JSON.parse(atlas);
const words = JSON.parse(scripts[0].split('Gagayu.words=')[1].trim().slice(0, -1));
const asset = site.match(/\.\/(atlas-[a-f0-9]{14}\.js)/)[1];
const detail = read('dist/web/' + asset);
const context = vm.createContext({});
context.window = context;
context.Gagayu = {};
for (const name of ['scenarios', 'tense-engine', 'word-lens', 'lexicon', 'comparisons', 'atlas', 'practice', 'discoveries', 'speech']) {
  vm.runInContext(read('src/' + name + '.js'), context, { filename: name + '.js' });
}
const lab = context.Gagayu;

test('pinned Atlas subset and licensed additions with no legacy fields', () => {
  assert.equal(hash(atlas), 'c892cccac179b3812693282b84f9f0c4653b224f302a111cd2f980e091c91ca5');
  assert.equal(words.length, 10227);
  const atlasWords = words.filter(w=>w.ai != null);
  assert.equal(atlasWords.length,7298);
  assert.ok(words.filter(w=>w.ai==null).every(w=>['gagayu','atlas-pair'].includes(w.source) && !w.rank));
  assert.equal(words.filter((w) => w.starter).length, 785);
  assert.equal(new Set(words.map((w) => w.topic)).size, 19);
  assert.equal(atlasWords.length, rows.length);
  for (const [i, w] of atlasWords.entries()) {
    const r = rows[i];
    assert.equal(w.ai, i);
    assert.equal(w.w, r.w);
    const ipa = [...r.us.matchAll(/\/([^/]+)\//g)].map(m=>m[1]);
    assert.deepEqual([w.ipa,...w.alt].slice(0,ipa.length),ipa);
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
    assert.ok(html.includes(read('data/cmudict/LICENSE')));
    assert.ok(html.includes('自编教学内容 © 2026'));
    assert.ok(html.includes('github.com/gagayu110/gagayu-english-lab/blob/main/CONTENT_LICENSE.md'));
    assert.doesNotMatch(html, /<script\s+src=|<img\b|<audio\b|@font-face|data:(image|audio)\//i);
  }
  assert.equal(scripts.length, 14);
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
test('Word Lens separates syllables, morphology, sounds and chunks without guessing a homograph', () => {
  const index = lab.lexicon.create(words, lab.tenseData);
  for (const [term, kind, text, ipa] of [
    ['banana','sy','ba|na|na','bə|ˈnæ|nə'],
    ['helpful','sy','help|ful','ˈhelp|fəl'],
    ['ship','ph','sh|i|p','ʃ|ɪ|p'],
    ['post office','ch','post|office','ˈpoʊst|ˌɑːfɪs'],
  ]) {
    const w = index.byWord.get(term);
    assert.ok(index.stages(w).includes(kind), term);
    assert.equal(w.lens[kind].map(x=>x[0].trim()).join('|'), text);
    assert.equal(w.lens[kind].map(x=>x[1]).join('|'), ipa);
  }
  for (const term of ['read','wind','record','lead','present']) {
    const w = index.byWord.get(term);
    assert.ok(w.variants.length >= 2);
    assert.deepEqual([...index.stages(w)], ['whole','context']);
  }
});

test('every displayed state reconstructs its spelling and original phone/stress sequence', () => {
  const report = JSON.parse(read('dist/lexicon-quality.json'));
  assert.equal(report.total,words.length);
  assert.equal(report.ipa,words.length);
  assert.equal(report.chinese,words.length);
  assert.equal(report.senses,16665);
  assert.equal(report.counts.phrase,report.counts.ch);
  assert.equal(report.counts.any + Object.keys(report.wholeOnly).length,words.length);
  assert.equal(Object.keys(report.provenance).length,words.length);
  assert.ok(report.counts.atlasAny>988);
  assert.equal(hash(read('data/cmudict/cmudict.dict')),report.hashes.cmu['cmudict.dict']);
  const counts = {sy:0, mo:0, ph:0, ch:0};
  for (const w of words) {
    const stages = lab.wordLens.stages(w);
    assert.ok(stages.length <= 2,w.w);
    assert.equal(stages.length, w.lens || w.variants?.every(v=>v.parts) ? 2 : 1,w.w);
    for (const mode of Object.keys(w.lens || {})) {
      assert.ok(lab.wordLens.valid(w, mode, w.lens[mode]), w.w);
      counts[mode]++;
      const parts = w.lens[mode];
      assert.equal(parts.map(p=>p[0]).join(''),w.w);
      assert.equal(parts.map(p=>p[1]).join('').replace(/[. ∅]/g,''),w.ipa.replace(/[. ]/g,''),w.w);
      assert.ok(report.provenance[w.w][w.estimated.includes(mode)?'estimated':'annotated'].includes(mode));
    }
    if (!w.lens) assert.ok(report.wholeOnly[w.w]);
  }
  for (const mode in counts) assert.equal(counts[mode],report.counts[mode]);
  const testWord = words.find(w=>w.w==='banana');
  for (const broken of [
    [['b','bə'],['na','ˈnæ'],['na','nə']],
    [['ba','bə'],['na','næ'],['na','nə']],
    [['ba','ˈbə'],['na','næ'],['na','nə']],
    [['ba','bə'],['na','ˈneɪ'],['na','nə']],
    [['ba','bə'],['na','ˈnænə'],['na','∅']],
  ]) assert.equal(lab.wordLens.valid(testWord,'sy',broken),false);
  assert.equal(lab.wordLens.valid({w:'toy',ipa:'tɔɪ'},'ph',[['to','tɔ'],['y','ɪ']]),false);
  assert.equal(lab.wordLens.valid({w:'chin',ipa:'tʃɪn'},'ph',[['c','t'],['hin','ʃɪn']]),false);
  assert.deepEqual(words.find(w=>w.w==='quickly').lens.sy.map(p=>p[0]),['quick','ly']);
  assert.deepEqual(words.find(w=>w.w==='teacher').lens.mo.map(p=>p[0]),['teach','er']);
  assert.deepEqual(words.find(w=>w.w==='teacher').lens.sy.map(p=>p[0]),['tea','cher']);
  assert.deepEqual(words.find(w=>w.w==='make').lens.ph.at(-1),['e','∅']);
});

test('normalized forms, irregular verbs and phrases share a single index', () => {
  const idx=lab.lexicon.create(words,lab.tenseData);
  assert.equal(idx.byWord.size,words.length);
  for (const [word] of lab.tenseData) assert.ok(idx.byWord.has(word),word);
  for (const [q,term] of [['went','go'],['did','do'],['worked','work'],['mice','mouse'],
    ['take   off','take off'],['took off','take off'],['ＫＥＥＰ an EYE on','keep an eye on'],
    ['铅','lead'],['happier','happy'],['studied','study'],['apples','apple']])
    assert.equal(idx.search(q)[0].w,term,q);
});

test('same-spelling imports add readings and senses without replacing trusted fields', () => {
  const first = {w:'LIBRARY', us:'/ˈlaɪbreri/', senses:[{pos:'n.',zh:'合成新义',en:'new'}]};
  const second = {...first,w:' ＬＩＢＲＡＲＹ ',us:'/laɪˈbreri/',senses:[{pos:'v.',zh:'本机动词'}]};
  const pack=lab.atlas.convert([first, second, first]);
  assert.equal(pack.words.length,1);
  assert.equal(pack.skipped,1);
  const original=words[0];
  const results=lab.atlas.merge(words,pack.words);
  const merged=results[0];
  assert.equal(results.length,words.length);
  assert.equal(merged.ipa,original.ipa);
  assert.equal(merged.atlasId,original.atlasId);
  assert.deepEqual(merged.lens,original.lens);
  assert.equal(original.alt.length,0);
  assert.ok(merged.alt.includes('laɪˈbreri'));
  assert.equal(merged.senses.find(s=>s.pos==='v.').pronunciations[0],'laɪˈbreri');
  assert.equal(lab.lexicon.create(results,lab.tenseData).search('本机动词')[0].w,'library');
  assert.equal(lab.atlas.merge(results,pack.words)[0].cn,merged.cn);
});

test('30 basic forms, full expansions, pronoun pairs and one-letter searches', () => {
  const report = JSON.parse(read('dist/lexicon-quality.json'));
  const lex = lab.lexicon.create(words, lab.tenseData);
  const forms = "I you he she it we they me him her us them my your his its our their mine yours hers ours theirs I'm you're he's she's it's we're they're".split(' ');
  assert.deepEqual(report.basicForms, forms);
  for (const form of forms) {
    for (const spelling of [form, form.toUpperCase(), form.toLowerCase().replace("'", '’')]) {
      const { items, labels } = lex.lookup(spelling);
      assert.equal(items[0].w, form);
      assert.equal(labels.get(items[0]), '词头');
      assert.ok(items[0].ipa && items[0].cn && items[0].complete);
    }
  }
  assert.equal(Object.keys(report.expansions).length, 7);
  assert.equal(Object.values(report.expansions).flat().length, 10);
  for (const [name, full] of Object.entries(report.expansions)) {
    const card = lex.byWord.get(name.toLowerCase());
    assert.equal(card.examples.length, full.length);
    for (const [i, expansion] of full.entries()) {
      const { items, labels } = lex.lookup(expansion);
      assert.equal(items[0], card);
      assert.equal(labels.get(card), '缩写');
      assert.equal(card.senses[i].en, 'short for ' + expansion);
      assert.ok(card.examples[i].en && card.examples[i].zh);
    }
  }
  for (const k of ['i','a']) {
    const { items, labels } = lex.lookup(k);
    assert.ok(items.length > 1 && items.length < words.length / 4);
    assert.ok(items.slice(1).every(w => w.w.toLowerCase().startsWith(k) && labels.get(w) === '前缀'));
  }
  for (const [q, first, next] of [['我','I','me'], ['她','she','her'], ['他们的','their','theirs']]) {
    const answers = lex.search(q);
    assert.equal(answers[0].w, first);
    assert.equal(answers[1].w, next);
  }
  // An exact headword (being as a noun) still outranks a verb form.
  assert.equal(lex.search('being')[0].w, 'being');
  assert.equal(lex.search('being')[1].w, 'be');
  for (const form of ['am','is','are','was','were','been']) {
    assert.equal(lex.search(form)[0].w, ['is','are'].includes(form) ? form : 'be');
    assert.ok(lex.search(form).slice(0,2).some(w=>w.w==='be'));
  }
});

test('only the built-in I has punctuation on headword speech', () => {
  const card = words.find(w => w.w === 'I');
  assert.equal(card.ipa, 'aɪ');
  assert.equal(card.ex, 'I like this song.');
  assert.equal(lab.speech.headwordText(card), 'I.');
  assert.equal(lab.speech.headwordText({...card, source:'local'}), 'I');
  for (const w of words) if (w !== card) assert.equal(lab.speech.headwordText(w), w.w);
  assert.equal(card.w, 'I');
});

test('all practice links resolve and practice gives feedback for both answers', () => {
  assert.equal(lab.practice.lessons.length, 3);
  const terms = new Set();
  for (const lesson of lab.practice.lessons) {
    const {lines, task} = lesson;
    assert.equal(lines.length, 2);
    for (const [term, en, zh, why] of lines) {
      assert.ok(words.some(w => w.w === term));
      assert.equal(lab.practice.find(term), lesson);
      assert.ok(en.toLowerCase().includes(term.toLowerCase()) && zh && why);
      terms.add(term);
    }
    assert.equal(task.options.length, 2);
    assert.ok(task.gap.includes('___') && task.options[task.answer] && task.hint && task.why);
  }
  assert.equal(terms.size, 6);
  assert.equal(lab.practice.find('YOU’RE'), lab.practice.find('your'));
  assert.equal(lab.practice.find('other'), undefined);
});

test('notes merge by word and text with stable ordering and no silent replacement', () => {
  const {merge} = lab.discoveries;
  const first = {word:"you're",text:'first',updated:1};
  const second = {word:'YOU’RE',text:'second',updated:2};
  const together = merge([first],[second,first]);
  assert.equal(together.length, 2);
  assert.equal(JSON.stringify(together), JSON.stringify([second, first]));
  assert.equal(merge(together,[{word:"You're",text:' first ',updated:3}])[0].updated,3);
  assert.equal(merge(together,together).length,2);
  assert.equal(merge([first],[{...first,word:'your'}]).length,2);
  for (const bad of [undefined, {}, [null], [{...first,text:''}], [{...first,text:'x'.repeat(601)}],
    [{...first,word:' '}], [{...first,updated:-1}], [{...first,updated:Infinity}]]) {
    assert.throws(()=>merge([first],bad), /Invalid note/);
  }
});

test('the learner announcement follows the package in both builds', () => {
  const release = JSON.parse(read('src/release.json'));
  assert.equal(release.version, JSON.parse(read('package.json')).version);
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(release.version, lock.version);
  assert.equal(release.version, lock.packages[''].version);
  assert.ok(release.summary.trim() && release.items.length && release.items.every(i => i.trim()));
  for (const html of [site, standalone]) {
    assert.ok(html.includes('release:' + JSON.stringify(release)));
    assert.ok(html.includes('本次更新 · v' + release.version));
    assert.ok(!html.includes('BUILD_VERSION') && !html.includes('/* DISCOVERY */'));
  }
});

test('pattern examples match spelling and sound across segments and exclude false friends', () => {
  const cues=lab.wordLens.buildIndex(words);
  for (const [word,letters,sound,peer] of [
    ['night','igh','aɪ','light'],['rain','ai','eɪ','train'],['carry','arry','æri','marry'],
    ['book','oo','ʊ','look'],['moon','oo','uː','food'],
  ]) {
    const cue=cues.get(word);
    assert.equal(cue.letters,letters);
    assert.equal(cue.sound,sound);
    assert.ok(cue.peers.some(x=>x.word.w===peer),word);
  }
  for (const [key,cue] of cues) for (const x of cue.peers) {
    assert.notEqual(x.word.w.toLowerCase(),key);
    assert.equal(x.word.w.toLowerCase().slice(x.start,x.start+x.length),cue.letters);
    assert.equal(x.word.ipa.replace(/[ˈˌ. ]/g,'').slice(x.soundAt,x.soundAt+x.sound.length),cue.sound);
  }
  assert.ok(!cues.get('book').peers.some(p=>p.word.w==='food'));
});

test('contextual readings keep each cue and IPA together, phrase boundaries keep separate phones', () => {
  const idx=lab.lexicon.create(words,lab.tenseData);
  assert.equal(words.filter(w=>idx.stages(w)[1]==='context').length,30);
  for (const w of words.filter(w=>idx.stages(w)[1]==='context')) {
    for (const v of w.variants) {
      assert.ok(v.cue && lab.wordLens.valid({w:w.w,ipa:v.ipa},'ph',v.parts));
    }
  }
  assert.equal(idx.stages(idx.byWord.get('pirate ship'))[1],'ch');
  assert.equal(idx.byWord.get('pencil').lens.sy[1][1],'sl');
  assert.equal(idx.byWord.get('height').lens.ph[1][1],'aɪ');
  assert.equal(idx.lookup('libarry').labels.get(words[0]),'拼写建议');
  assert.equal(idx.search('public library')[0].w,'public library');
  assert.equal(words.filter(w=>w.partsIPA).length,2820);
});
