const browserName = process.env.GAGAYU_ENGINE || 'chromium';
const browserType = require('playwright')[browserName];
const fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url');
const assert = require('node:assert/strict');
const flags = [
  '--disable-gpu',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
];
const site = path.resolve(__dirname, '../dist/web');
const releaseInfo = require('../src/release.json');
const version = require('../package.json').version;
const standalone = path.join(site, '../Gagayu-English-Lab-' + version + '.html');
const asset = fs.readdirSync(site).find((n) => n.endsWith('.js'));
const key = 'gagayu-english-lab6-progress';
const html = fs.readFileSync(site + '/index.html'),
  js = fs.readFileSync(site + '/' + asset);
const urls = new Set(),
  errs = [];
let passed = 0;
const ok = (n) => {
  passed++;
  console.log('PASS', n);
};
const word = (p) =>
  p
    .locator('#vLens .letters')
    .allTextContents()
    .then((v) => v.join(''));
const val = (p, id) => p.locator('#' + id).inputValue();
const find = async (p, q) => {
  // The app debounces lookups. Wait for the next rendered count, even when it stays equal.
  await p.evaluate(() => {
    window.searchRendered = new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        resolve();
      });
      observer.observe(document.querySelector('#vCount'), { childList: true });
    });
  });
  await p.fill('#vSearch', q);
  await p.waitForFunction(() => window.searchRendered.then(() => true), null, { timeout: 10000 });
};
const info = (p, id) => p.locator('#' + id).innerText();
const ready = (p) =>
  p.waitForFunction(() => window.Gagayu?.atlasReady, null, { polling: 30, timeout: 15000 });
const empty = (p) =>
  p.waitForFunction(() => document.querySelector('#vSearch').value === '', null, { polling: 15 });
