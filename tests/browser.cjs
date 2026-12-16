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
const standalone = path.join(site, '../Gagayu-English-Lab-0.0.4.html');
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
    assert.deepEqual(summary, [7327, 7327, 7298, 7298, 0, 7327, 7327, 0, 16, 4, 'library']);
    ok('7,327 unique built-in records, each has senses, examples and collocations');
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
    assert.match(await info(p, 'mCounts'), /7,327/);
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
    assert.equal(await val(p, 'vMode'), 'core');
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
    assert.match(await info(p, 'mCounts'), /7,328/);
    await p.reload();
    await ready(p);
    await p.waitForFunction(
      () => document.querySelector('#mCounts').textContent.includes('7,328'),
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
      () => document.querySelector('#mCounts').textContent.includes('7,327'),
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
      if (term === 'read') assert.match(await info(p,'vAlt'),/过去分词/);
      if (term === 'banana') {
        assert.deepEqual(await p.locator('#vLens .sound').allTextContents(),['/bə/','/ˈnæ/','/nə/']);
        assert.equal(await p.locator('.stress .letters').innerText(),'na');
      }
    }
    await find(p,'helpful');
    await p.evaluate(()=>window.calls=[]);
    for (const [press,pattern] of [['Enter',/Syllables/],['Space',/Morphology/],['Enter',/完整单词/]]) {
      await p.press('#vLens',press);
      assert.match(await info(p,'vStage'),pattern);
      assert.equal(await p.evaluate(()=>document.activeElement.id),'vLens');
    }
    assert.equal(await p.evaluate(()=>window.calls.length),3);
    assert.equal(await p.locator('#vDots button').count(),0);
    ok('lens cycle, no spurious states, IPA, stress, keyboard and one complete utterance per action');
    for (const [q,target] of [['公共图书馆','library'],['public library','library'],['went','go'],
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