const controls = async (p, mode, topic = '') => {
  if (!(await p.locator('#filters').evaluate((e) => e.open))) await p.click('#filters summary');
  await p.selectOption('#vMode', mode);
  await p.selectOption('#vTopic', topic);
  await p.click('#filters summary');
};
const db = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
async function fixture(br, opts = {}) {
  const p = await br.newPage({
    viewport: { width: 390, height: 844 },
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    colorScheme: opts.dark ? 'dark' : 'light',
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errs.push(e.message + ' ' + e.stack?.slice(0, 180)));
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.protocol === 'file:') return r.continue();
    urls.add(u.origin);
    if (u.origin !== 'https://gagayu.test') return r.abort();
    if (u.pathname === '/') return r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
    if (u.pathname === '/' + asset) {
      if (opts.block) return r.fulfill({ status: 503, body: 'offline' });
      if (opts.delay) await opts.delay;
      return r.fulfill({ body: js, contentType: 'text/javascript; charset=utf-8' });
    }
    return r.fulfill({ status: 404, body: '' });
  });
  await p.goto(
    opts.standalone ? pathToFileURL(standalone).href : 'https://gagayu.test/' + (opts.hash || ''),
    { waitUntil: 'domcontentloaded' },
  );
  if (!opts.block && !opts.delay && !opts.hash) await ready(p);
  return p;
}
async function main() {
  const br = await browserType.launch({ headless: true, args: browserName === 'chromium' ? flags : [] });
  try {
    let p = await fixture(br);
    // Synthetic records only. Previously saved keys must survive a reload.
    const before = { hello: { grade: 'known', star: true }, archivedword: { star: true } };
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, before]);
    await p.reload();
    await ready(p);
    assert.deepEqual(before, await db(p));
    await find(p, 'hello');
    assert.equal(await p.locator('#vStar').getAttribute('aria-pressed'), 'true');
    await p.press('#vSearch', 'Escape');
    ok('old progress and favorites survive reload, including unavailable entries');
    const summary = await p.evaluate(() => {
      const w = Gagayu.words,
        a = w.filter((x) => x.ai != null);
      const ids = [...document.querySelectorAll('[id]')].map((x) => x.id);
      return [
        w.length,
        new Set(w.map((x) => x.w.toLowerCase())).size,
        a.length,
        new Set(a.map((x) => x.ai)).size,
        a.filter(
          (x) =>
            !x.cn ||
            !x.ex ||
            !x.ec ||
            !x.ipa ||
            !x.coll.length ||
            !x.senses?.length ||
            !x.examples?.length,
        ).length,
        w.filter((x) => x.complete).length,
        w.filter((x) => x.cn).length,
        ids.length - new Set(ids).size,
        document.querySelectorAll('#matrix button').length,
        document.querySelectorAll('nav button').length,
        document.querySelector('#vLens .letters').textContent,
      ];
    });
    assert.deepEqual(summary, [10227, 10227, 7298, 7298, 0, 10227, 10227, 0, 16, 4, 'library']);
    ok('10,227 unique built-in records, all Atlas entries retain examples, senses and collocations');
    await find(p, 'hello');
    assert.equal(await word(p), 'hello');
    assert.equal(await p.locator('#vNext').isEnabled(), true);
    await p.click('#vNext');
    assert.equal(await word(p), 'people');
    assert.equal(await val(p, 'vSearch'), '');
    await find(p, 'unaccommodating');
    assert.equal(await info(p, 'vCount'), '匹配 1 个词');
    assert.ok(await p.isEnabled('#vNext'));
    await p.click('#vNext');
    await empty(p);
    assert.notEqual(await word(p), 'unaccommodating');
    await p.click('#vPrev');
    assert.equal(await word(p), 'unaccommodating');
    await find(p, 'unaccommodating');
    await p.click('#vPrev');
    await empty(p);
    assert.notEqual(await word(p), 'unaccommodating');
    ok('single match next/previous and hello flow');
    for (const control of [
      '[data-grade="known"]',
      '[data-grade="hard"]',
      '[data-grade="again"]',
      '#vRandom',
    ]) {
      await find(p, 'unaccommodating');
      await p.click(control);
      await empty(p);
      assert.notEqual(await word(p), 'unaccommodating');
    }
    assert.equal((await db(p)).unaccommodating.grade, 'again');
    ok('all ratings and random exit lookup');
    await find(p, '图书馆');
    assert.equal((await word(p)).toLowerCase(), 'library');
    await p.click('#vNext');
    await empty(p);
    assert.notEqual(await word(p), 'library');
    await find(p, 'libra');
    await p.locator('#vResults [data-result]').first().click();
    assert.ok(await p.isHidden('#vResults'));
    const match = await word(p);
    await p.click('#vNext');
    await empty(p);
    assert.notEqual(await word(p), match);
    await find(p, 'library');
    assert.ok(await p.isHidden('#vResults'));
    await p.click('#revealMatches');
    assert.ok(await p.isVisible('#vResults'));
    await p.locator('#vResults .pager').last().click();
    assert.equal(await p.locator('[data-result]').first().getAttribute('data-result'), '16');
    await p.click('#resumeLesson');
    await empty(p);
    ok('Chinese, prefix, result selection, pagination, resume');
    await find(p, 'unaccommodating');
    await p.press('#vSearch', 'Enter');
    await p.keyboard.press('ArrowRight');
    await empty(p);
    const prior = await word(p);
    await find(p, 'walking');
    await p.press('#vSearch', 'Escape');
    assert.equal(await word(p), prior);
    await find(p, 'xyzzy8500000000');
    assert.ok(await p.isVisible('#vEmpty'));
    await p.click('#emptyReturn');
    assert.equal(await word(p), prior);
    await p.evaluate(() => {
      const e = document.getElementById('vSearch');
      e.value = 'thanks';
      e.dispatchEvent(new Event('input'));
      document.getElementById('vNext').click();
    });
    await p.waitForTimeout(150);
    await empty(p);
    assert.equal(await word(p), 'dangerous');
    ok('keyboard, no results and debounce do not trap search');
    await controls(p, 'starter', '日常');
    let oldWord = await word(p);
    await find(p, 'unaccommodating');
    await p.click('#vNext');
    await empty(p);
    assert.equal(await word(p), oldWord);
    assert.equal(await val(p, 'vMode'), 'starter');
    assert.equal(await val(p, 'vTopic'), '日常');
    await controls(p, 'new');
    await find(p, 'unaccommodating');
    await p.click('[data-grade="known"]');
    await empty(p);
    assert.equal(await val(p, 'vMode'), 'new');
    ok('out-of-range lookup returns to original course and topic');
    await p.click('#tabMe');
    assert.match(await info(p, 'mCounts'), /10,227/);
    await p.click('#studyAtlas');
    assert.equal(await val(p, 'vMode'), 'atlas');
    assert.equal(await info(p, 'vCount'), '7,298 个词');
    assert.equal(await word(p), 'library');
    await p.click('#vNext');
    assert.equal(await word(p), 'Thursday');
    await controls(p, 'atlas', '学习');
    assert.equal(await info(p, 'vCount'), '378 个词');
    await find(p, 'library');
    assert.match(await info(p, 'vEx'), /library/i);
    assert.ok(await p.isVisible('#vCollDetails'));
    await p.click('#vDef summary');
    assert.match(await info(p, 'vDef'), /英式音标/);
    ok('one-click Word Atlas, original order, 19 topic data, pronunciations, collocations');
    await find(p, 'drink');
    await p.click('#vToTense');
    assert.ok(await p.isVisible('#tenseLab'));
    assert.match(await info(p, 'sentence'), /drink/);
    assert.equal(await p.locator('nav [aria-selected=true]').getAttribute('id'), 'tabTense');
    await p.click('#tabVocab');
    assert.equal(await word(p), 'drink');
    await p.click('#vNext');
    await empty(p);
    await p.click('#tabTense');
    await p.click('#showTable');
    await p.locator('#matrix button').nth(15).click();
    assert.equal(await p.locator('#matrix [aria-pressed=true]').count(), 1);
    assert.match(await info(p, 'name'), /过去将来完成进行/);
    assert.match(await info(p, 'sentence'), /would have been drinking/);
    await p.click('#tabTense');
    await p.keyboard.press('ArrowRight');
    assert.ok(await p.isVisible('#reviewLab'));
    ok('verbs to tenses, active tab, matrix and keyboard navigation');
    const count = await p.evaluate(() => {
      let n = 0;
      const subjects = ['I', 'You', 'He', 'She', 'We', 'They'];
      for (const row of Gagayu.tenseData)
        for (const sc of [row.slice(7, 10), ...(Gagayu.alternatives[row[0]] || [])]) {
          const d = [...row.slice(0, 7), ...sc];
          for (let t = 0; t < 4; t++)
            for (let a = 0; a < 4; a++)
              for (let m = 0; m < 3; m++)
                for (let i = 0; i < 6; i++) {
                  let r = Gagayu.tenseEngine.build(t, a, m, d, i, subjects[i]);
                  if (
                    !r.sentence ||
                    !r.ipa ||
                    !r.cn ||
                    !r.formula ||
                    /undefined|NaN|null/.test(JSON.stringify(r))
                  )
                    throw Error('broken example: ' + row[0]);
                  n++;
                }
        }
      return n;
    });
    assert.equal(count, 26784);
    ok('26,784 tense sentence combinations');
    await p.evaluate(
      (k) =>
        localStorage.setItem(
          k,
          JSON.stringify({
            library: { due: Date.now() - 1000, star: true },
            thursday: { due: Date.now() - 1000 },
            bedroom: { star: true },
          }),
        ),
      key,
    );
    await p.reload();
    await ready(p);
    await p.click('#tabReview');
    await p.click('#rStart');
    assert.equal(await word(p), 'library');
    await find(p, 'library');
    await p.click('[data-grade="known"]');
    await empty(p);
    assert.equal(await word(p), 'Thursday');
    await p.click('[data-grade="again"]');
    assert.ok(await p.isVisible('#vEmpty'));
    assert.match(await info(p, 'emptyMessage'), /已完成/);
    await p.click('#emptyReturn');
    assert.equal(await val(p, 'vMode'), 'all');
    await p.click('#tabReview');
    await p.click('#rFavorites');
    await find(p, 'library');
    await p.click('#vNext');
    assert.equal(await val(p, 'vMode'), 'favorites');
    assert.equal(await word(p), 'bedroom');
    await p.click('#vStar');
    assert.equal(await word(p), 'library');
    await find(p, 'library');
    await p.click('#vNext');
    await empty(p);
    assert.notEqual(await word(p), 'library');
    ok('spaced review, favorites, final review empty state and singleton recovery');
    await p.click('#tabMe');
    await p.click('#customLexicon summary');
    const custom = {
      w: 'testwordnew',
      us: '/tɛst/',
      senses: [{ pos: 'n.', zh: '自选词', en: 'custom' }],
      ex: [{ en: 'A test.', zh: '测试。' }],
      col: ['test word｜测试词'],
    };
    await p
      .locator('#atlasFile')
      .setInputFiles({
        name: 'words.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify([custom, { ...custom, w: 'library' }])),
      });
    await p.waitForFunction(
      () => document.querySelector('#atlasStatus').textContent.includes('已导入'),
      null,
      { polling: 25 },
    );
    assert.match(await info(p, 'mCounts'), /10,228/);
    await p.reload();
    await ready(p);
    await p.waitForFunction(
      () => document.querySelector('#mCounts').textContent.includes('10,228'),
      null,
      { polling: 30 },
    );
    await find(p,'library');
    assert.match(await info(p,'vMeaning'),/图书馆/);
    assert.match(await info(p,'vMeaning'),/自选词/);
    assert.match(await info(p,'vAlt'),/tɛst/);
    assert.equal(await p.locator('#vLens .sound').innerText(),'/ˈlaɪbreri/');
    await find(p, 'testwordnew');
    assert.equal(await info(p, 'vMeaning'), '自选词');
    await p.click('#tabMe');
    await p.click('#customLexicon summary');
    await p.click('#atlasReset');
    await p.waitForFunction(
      () => document.querySelector('#mCounts').textContent.includes('10,227'),
      null,
      { polling: 25 },
    );
    await p.click('#studyAtlas');
    assert.equal(await info(p, 'vCount'), '7,298 个词');
    ok('legacy IndexedDB extras, deduplication and removal leave built-in words intact');
    await find(p, 'borrow');
    await p.click('#vCompare summary');
    await p
      .locator('#vCompareBody .compareline > button:first-child')
      .filter({ hasText: 'lend' })
      .click();
    assert.equal(await word(p), 'lend');
    assert.equal(await p.isChecked('#atlasAudio'), false);
    ok('comparison links and opt-in audio default');
    await p.click('#tabMe');
    const progress = {
      version: 1,
      progress: { drink: { star: true, grade: 'known' }, unknownword: { star: true } },
    };
    await p
      .locator('#vImport')
      .setInputFiles({
        name: 'test.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(progress)),
      });
    await p.waitForFunction(() =>
      document.querySelector('#vStorage').textContent.includes('已导入记录'),
    );
    const imported = await db(p);
    assert.equal(imported.drink.grade, 'known');
    assert.equal(imported.unknownword.star, true);
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('#vExport')]);
    const snapshot = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(snapshot.version, 1);
    assert.deepEqual(snapshot.progress, imported);
    await download.delete();
    ok('synthetic progress export and bounded import');
    await p.close();
    for (const dark of [false, true]) {
      p = await fixture(br, { dark });
      for (const width of [320, 375, 390, 430, 700, 701, 820, 1280]) {
        await p.setViewportSize({ width, height: 850 });
        for (const tab of ['tabVocab', 'tabTense', 'tabReview', 'tabMe']) {
          await p.locator('#' + tab).evaluate((e) => e.click());
          const pos = await p.evaluate(() => {
            const tabs = [...document.querySelectorAll('nav button')].map((b) =>
              b.getBoundingClientRect(),
            );
            const table = document.querySelector('.tablewrap');
            return [
              document.documentElement.scrollWidth - innerWidth,
              table.scrollWidth - table.clientWidth,
              new Set(tabs.map((b) => b.y)).size,
              Math.min(...tabs.map((b) => b.height)),
            ];
          });
          assert.ok(
            pos[0] <= 1 && pos[1] <= 1 && pos[2] === 1 && pos[3] >= 42,
            JSON.stringify({ tab, width, dark, pos }),
          );
        }
      }
      await p.setViewportSize({ width: 320, height: 800 });
      await p.click('#tabVocab');
      await find(p, 'telecommunication');
      await p.click('#tabTense');
      await p.click('#showTable');
      await p.close();
    }
    ok('64 mobile/tablet/desktop + dark mode layout checks');
    const speech = async (page) => page.addInitScript(() => {
      window.calls = [];
      const voices = [
        { name:'Default', lang:'en-US' }, { name:'Samantha', lang:'en-US' },
        { name:'Ava', lang:'en-GB' },
      ];
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices:()=>voices, addEventListener() {}, cancel() {},
        speak(u) {
          calls.push([u.text,u.voice?.name,u.rate,u.lang]);
          u.onstart(); u.onend();
        },
      }});
      Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {
        constructor(text) { this.text=text; }
      }});
    });
    p = await fixture(br);
    await speech(p);
    await p.reload();
    await ready(p);
    for (const [term,expected] of [
      ['banana',['ba','na','na']], ['ship',['sh','i','p']],
      ['post office',['post ','office']], ['keep an eye on',['keep ','an eye ','on']],
      ['quickly',['quick','ly']], ['make',['m','a','k','e']],
      ['read',['read']], ['present',['present']], ['lead',['lead']],
    ]) {
      await find(p,term);
      await p.evaluate(()=>window.calls=[]);
      await p.click('#vLens');
      assert.deepEqual(await p.locator('#vLens .letters').allTextContents(),expected,term);
      assert.equal(await p.locator('#vLens .sound').count(),expected.length);
      assert.deepEqual(await p.evaluate(()=>window.calls),[[term,'Samantha',1,'en-US']]);
      if (term === 'quickly') assert.match(await info(p,'vStage'),/自动推算/);
      if (term === 'read') assert.match(await info(p,'readings'),/过去分词/);
      if (term === 'banana') {
        assert.deepEqual(await p.locator('#vLens .sound').allTextContents(),['/bə/','/ˈnæ/','/nə/']);
        assert.equal(await p.locator('.stress .letters').innerText(),'na');
      }
    }
    await find(p,'night');
    assert.equal(await p.locator('#vMode option:not([hidden])').count(),5);
    assert.equal(await val(p,'slowRate'),'0.25');
    assert.equal(await val(p,'rate'),'1');
    await p.click('#vWordSlow');
    assert.deepEqual(await p.evaluate(()=>calls.at(-1)),['night','Samantha',0.25,'en-US']);
    assert.equal(await p.locator('#vLens .letters').count(),1);
    await p.click('#vLens');
    assert.deepEqual(await p.locator('#vLens mark').allTextContents(),['igh','aɪ']);
    assert.ok(await p.isVisible('#vColl .vcollrow'));
    await p.click('#soundLinks button:first-child');
    assert.equal(await word(p),'light');
    await find(p,'carry');
    await p.click('#vLens');
    assert.equal((await p.locator('#vLens .letters mark').allTextContents()).join(''),'arry');
    assert.equal((await p.locator('#vLens .sound mark').allTextContents()).join(''),'æri');
    await p.click('#vLens');
    assert.equal(await p.locator('#vLens .letters').count(),1);
    await find(p,'minute');
    await p.click('#vLens');
    await p.click('#readings div:last-child button');
    assert.equal(await p.evaluate(()=>calls.at(-1)[0]),'A minute detail.');
    await find(p,'libarry');
    assert.match(await info(p,'vCount'),/library/);
    ok('five ranges, direct collocations, sound links, two-state split, context cues and correction');

    await p.click('#tabTense');
    for (let i=0;i<16;i++) {
      await p.locator('#matrix button').nth(i).click();
      assert.equal(await p.locator('#timeline [aria-current]').innerText(),
        ['现在','过去','将来','相对将来'][Math.floor(i/4)]);
      for (let m=0;m<3;m++) {
        const form=p.locator('#formsInContext button').nth(m);
        await form.click();
        assert.equal(await form.getAttribute('aria-pressed'),'true');
        assert.equal(await p.evaluate(()=>calls.at(-1)[0]),await info(p,'sentence'));
        assert.ok((await form.innerText()).includes(await info(p,'sentence')));
        assert.equal(await p.locator('#matrix button').nth(i).getAttribute('aria-pressed'),'true');
      }
    }
    await p.click('#tabVocab');
    await p.click('#vExSlow');
    assert.equal(await p.evaluate(()=>calls.at(-1)[2]),0.25);
    await p.click('#vExPlay');
    assert.equal(await p.evaluate(()=>calls.at(-1)[2]),1);
    ok('16 matrix selections × 3 sentence forms, linked timeline and independent playback');
    await find(p,'helpful');
    await p.evaluate(()=>window.calls=[]);
    for (const [press,pattern] of [['Enter',/Syllables/],['Space',/完整单词/],['Enter',/Syllables/]]) {
      await p.press('#vLens',press);
      assert.match(await info(p,'vStage'),pattern);
      assert.equal(await p.evaluate(()=>document.activeElement.id),'vLens');
    }
    assert.equal(await p.evaluate(()=>window.calls.length),3);
    assert.equal(await p.locator('#vDots button').count(),0);
    ok('lens cycle, no spurious states, IPA, stress, keyboard and one complete utterance per action');
    for (const [q,target] of [['公共图书馆','public library'],['public library','public library'],['went','go'],
      ['post    office','post office'],['took off','take off']]) {
      await find(p,q);
      assert.equal((await word(p)).toLowerCase(),target,q);
    }
    await find(p,'留意');
    const idiom = p.locator('[data-result]').filter({hasText:'keep an eye on'});
    assert.equal(await idiom.count(),1);
    await idiom.click();
    assert.equal(await word(p),'keep an eye on');
    await p.close();
    ok('Chinese and English collocations, phrases and verb aliases');

    let unblock;
    const waiting = new Promise(resolve => {unblock = resolve;});
    p = await fixture(br,{delay:waiting});
    await find(p,'banana');
    await p.click('#vLens');
    assert.match(await info(p,'vStage'),/Syllables/);
    unblock();
    await ready(p);
    assert.match(await info(p,'vStage'),/Syllables/);
    await p.click('#vNext');
    assert.equal(await val(p,'vSearch'),'');
    await p.close();
    ok('a late detail pack preserves a split card and lesson');

    p = await fixture(br,{standalone:true,dark:true});
    await p.setViewportSize({width:320,height:710});
    for(const term of ['teacher','communication','keep an eye on','international','photography']) {
      await find(p,term);
      await p.click('#vLens');
      assert.equal(await word(p),term);
      assert.ok((await p.locator('#vLens .letters').count()) > 1,term);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      if (process.env.GAGAYU_PREVIEW && ['teacher','communication','keep an eye on'].includes(term))
        await p.locator('.vword').screenshot({path:path.join(process.env.GAGAYU_PREVIEW,term+'.png')});
    }
    await p.close();
    ok('offline phone layout, long words and idioms');
    const fail = { block: true };
    p = await fixture(br, fail);
    await find(p, 'unaccommodating');
    assert.equal(await word(p), 'unaccommodating');
    assert.ok(await p.isVisible('#detailRetry'));
    fail.block = false;
    await p.click('#detailRetry');
    await ready(p);
    assert.equal(await word(p), 'unaccommodating');
    assert.ok(await p.isVisible('#vEx'));
    await p.close();
    ok('dictionary works before full details, retry restores examples');
    let release;
    const delay = new Promise((resolve) => (release = resolve));
    p = await fixture(br, { delay });
    await find(p, 'library');
    assert.equal(await word(p), 'library');
    await p.click('#vStar');
    await p.click('#vNext');
    const after = await word(p);
    release();
    await ready(p);
    assert.equal(await word(p), after);
    await empty(p);
    assert.equal((await db(p)).library.star, true);
    await p.close();
    ok('late details never reset the current card, search, or saved state');
    p = await fixture(br, { standalone: true });
    await find(p, 'library');
    assert.ok(await p.isVisible('#vEx'));
    await p.close();

    p = await fixture(br);
    const noticeKey = 'gagayu-seen-release-' + version;
    const popup = await fixture(br,{hash:'#practice=' + encodeURIComponent(JSON.stringify({
      channel:'slow', values:{}, voice:'',
    }))});
    assert.equal(await popup.title(),'慢速跟读 · Gagayu English Lab v' + version);
    assert.ok(await popup.isHidden('#updates'));
    assert.equal(await popup.evaluate(k=>localStorage.getItem(k),noticeKey),null);
    await popup.close();
    assert.equal(await info(p,'version'), 'v' + version);
    assert.ok(await p.isVisible('#updates'));
    assert.ok(await p.isHidden('#updateItems'));
    assert.equal(await info(p,'updateSummary'),releaseInfo.summary);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),noticeKey),'1');
    await p.press('#showUpdates','Enter');
    assert.ok(await p.isVisible('#updateItems'));
    assert.deepEqual(await p.locator('#updateItems li').allTextContents(),releaseInfo.items);
    await p.click('#dismissUpdates');
    assert.ok(await p.isHidden('#updates'));
    assert.equal(await p.evaluate(()=>document.activeElement.id),'version');
    await p.reload();
    await ready(p);
    assert.ok(await p.isHidden('#updates'));
    await p.click('#version');
    assert.ok(await p.isVisible('#updateItems'));
    await p.click('#updateItems .lessonLinks button:first-child');
    assert.equal(await word(p),'borrow');
    assert.ok(await p.isHidden('#updates'));
    await p.click('#tabMe');
    await p.click('#releaseHistory summary');
    assert.deepEqual(await p.locator('#meUpdateItems li').allTextContents(),
      await p.locator('#updateItems li').allTextContents());
    await p.click('#meUpdateItems .lessonLinks button:nth-child(2)');
    assert.equal(await word(p),'I');
    await p.evaluate(k=>{
      localStorage.removeItem(k);
      localStorage.setItem('gagayu-seen-release-0.0.4','1');
    },noticeKey);
    await p.reload();
    await ready(p);
    assert.ok(await p.isVisible('#updates'));
    await p.reload();
    await ready(p);
    assert.ok(await p.isHidden('#updates'));
    assert.equal(await p.evaluate(()=>localStorage.getItem('gagayu-seen-release-0.0.4')),'1');
    await p.close();
    ok('each release is announced once, can be dismissed, reopened, and leads to practice');

    p = await fixture(br);
    await speech(p);
    await p.reload();
    await ready(p);
    for (const [q,expected] of [['i','I'],['a','a'],['he','he'],['SHE','she'],['我','I'],
      ['you’re',"you're"],['you are',"you're"],['am','be'],['is','is'],['are','are']]) {
      await find(p,q);
      assert.equal(await word(p),expected,q);
      assert.ok(await p.isHidden('#vResults'));
      assert.doesNotMatch(await info(p,'vCount'),/[0-9],?[0-9]{2}/);
      if (q==='a') assert.match(await info(p,'vAlt'),/弱读.*强调/);
      if (q==='我') {
        await p.click('#revealMatches');
        assert.equal(await p.locator('[data-result="1"] .resultKind').textContent(),'代词');
        await p.click('[data-result="1"]');
        assert.equal(await word(p),'me');
      }
      if (q==='i') {
        await p.click('#revealMatches');
        assert.equal(await p.locator('[data-result="0"] .resultKind').textContent(),'词头');
        assert.equal(await p.locator('[data-result="1"] .resultKind').textContent(),'前缀');
      }
      if (q==='are') assert.match(await info(p,'vCount'),/精确匹配.*are/);
    }
    await find(p,'she has');
    assert.equal(await word(p),"she's");
    assert.match(await info(p,'vEx'),/just called/i);
    await p.click('#vExSlow');
    assert.equal(await p.evaluate(()=>calls.at(-1)[0]),"She's just called me.");
    await p.click('#vExpansion button:first-child');
    assert.equal(await val(p,'vSearch'),'she has');
    assert.equal(await word(p),"she's");
    assert.match(await info(p,'vEx'),/neighbor/);
    assert.match(await info(p,'vEc'),/邻居/);
    assert.equal(await p.evaluate(()=>document.activeElement.textContent),'she is');
    ok('short queries, pronouns, labeled suggestions, be forms and contextual contractions');

    await find(p,'I');
    await p.evaluate(()=>window.calls=[]);
    await p.click('#vLens');
    await p.press('#vLens','Space');
    await p.evaluate(()=>document.activeElement.blur());
    await p.keyboard.press('Space');
    assert.deepEqual(await p.evaluate(()=>calls.map(c=>c[0])),['I.','I.','I.']);
    assert.equal(await word(p),'I');
    assert.equal(await p.locator('#vLens .sound').innerText(),'/aɪ/');
    await p.click('#vExPlay');
    assert.equal(await p.evaluate(()=>calls.at(-1)[0]),'I can help you.');
    await p.click('#vDef summary');
    await p.locator('#vDef button').filter({hasText:'I like this song.'}).click();
    assert.equal(await p.evaluate(()=>calls.at(-1)[0]),'I like this song.');
    await p.click('#tabMe');
    await p.selectOption('#vVoice','1');
    await p.click('#tabVocab');
    await p.click('#vLens');
    assert.deepEqual(await p.evaluate(()=>calls.at(-1)),['I.','Default',1,'en-US']);
    for (const term of ['eye','a','read','live']) {
      await find(p,term);
      await p.click('#vLens');
      assert.equal(await p.evaluate(()=>calls.at(-1)[0]),term);
    }
    assert.equal(await db(p),null);
    ok('stand-alone I on click and keyboard, voice change, complete examples and control words');

    for (const [a,b,answer,expected] of [
      ['borrow','lend',1,'Can you lend me your charger?'],
      ['I','me',1,'Can you call me tonight?'],
      ['your',"you're",0,'Your drawing is beautiful.'],
    ]) {
      await find(p,a);
      assert.ok(await p.isVisible('#relation'));
      assert.ok(await p.isHidden('#practicePanel'));
      const line = await p.locator('[data-line="1"] .spoken').textContent();
      await p.click('[data-line="1"]');
      assert.equal(await word(p),b);
      assert.equal(await p.evaluate(()=>calls.at(-1)[0]),line);
      await p.click('#vExSlow');
      assert.equal(await p.evaluate(()=>calls.at(-1)[0]),line);
      await p.click('[data-side="0"]');
      assert.equal(await word(p),a);
      await p.click('#practiceToggle');
      assert.equal(await info(p,'practiceFeedback'),'');
      await p.locator('#practiceOptions button').nth(1-answer).click();
      assert.match(await info(p,'practiceLine'),/___/);
      const hint = await info(p,'practiceFeedback');
      assert.ok(hint);
      await p.locator('#practiceOptions button').nth(answer).click();
      assert.equal(await info(p,'practiceLine'),expected);
      assert.notEqual(await info(p,'practiceFeedback'),hint);
      assert.equal(await db(p),null);
      await p.click('#practiceToggle');
      await p.click('#practiceToggle');
      assert.match(await info(p,'practiceLine'),/___/);
      await p.click('#vNext');
      assert.equal(await val(p,'vSearch'),'');
    }
    await find(p,'library');
    for (const selector of ['#relation','#practiceToggle','#pairWords','#practicePanel'])
      assert.ok(await p.isHidden(selector));
    await p.close();
    ok('all three comparisons read the selected line, allow retry and skip without grading');


    const noteKey = 'gagayu-discoveries-1';
    const storedNotes = p => p.evaluate(k=>JSON.parse(localStorage.getItem(k)),noteKey);
    const backup = async p => {
      const [file] = await Promise.all([p.waitForEvent('download'),p.click('#vExport')]);
      const data = JSON.parse(fs.readFileSync(await file.path(),'utf8'));
      await file.delete();
      return data;
    };
    const restore = async (p, contents, fail=false) => {
      await p.evaluate(()=>document.getElementById('vStorage').textContent='');
      await p.locator('#vImport').setInputFiles({
        name:'backup.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(contents)),
      });
      await p.waitForFunction(()=>document.querySelector('#vImport').value==='' &&
        document.querySelector('#vStorage').textContent);
      assert.match(await info(p,'vStorage'),fail ? /导入失败/ : /已导入记录/);
    };
    const createNote = async (p, text) => {
      if (await p.isHidden('#notePanel')) await p.click('#noteToggle');
      await p.fill('#notePanel > form textarea',text);
      await p.click('#notePanel > form button[type=submit]');
    };
    p = await fixture(br);
    await find(p,'borrow');
    await p.click('#noteToggle');
    await p.fill('#notePanel textarea','   ');
    assert.equal(await p.isDisabled('#notePanel button[type=submit]'),true);
    await p.fill('#notePanel textarea','unsaved draft');
    await p.click('#vNext');
    assert.equal(await storedNotes(p),null);
    await find(p,'borrow');
    await p.click('#noteToggle');
    assert.equal(await p.inputValue('#notePanel textarea'),'unsaved draft');
    const rawText = 'I borrow <b>your</b> umbrella. & 我拿到了伞。';
    await createNote(p,rawText);
    assert.equal(await p.locator('#notePanel .discovery p').textContent(),rawText);
    assert.equal(await p.locator('#notePanel .discovery p b').count(),0);
    assert.equal(await db(p),null);
    await p.click('[data-side="1"]');
    assert.match(await info(p,'noteToggle'),/1/);
    await p.click('#noteToggle');
    assert.equal(await p.locator('#notePanel .discovery p').textContent(),rawText);
    await p.click('#vMeaning');
    for (const id of ['relation','why','notePanel','noteToggle','practiceToggle','vInsight'])
      assert.ok(await p.isHidden('#'+id),id);
    assert.equal(await p.locator('.translation').count(),0);
    await p.click('[data-side="0"]');
    assert.ok(await p.isHidden('#noteToggle'));
    await p.click('#vMeaning');
    await p.reload();
    await ready(p);
    await p.click('#tabMe');
    assert.equal(await info(p,'myNoteTotal'),'1 条');
    await p.fill('#findNote','unrelated');
    assert.equal(await p.locator('#myNoteList .discovery').count(),0);
    await p.fill('#findNote','lend');
    assert.equal(await p.locator('#myNoteList .discovery p').textContent(),rawText);
    await p.locator('#myNoteList button').filter({hasText:'编辑'}).click();
    await p.fill('#myNoteList textarea','我借来，朋友借出');
    await p.click('#myNoteList [type=submit]');
    assert.equal((await storedNotes(p))[0].text,'我借来，朋友借出');
    await p.fill('#findNote','借来');
    await p.click('#myNoteList .noteWord');
    assert.equal(await word(p),'borrow');
    assert.ok(await p.isVisible('#notePanel'));
    await p.click('#tabMe');
    await p.check('#vHide');
    assert.doesNotMatch(await info(p,'myNoteList'),/朋友借出/);
    await p.click('#myNoteList button');
    assert.match(await info(p,'myNoteList'),/朋友借出/);
    await p.click('#tabVocab');
    assert.ok(await p.isHidden('#notePanel'));
    await p.click('#tabMe');
    assert.doesNotMatch(await info(p,'myNoteList'),/朋友借出/);
    await p.uncheck('#vHide');
    ok('plain-text notes, optional drafts, edit, paired lookup, navigation and concealed recall');

    const saved = await backup(p);
    assert.equal(saved.version,2);
    assert.deepEqual(saved.discoveries,await storedNotes(p));
    await p.locator('#myNoteList button').filter({hasText:'删除'}).click();
    await p.locator('#myNoteList button').filter({hasText:'取消'}).click();
    assert.equal((await storedNotes(p)).length,1);
    await p.locator('#myNoteList button').filter({hasText:'删除'}).click();
    await p.locator('#myNoteList button').filter({hasText:'确认删除'}).click();
    assert.equal((await storedNotes(p)).length,0);
    await restore(p,saved);
    await restore(p,saved);
    assert.deepEqual(saved.discoveries,await storedNotes(p));
    await restore(p,{version:1,progress:{I:{star:true}}});
    assert.equal((await db(p)).i.star,true);
    assert.deepEqual(saved.discoveries,await storedNotes(p));
    const conflict = {...saved,discoveries:[{...saved.discoveries[0],text:'另一份笔记'}]};
    await restore(p,conflict);
    await restore(p,conflict);
    assert.equal((await storedNotes(p)).length,2);
    await restore(p,{version:2,progress:{i:{star:false}},discoveries:[null]},true);
    assert.equal((await db(p)).i.star,true);
    assert.equal((await storedNotes(p)).length,2);
    await restore(p,{version:3,progress:{}},true);
    assert.deepEqual((await backup(p)).discoveries,await storedNotes(p));
    await p.close();
    ok('delete confirmation, v1 preservation, v2 round trip, duplicates, conflicts and malformed imports');


    p = await fixture(br);
    await p.addInitScript(()=>{
      Object.defineProperty(window,'localStorage',{get(){
        throw new DOMException('Disabled for test','SecurityError');
      }});
    });
    await p.reload();
    await ready(p);
    assert.ok(await p.isVisible('#updates'));
    await p.reload();
    await ready(p);
    assert.ok(await p.isHidden('#updates'));
    await find(p,'I');
    await createNote(p,'can still export');
    assert.match(await info(p,'notePanel'),/仅在本页有效/);
    await p.click('#tabMe');
    assert.match(await info(p,'myNoteList'),/仅在本页有效/);
    assert.equal((await backup(p)).discoveries[0].text,'can still export');
    await restore(p,saved);
    assert.match(await info(p,'vStorage'),/笔记仅在本页有效/);
    assert.equal((await backup(p)).discoveries.length,2);
    await p.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){
      throw new DOMException('Disabled for test','SecurityError');
    }}));
    await p.reload();
    await ready(p);
    assert.ok(await p.isVisible('#updates'));
    await p.click('#dismissUpdates');
    assert.ok(await p.isHidden('#updates'));
    await p.click('#version');
    assert.ok(await p.isVisible('#updateItems'));
    await p.close();

    p = await fixture(br);
    await p.evaluate(k=>localStorage.setItem(k,'broken'),noteKey);
    await p.reload();
    await ready(p);
    await createNote(p,'new session');
    assert.match(await info(p,'notePanel'),/未覆盖原数据/);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),noteKey),'broken');
    await p.close();
    ok('release fallback and exportable session notes when persistent storage is denied or corrupt');

    let finish;
    p = await fixture(br,{delay:new Promise(resolve=>{finish=resolve;})});
    await find(p,'borrow');
    await p.click('#practiceToggle');
    await p.locator('#practiceOptions button').last().click();
    await p.click('#noteToggle');
    await p.fill('#notePanel textarea','still typing');
    finish();
    await ready(p);
    assert.equal(await p.inputValue('#notePanel textarea'),'still typing');
    assert.match(await info(p,'practiceLine'),/lend/);
    assert.equal(await word(p),'borrow');
    await p.close();
    ok('late dictionary details preserve the practice answer and note editor');

    p = await fixture(br);
    const viewportWords = ['I','borrow','teacher','keep an eye on','telecommunication','read','go','library','work'];
    for (const [width,height] of [[1280,720],[1366,768],[1440,900],[390,844],[320,650]]) {
      await p.setViewportSize({width,height});
      for (const term of viewportWords) {
        await find(p,term);
        const bounds = await p.evaluate(()=>{
          document.activeElement.blur();
          window.scrollTo(0,0);
          const pair = !document.querySelector('#pairExamples').hidden;
          const sentence = pair ? '.line[aria-pressed=true] .spoken' : '#vEx';
          const translation = pair ? '.line[aria-pressed=true] .translation' : '#vEc';
          const selectors = ['#vLens .letters','#vLens .sound','#vMeaning',sentence,'#vNext','#vExPlay','#vExSlow'];
          if (innerWidth >= 900) selectors.push(translation);
          return {
            overflow: document.documentElement.scrollWidth-innerWidth,
            rating:document.querySelector('#wordRating').getBoundingClientRect().top,
            example:document.querySelector('#vExample').getBoundingClientRect().bottom,
            boxes:selectors.map(s=>{
              const {top,left,bottom,right,width,height} = document.querySelector(s).getBoundingClientRect();
              return {s,top,left,bottom,right,width,height};
            }),
          };
        });
        assert.ok(await p.isVisible('#updates'));
        assert.ok(bounds.overflow<=1,term+' overflows at '+width);
        if (width < 900) assert.ok(bounds.rating>bounds.example,'review should follow examples');
        for (const b of bounds.boxes) {
          assert.ok(b.width && b.height && b.left >= 0 && b.right <= width+1 && b.top >= 0 &&
            (width < 390 || b.bottom <= height+1),JSON.stringify({width,height,term,b}));
        }
      }
    }
    await p.click('#showUpdates');
    await p.click('#updateItems .lessonLinks button:nth-child(2)');
    await p.click('#practiceToggle');
    await createNote(p,'x'.repeat(600));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.click('#tabMe');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.close();
    ok('45 layouts with release notice, first examples, controls, ratings and narrow-screen notes');

    assert.deepEqual([...urls], ['https://gagayu.test']);
    assert.deepEqual(errs, []);
    ok('standalone file, no external requests, no uncaught script errors');
    console.log('All groups:', passed);
  } finally {
    await br.close();
  }
}
main().catch((e) => {
  console.error('Test failure', e, errs);
  process.exitCode = 1;
});
