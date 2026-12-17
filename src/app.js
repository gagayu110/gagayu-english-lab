(() => {
  const baseWords = Gagayu.words,
    data = Gagayu.tenseData;
  const norm = Gagayu.lexicon.normalize;
  const atlasSize = baseWords.filter(w => w.ai != null).length;
  let W = baseWords,
    lex = Gagayu.lexicon.create(W, data),
    byWord = lex.byWord;
  let pack = null,
    onlineAudio = null,
    audioToken = 0;
  const { speak, stopSpeech } = Gagayu.speech;
  const { updateRate } = Gagayu.tenseUI;
  const el = (id) => document.getElementById(id);
  const KEY = 'gagayu-english-lab6-progress';
  let db = Object.create(null);
  let durable = true;
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (old && typeof old === 'object' && !Array.isArray(old))
      for (const [name, record] of Object.entries(old)) {
        if (!record || typeof record !== 'object' || Array.isArray(record)) continue;
        const key = norm(name);
        db[key] = { ...db[key], ...record, ...(db[key]?.star ? {star:true} : {}) };
      }
  } catch (e) {
    durable = false;
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      durable = true;
    } catch (e) {
      durable = false;
    }
    el('vStorage').textContent = durable
      ? '学习记录保存在当前浏览器；建议定期导出备份。'
      : '当前浏览器无法持久保存，请在关闭前导出学习记录。';
  };
  el('vStorage').textContent = durable
    ? '学习记录保存在当前浏览器，可随时导出备份。'
    : '当前浏览器无法保存学习记录，请在关闭前导出。';
  let list = [],
    index = 0,
    stage = 0,
    expansionChoice = null,
    hiddenMeaning = false,
    activeTab = 'vocab';
  let current = null;
  let typingTimer;
  const familyGroups = [
    ['help', 'helpful', 'helpless', 'unhelpful'],
    ['happy', 'unhappy', 'happiness'],
    ['possible', 'impossible', 'possibility'],
    ['develop', 'development', 'developer'],
    ['care', 'careful', 'careless'],
    ['use', 'useful', 'useless'],
    ['comfort', 'comfortable', 'uncomfortable'],
    ['success', 'successful'],
    ['kind', 'kindness'],
    ['beauty', 'beautiful'],
    ['teach', 'teacher'],
    ['free', 'freedom'],
    ['play', 'replay'],
    ['learn', 'learning', 'learner'],
    ['work', 'worker', 'working'],
    ['communicate', 'communication'],
  ];
  function make(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function stopOnline() {
    audioToken++;
    if (onlineAudio) {
      onlineAudio.pause();
      onlineAudio = null;
    }
  }
  const tabs = ['vocab', 'tense', 'review', 'me'];
  const buttons = [...document.querySelectorAll('.labnav [role="tab"]')];
  function setTab(tab) {
    const changed = tab !== activeTab;
    activeTab = tab;
    document.querySelector('main').classList.toggle('isTense', tab === 'tense');
    buttons.forEach((button, i) => {
      const chosen = tabs[i] === tab;
      el(button.getAttribute('aria-controls')).hidden = !chosen;
      button.setAttribute('aria-selected', String(chosen));
      button.tabIndex = chosen ? 0 : -1;
    });
    if (!document.body.dataset.focus)
      document.title =
        'Gagayu English Lab · ' + ['探索', '时态实验室', '复习', '我的'][tabs.indexOf(tab)];
    if (Gagayu.speech.active) stopSpeech();
    stopOnline();
    if (tab === 'review') renderReview();
    if (tab === 'me') {
      renderCounts();
      notes.catalog(hiddenMeaning || el('vHide').checked);
    }
    if (changed && !document.body.dataset.focus) window.scrollTo(0, 0);
  }
  buttons.forEach((b, i) => {
    b.onclick = () => setTab(tabs[i]);
    b.onkeydown = (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? tabs.length - 1
            : (i + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
      setTab(tabs[j]);
      buttons[j].focus();
    };
  });
  el('showTable').onclick = () => {
    el('tableBox').focus({ preventScroll: true });
    el('tableBox').scrollIntoView({ block: 'start' });
  };
  function topicFor(w) {
    return el('vMode').value === 'atlas' ? w.atlasTopic || w.topic : w.topic;
  }
  function refreshTopics() {
    const select = el('vTopic'),
      old = select.value,
      atlas = el('vMode').value === 'atlas';
    const topics = [
      ...new Set(
        W.filter((w) => w.cn && (!atlas || w.ai != null))
          .map(topicFor)
          .filter((t) => t && !['待补充', '待完善'].includes(t)),
      ),
    ];
    select.replaceChildren(new Option('全部场景', ''));
    for (const t of topics) select.add(new Option(t, t));
    if (topics.includes(old)) select.value = old;
  }
  refreshTopics();
  function rec(w) {
    return db[norm(w.w)] || {};
  }
  const stages = (w) => lex.stages(w);
  const cues = Gagayu.wordLens.buildIndex(baseWords);
  const { marked } = Gagayu.wordLens;
  const title = {
    context: '按语境辨音',
    whole: '完整单词 · Word',
    sy: '音节分切 · Syllables',
    mo: '构词分切 · Morphology',
    ch: '语块分切 · Chunks',
    ph: '自然拼读 · Phonics',
  };
  // The deck retains the user's course and cursor throughout a lookup.
  // Only result chips/arrow-up/arrow-down traverse search matches.
  let matchLabels = new Map();
  let deck = [],
    cursor = 0,
    query = '',
    chosen = false,
    matchedPage = 0;
  const PAGE = 16,
    searchBox = el('vSearch');
  function buildDeck() {
    const mode = el('vMode').value,
      topic = el('vTopic').value,
      now = Date.now();
    const result = W.filter((w) => {
      if (topic && topicFor(w) !== topic) return false;
      switch (mode) {
        case 'favorites':
          return !!rec(w).star;
        case 'review':
          return !!rec(w).due && rec(w).due <= now;
        case 'new':
          return !rec(w).grade;
        case 'starter':
          return !!w.starter;
        case 'atlas':
          return w.ai != null;
        default:
          return true;
      }
    });
    if (mode === 'atlas') result.sort((a, b) => a.ai - b.ai);
    return result;
  }
  function stopCard() {
    if (Gagayu.speech.active) stopSpeech();
    stopOnline();
    el('vStatus').textContent = '';
  }
  function resetFlip() {
    stage = 0;
    expansionChoice = null;
    hiddenMeaning = el('vHide').checked;
  }
  function clampIndex(n, values) {
    return values.length ? ((n % values.length) + values.length) % values.length : 0;
  }
  function syncDeck(keep = true) {
    const previous = keep ? deck[cursor]?.w : undefined;
    deck = buildDeck();
    const retained = previous === undefined ? -1 : deck.findIndex((w) => w.w === previous);
    cursor = retained >= 0 ? retained : clampIndex(keep ? cursor : 0, deck);
  }
  function showDeck(n = cursor) {
    clearTimeout(typingTimer);
    query = '';
    searchBox.value = '';
    chosen = false;
    matchedPage = 0;
    list = deck;
    index = cursor = clampIndex(n, deck);
    stopCard();
    resetFlip();
    renderWord();
  }
  function lookup(q, retain = false, concealed) {
    clearTimeout(typingTimer);
    q = q.trim();
    if (!q) {
      showDeck();
      return;
    }
    const same = retain && q === query;
    const prev = same ? current?.w : null;
    query = q;
    const matches = lex.lookup(query);
    list = matches.items;
    matchLabels = matches.labels;
    index = prev
      ? Math.max(
          0,
          list.findIndex((w) => w.w === prev),
        )
      : 0;
    matchedPage = Math.floor(index / PAGE);
    if (!same) {
      chosen = ['词头','词形','缩写','代词'].includes(matchLabels.get(list[0]));
      stopCard();
      resetFlip();
      if (concealed != null) hiddenMeaning = concealed;
    }
    renderWord();
  }
  function syncLookup() {
    clearTimeout(typingTimer);
    if (searchBox.value.trim() !== query) lookup(searchBox.value);
  }
  function filter(reset = true) {
    if (reset) {
      syncDeck(false);
      showDeck();
      return;
    }
    syncDeck();
    if (searchBox.value.trim() !== query) syncLookup();
    else if (query) lookup(query, true);
    else {
      list = deck;
      index = cursor;
      renderWord();
    }
  }
  function resultAt(i, commit = false) {
    if (!query || !list.length) return;
    stopCard();
    index = clampIndex(i, list);
    matchedPage = Math.floor(index / PAGE);
    chosen = commit;
    resetFlip();
    if (commit) searchBox.blur();
    renderWord();
    if (!commit)
      el('vResults').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
  }
  function pageOfResults(delta) {
    matchedPage += delta;
    renderResults();
    const root = el('vResults');
    root.scrollTop = 0;
    root.scrollLeft = 0;
    root.querySelector('[data-result]')?.focus({ preventScroll: true });
  }
  function renderResults() {
    const root = el('vResults');
    root.hidden = !query || !list.length || chosen || list.length === 1;
    root.replaceChildren();
    el('lookupNote').hidden = !query || !list.length;
    el('revealMatches').hidden = !query || list.length < 2;
    el('revealMatches').textContent = chosen ? '更多匹配 ▾' : '收起 ▴';
    el('revealMatches').setAttribute('aria-expanded', String(!root.hidden));
    el('lookupText').hidden = list.length > 1;
    el('lookupText').textContent = '点「下一个」继续学习';
    if (root.hidden) return;
    if (matchedPage > 0) {
      const back = make('button', '上一组', 'pager');
      back.onclick = () => pageOfResults(-1);
      root.append(back);
    }
    const start = matchedPage * PAGE;
    list.slice(start, start + PAGE).forEach((w, offset) => {
      const i = start + offset;
      const text = w.w + (!hiddenMeaning && w.cn ? ' · ' + w.cn.split('；')[0] : '');
      const b = make('button', text);
      b.append(make('small',matchLabels.get(w),'resultKind'));
      b.dataset.result = String(i);
      b.setAttribute('aria-current', String(i === index));
      b.onclick = () => resultAt(i, true);
      root.append(b);
    });
    if (start + PAGE < list.length) {
      const more = make('button', '更多匹配 →', 'pager');
      more.onclick = () => pageOfResults(1);
      root.append(more);
    }
    root.scrollTop = 0;
    root.scrollLeft = 0;
  }
  function emptyState() {
    el('vRandom').disabled = !deck.length && !query;
    const mode = el('vMode').value;
    el('emptyMessage').textContent = query
      ? '没找到这个词，换个拼写或中文释义试试。'
      : el('vTopic').value
        ? '这个场景下没有符合条件的单词。'
        : mode === 'favorites'
          ? '还没有收藏。点击词卡上的星星即可收藏。'
          : mode === 'review'
            ? '本轮复习已完成。'
            : mode === 'new'
              ? '本组单词已经学完。'
              : '这个范围暂时没有单词。';
    el('emptyReturn').textContent = query && deck.length ? '回到学习' : '继续探索';
  }
  function move(direction, graded = false) {
    // A rating belongs to the *visible* card, even during a pending IME update.
    if (!graded) syncLookup();
    else clearTimeout(typingTimer);
    const fromSearch = !!query;
    const anchor = current?.w;
    const before = fromSearch ? deck.findIndex((w) => w.w === anchor) : cursor;
    const removes = graded && ['review', 'new'].includes(el('vMode').value);
    if (removes || fromSearch) syncDeck();
    if (
      fromSearch &&
      (!deck.length || (deck.length === 1 && deck[0].w === anchor)) &&
      !(removes && before >= 0)
    ) {
      // No other word in a narrow filter: allow the explicit navigation action
      // to continue into complete words. A finished review queue stays finished.
      el('vMode').value = 'all';
      el('vTopic').value = '';
      refreshTopics();
      syncDeck(false);
    }
    const at = fromSearch || removes ? deck.findIndex((w) => w.w === anchor) : cursor;
    if (direction === 'random') {
      const n = deck.length;
      const next =
        at < 0 ? Math.floor(Math.random() * n) : at + 1 + Math.floor(Math.random() * Math.max(1, n - 1));
      showDeck(next);
      return;
    }
    if (at >= 0) showDeck(at + direction);
    else if (removes && before >= 0) showDeck(before);
    else showDeck(cursor);
  }
  function jump(word, concealed) {
    if (activeTab !== 'vocab') setTab('vocab');
    searchBox.value = word;
    lookup(word, false, concealed);
    if (concealed == null && window.scrollY > 80) window.scrollTo(0, 0);
  }
  function renderLens() {
    if (!current) return;
    const w = current,
      ss = stages(w);
    stage = stage % ss.length;
    const k = ss[stage],
      lens = el('vLens');
    lens.replaceChildren();
    lens.dataset.size = w.w.length > 13 ? 'long' : w.w.length > 8 ? 'medium' : 'short';
    lens.classList.toggle('split', k !== 'whole');
    const estimated = w.estimated?.includes(k);
    el('vStage').textContent = title[k] + (estimated ? ' · 自动推算' : '');
    const cue = cues.get(norm(w.w));
    const pieces = k === 'whole' || k === 'context' ? [[w.w, w.ipa]] : w.lens[k];
    let start = 0, sound = 0;
    pieces.forEach(([letters, ipa, meaning], i) => {
      const color = k === 'whole' || k === 'context' ? '' : ipa.includes('ˈ') ? 'stress' : 'c' + (i%4);
      const n = make('span', undefined, 'lenspart ' + color);
      const text = make('span', undefined, 'letters'), audio = make('span', undefined, 'sound');
      start = marked(text, letters, cue, false, start);
      sound = marked(audio, '/' + ipa + '/', cue, true, sound);
      if (k === 'whole' && ss.length === 1 && !w.variants && w.ipa && w.source !== 'local'
          && w.w.length > 1 && !cue) {
        // Highlight pronounced vowels only. Do not imply an uncertain letter boundary.
        audio.replaceChildren();
        for (const token of ('/' + ipa + '/').match(/aɪ|aʊ|eɪ|oʊ|ɔɪ|.ː?/gu))
          audio.append(/^[ɑæeɛəɚɝɜɪiʊuʌɔao]/.test(token) ? make('mark',token) : token);
      }
      n.append(text, audio);
      if (meaning && !hiddenMeaning) n.append(make('span', meaning, 'meaning'));
      lens.append(n);
    });
    el('vWhole').textContent = pieces.length === 1 ? '' : '/' + w.ipa + '/';
    const alternatives = (w.variants || []).map(x => '/' + x.ipa + '/' + (hiddenMeaning ? '' : ' ' + x.cn));
    const other = (w.alt || []).filter(ipa => !w.variants?.some(x => x.ipa === ipa));
    if (other.length) alternatives.push('其他读音 ' + other.map(x => '/' + x + '/').join(' · '));
    el('vAlt').textContent = k === 'whole' ? alternatives.join(' · ') : '';
    const readings = el('readings');
    readings.replaceChildren();
    readings.hidden = k !== 'context';
    if (!readings.hidden) for (const v of w.variants) {
      const row = make('div');
      row.append(make('strong',v.parts.map(p=>p[0]).join('·')+'   /'+v.parts.map(p=>p[1]).join('·')+'/'));
      if (!hiddenMeaning) row.append(make('small',v.cn));
      const sample = make('button',v.cue,'quiet');
      sample.onclick = () => playV(v.cue, false);
      row.append(sample);
      readings.append(row);
    }
    const hint = k === 'context' ? '点例句听语境，系统读音供参考' :
      pieces.some(p=>p[1]==='∅') ? '∅ 不单独发音' :
      w.partsIPA ? '各词单读音标，连读可能不同' :
      k === 'sy' ? 'ˈ 主重音 · ˌ 次重音' : '';
    el('vHint').textContent = ss.length === 1 ? '点击朗读整词' : k === 'whole'
      ? '点击分切并朗读' : [hint, '再点还原'].filter(Boolean).join(' · ');
    lens.setAttribute('aria-label', w.w + '，点击朗读' + (ss.length === 1 ? '' : stage ? '并还原' : '并智能分切'));
    lens.title = '点击朗读 · ' + (Number(el('rate').value) === 1 ? '1.0' : el('rate').value) + '×';
  }
  function exampleIndex(w) {
    if (expansionChoice?.word === w.w) return expansionChoice.index;
    return Math.max(0, w.expansions?.findIndex(full => norm(full) === norm(query)) ?? 0);
  }
  function example() {
    if (!current) return '';
    return practice.example() || current.examples?.[exampleIndex(current)]?.en || current.ex;
  }
  function renderMeaning() {
    if (!current) return;
    el('vMeaning').textContent = hiddenMeaning ? '点击显示释义' : current.cn || '中文释义待补充';
    const i = exampleIndex(current);
    el('vEc').textContent = hiddenMeaning ? '' : current.examples?.[i]?.zh || current.ec || '';
    const expanded = el('vExpansion');
    expanded.hidden = !current.expansions || hiddenMeaning;
    expanded.textContent = '';
    if (!expanded.hidden) {
      for (const [j,full] of current.expansions.entries()) {
        if (current.expansions.length === 1) expanded.textContent = '= ' + full;
        else {
          const b = make('button', full);
          b.setAttribute('aria-pressed', i === j);
          b.title = '查看 ' + full + ' 的例句';
          b.onclick = () => {
            // The example changes within this card, even if a local word pack
            // also contains an entry with the exact spelling of the full form.
            stopCard();
            expansionChoice = {word:current.w, index:j};
            renderWord();
            el('vExpansion').children[j].focus({preventScroll:true});
          };
          expanded.append(b);
        }
      }
    }
  }
  function renderProgress() {
    const vals = Object.keys(db).filter(k => byWord.has(k)).map(k => db[k]);
    const known = vals.filter((x) => x.grade === 'known').length,
      due = vals.filter((x) => x.due && x.due <= Date.now()).length;
    el('vProgress').textContent = '已掌握 ' + known + ' · 待复习 ' + due;
    const label = matchLabels.get(list[index]);
    let count = query ? '匹配 ' + countLabel(list.length) + ' 个词' : countLabel(deck.length) + ' 个词';
    if (query && label === '拼写建议') count = '你是不是想查 ' + list[index].w + '？';
    else if (query && label && chosen) {
      if (label === '词头' && list.length > 1) count = '精确匹配 · ' + list[index].w;
      else if (label !== '词头') count = label + ' · ' + query + ' → ' + list[index].w;
    }
    el('vCount').textContent = count;
    const mode = el('vMode');
    el('scopeName').textContent =
      (mode.value === 'atlas' ? '词光' : mode.selectedOptions[0]?.textContent || '') +
      (el('vTopic').value ? ' · ' + el('vTopic').value : '');
  }
  function renderWord() {
    renderProgress();
    renderResults();
    el('vStudy').hidden = !list.length;
    el('vEmpty').hidden = !!list.length;
    if (!list.length) {
      current = null;
      notes.show('', true);
      practice.show('', true);
      emptyState();
      return;
    }
    el('vRandom').disabled = !query && deck.length < 2;
    current = list[index];
    const w = current;
    el('vPos').textContent = [w.pos || '发音词条', w.cefr || (w.topic === '待补充' ? '待完善' : w.topic)]
      .filter(Boolean)
      .join(' · ');
    el('vStar').textContent = rec(w).star ? '★' : '☆';
    el('vStar').setAttribute('aria-pressed', String(!!rec(w).star));
    renderLens();
    renderMeaning();
    practice.show(w.w,hiddenMeaning);
    notes.show(w.w,hiddenMeaning);
    renderExtras(w);
    el('vColl').replaceChildren();
    el('vCollDetails').hidden = !w.coll.length;
    w.coll.forEach((c) => {
      const row = make('div', undefined, 'vcollrow'),
        a = make('div');
      a.append(make('div', c[0]), make('small', hiddenMeaning ? '' : c[1]));
      const b = make('button', '♪');
      b.title = '朗读 ' + c[0];
      b.setAttribute('aria-label', b.title);
      b.onclick = () => playV(c[0], false);
      const match = byWord.get(norm(c[0]));
      if (match && match !== w) {
        const link = make('button',c[0],'pairLink');
        link.onclick = () => jump(match.w);
        a.firstChild.replaceWith(link);
      }
      row.append(a, b);
      el('vColl').append(row);
    });
    el('vExample').hidden = !example();
    el('vEx').textContent = example() || '';
    el('vEp').textContent = w.ep ? '/' + w.ep + '/' : '';
    el('vPending').hidden = !!w.complete;
    el('vPending').textContent = w.cn
      ? '本词已有简明释义，完整搭配及例句待补充。'
      : '本词已收录音标；中文释义、搭配及例句待补充。';
    showDetailStatus();
    const cue = cues.get(norm(w.w));
    el('soundPeers').hidden = !cue;
    el('soundLinks').replaceChildren();
    el('soundRule').textContent = cue?.message || '';
    for (const peer of cue?.peers || []) {
      const b = make('button'), spelling = make('span'), ipa = make('small');
      marked(spelling, peer.word.w, peer);
      marked(ipa, '/' + peer.word.ipa + '/', peer, true);
      b.append(spelling, ipa);
      b.onclick = () => jump(peer.word.w);
      el('soundLinks').append(b);
    }
    const fam = familyGroups.find((g) => g.includes(w.w.toLowerCase())) || [];
    const related = [...new Set([...fam, ...(w.related || [])])].filter(
      (x) => x.toLowerCase() !== w.w.toLowerCase() && byWord.has(x.toLowerCase()),
    );
    el('vFamilyWrap').hidden = !related.length;
    el('connections').hidden = !cue && !related.length && !w.coll.length;
    el('vFamily').replaceChildren();
    related.forEach((x) => {
      const b = make('button', x);
      b.onclick = () => jump(x);
      el('vFamily').append(b);
    });
    const hasTense = data.some((d) => d[0] === w.w.toLowerCase());
    el('vToTense').hidden = !hasTense;
    el('vIndex').textContent = query
      ? '查词中'
      : countLabel(index + 1) + ' / ' + countLabel(list.length);
    el('vPrev').disabled = el('vNext').disabled = !query && deck.length < 2;
    el('vNext').title = query ? '结束查词并继续学习' : '下一个';
    const r = rec(w);
    el('vReviewInfo').textContent = r.due
      ? '下次复习 ' + new Date(r.due).toLocaleDateString('zh-CN')
      : '尚未评估';
    document
      .querySelectorAll('[data-grade]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.grade === r.grade)));
  }
  function advanceAndRead() {
    if (!current) return;
    const ss = stages(current);
    stage = (stage + 1) % ss.length;
    renderLens();
    playV(current.w, false, true);
  }
  el('vLens').onclick = advanceAndRead;
  el('vMeaning').onclick = () => {
    hiddenMeaning = !hiddenMeaning;
    renderWord();
  };
  el('vPrev').onclick = () => move(-1);
  el('vNext').onclick = () => move(1);
  el('vRandom').onclick = () => move('random');
  el('resumeLesson').onclick = () => showDeck();
  el('revealMatches').onclick = () => {
    chosen = !chosen;
    matchedPage = Math.floor(index / PAGE);
    renderResults();
  };
  el('emptyReturn').onclick = () => (query && deck.length ? showDeck() : begin('all'));
  const searchChanged = () => {
    clearTimeout(typingTimer);
    stopCard();
    if (!searchBox.value.trim()) showDeck();
    else typingTimer = setTimeout(syncLookup, 75);
  };
  searchBox.oninput = (e) => {
    if (!e.isComposing) searchChanged();
  };
  searchBox.oncompositionstart = () => clearTimeout(typingTimer);
  searchBox.oncompositionend = searchChanged;
  searchBox.onfocus = () => {
    if (chosen) {
      chosen = false;
      renderResults();
    }
  };
  searchBox.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      showDeck();
      searchBox.blur();
    } else if (['ArrowUp', 'ArrowDown', 'Enter'].includes(e.key) && searchBox.value.trim()) {
      e.preventDefault();
      syncLookup();
      if (e.key === 'Enter') {
        resultAt(index, true);
        searchBox.blur();
      } else resultAt(index + (e.key === 'ArrowUp' ? -1 : 1));
    }
  };
  el('vMode').onchange = () => {
    refreshTopics();
    filter();
  };
  el('vTopic').onchange = () => filter();
  el('vStar').onclick = () => {
    if (!current) return;
    const key = norm(current.w);
    db[key] = { ...rec(current), star: !rec(current).star };
    save();
    if (el('vMode').value === 'favorites') filter(false);
    else renderWord();
  };
  function playV(txt, slow, headword = false) {
    if (!txt) return;
    if (headword) txt = Gagayu.speech.headwordText(current);
    stopOnline();
    const rate = Number(el(slow ? 'slowRate' : 'rate').value),
      channel = slow ? 'slow' : 'normal';
    if (el('atlasAudio').checked && current?.atlasId && !current.variants?.length && txt === current.w) {
      if (Gagayu.speech.active) stopSpeech();
      const token = ++audioToken;
      const a = new Audio(
        'https://0xlei.tech/words/atlas/audio/us/' + encodeURIComponent(current.atlasId) + '.mp3',
      );
      onlineAudio = a;
      el('vStatus').textContent = '正在尝试词光录音…';
      let failed = false;
      const fallback = () => {
        if (failed || token !== audioToken || onlineAudio !== a) return;
        failed = true;
        a.pause();
        onlineAudio = null;
        speak(txt, rate, channel);
      };
      a.onerror = fallback;
      a.onplaying = () => {
        if (onlineAudio === a && !failed && token === audioToken) el('vStatus').textContent = '词光美式录音 · ' + rate + '×';
      };
      a.onended = () => {
        if (!failed && token === audioToken) {
          onlineAudio = null;
          el('vStatus').textContent = '';
        }
      };
      try {
        a.playbackRate = rate;
        a.play().catch(fallback);
      } catch { fallback(); }
      setTimeout(() => {
        if (token === audioToken && a.readyState < 2) fallback();
      }, 3500);
      return;
    }
    speak(txt, rate, channel);
  }
  el('vEx').tabIndex = 0;
  el('vEx').setAttribute('role', 'button');
  el('vEx').setAttribute('aria-label', '朗读例句');
  el('vEx').onclick = () => playV(example(), false);
  el('vEx').onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      playV(example(), false);
    }
  };
  el('vWordSlow').onclick = () => playV(current?.w, true, true);
  el('vExPlay').onclick = () => playV(example(), false);
  el('vExSlow').onclick = () => playV(example(), true);
  function mirror() {
    for (const [a, b] of [
      ['voice', 'vVoice'],
      ['rate', 'vRate'],
      ['slowRate', 'vSlowRate'],
    ]) {
      const x = el(a),
        y = el(b);
      y.replaceChildren(...[...x.options].map((o) => new Option(o.textContent, o.value)));
      y.value = x.value;
    }
    const n = Number(el('rate').value),
      s = Number(el('slowRate').value),
      fmt = (x) => (x === 1 ? '1.0' : String(x));
    for (const id of ['vExPlay']) el(id).textContent = '▶ ' + fmt(n) + '×';
    el('vWordSlow').textContent = '慢读 ' + fmt(s) + '×';
    for (const id of ['vExSlow']) el(id).textContent = '▶ ' + fmt(s) + '×';
    el('vLens').title = '点击朗读 · ' + fmt(n) + '×';
  }
  for (const [a, b] of [
    ['voice', 'vVoice'],
    ['rate', 'vRate'],
    ['slowRate', 'vSlowRate'],
  ]) {
    el(b).onchange = () => {
      el(a).value = el(b).value;
      updateRate();
      mirror();
    };
    el(a).addEventListener('change', mirror);
  }
  new MutationObserver(mirror).observe(el('voice'), { childList: true });
  new MutationObserver(() => {
    if (onlineAudio || !Gagayu.speech.active && !el('vStatus').textContent) return;
    el('vStatus').textContent = [el('normalStatus').textContent, el('slowStatus').textContent]
      .filter(Boolean)
      .join(' · ');
  }).observe(el('normalStatus'), { childList: true, subtree: true, characterData: true });
  new MutationObserver(() => {
    if (onlineAudio || !Gagayu.speech.active && !el('vStatus').textContent) return;
    el('vStatus').textContent = [el('normalStatus').textContent, el('slowStatus').textContent]
      .filter(Boolean)
      .join(' · ');
  }).observe(el('slowStatus'), { childList: true, subtree: true, characterData: true });
  mirror();
  el('vHide').onchange = () => {
    hiddenMeaning = el('vHide').checked;
    renderWord();
    if (activeTab === 'me') notes.catalog(hiddenMeaning);
  };
  el('vToTense').onclick = () => {
    if (Gagayu.tenseUI.selectVerb(current?.w.toLowerCase())) setTab('tense');
  };
  document.querySelectorAll('[data-grade]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!current) return;
        const key = norm(current.w),
          g = b.dataset.grade,
          r = rec(current),
          day = 86400000;
        let streak = g === 'known' ? (r.streak || 0) + 1 : 0;
        let delay =
          g === 'again' ? 10 * 60000 : g === 'hard' ? day : Math.min(30, 2 ** Math.min(streak, 5)) * day;
        db[key] = { ...r, grade: g, streak, due: Date.now() + delay };
        save();
        move(1, true);
      }),
  );
  el('vExport').onclick = () => {
    const discoveries = notes.snapshot();
    const backup = discoveries.length ? {version:2, progress:db, discoveries} : {version:1, progress:db};
    const a = document.createElement('a'),
      url = URL.createObjectURL(
        new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
      );
    a.href = url;
    a.download = 'Gagayu-English-Lab-progress.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  el('vImportBtn').onclick = () => el('vImport').click();
  el('vImport').onchange = async () => {
    const f = el('vImport').files[0];
    if (!f) return;
    try {
      if (f.size > 16 * 1024 * 1024) throw Error();
      const x = JSON.parse(await f.text());
      if (![1,2].includes(x.version) || !x.progress || typeof x.progress !== 'object' || Array.isArray(x.progress))
        throw Error();
      const savedNotes = x.version === 1 || notes.restore(x.discoveries);
      for (const [name, r] of Object.entries(x.progress)) {
        const key = norm(name);
        if (!key || key.length > 120 || !r || typeof r !== 'object' || Array.isArray(r)) continue;
        const prev = db[key] || {};
        db[key] = {
          star: typeof r.star === 'boolean' ? r.star : !!prev.star,
          grade: ['again', 'hard', 'known'].includes(r.grade) ? r.grade : prev.grade,
          due: Number.isFinite(r.due) && r.due > 0 ? r.due : prev.due,
          streak:
            Number.isInteger(r.streak) && r.streak >= 0 && r.streak < 10000 ? r.streak : prev.streak,
        };
      }
      save();
      filter(false);
      el('vStorage').textContent += ' 已导入记录。' + (!savedNotes ? ' 笔记仅在本页有效，请导出备份。' : '');
    } catch (e) {
      el('vStorage').textContent = '导入失败：请选择本实验室导出的 JSON 记录。';
    }
    el('vImport').value = '';
  };
  el('vLens').addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) advanceAndRead();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (
      activeTab !== 'vocab' ||
      document.body.dataset.focus ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      document.activeElement?.closest(
        'input,select,textarea,summary,[contenteditable="true"],.labnav',
      ) ||
      e.defaultPrevented ||
      e.isComposing
    )
      return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      move(-1);
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      move(1);
    }
    if (e.code === 'Space' && !document.activeElement?.closest('button,[role=button]')) {
      e.preventDefault();
      playV(current?.w, false, true);
    }
  });
  function renderExtras(w) {
    const def = el('vDef');
    def.replaceChildren();
    def.hidden = !(
      w.definition || w.senses?.length ||
      w.atlasSource || w.partsIPA ||
      w.atlasId || w.source === 'local' ||
      w.glossSource?.startsWith('Word Atlas')
    );
    const gloss = w.senses?.find(s=>s.en)?.en || w.definition;
    if (gloss && !practice.example()) def.append(make('p',gloss,'gloss'));
    if (w.definition || w.senses?.length) {
      const d = make('details');
      d.append(make('summary', '英文释义与其他词义'));
      for (const sense of w.senses || []) {
        d.append(
          make('p', [sense.pos, hiddenMeaning ? '' : sense.zh, sense.en,
            sense.source === 'local' ? '本机导入 ' + (sense.pronunciations || []).map(p => '/' + p + '/').join(' ') : ''].filter(Boolean).join(' · ')),
        );
      }
      if (!w.senses?.length) d.append(make('p', w.definition));
      for (const [i,e] of (w.examples || []).entries()) {
        if (e.en === example()) continue;
        if (w.expansions?.[i]) d.append(make('p', w.expansions[i]));
        const b = make('button', e.en, 'quiet');
        b.onclick = () => playV(e.en, false);
        d.append(b, make('p', hiddenMeaning ? '' : e.zh));
      }
      if (w.uk) d.append(make('p', '英式音标 /' + w.uk + '/', 'muted'));
      for (const [label, items] of [
        ['近义词', w.syn],
        ['反义词', w.ant],
      ]) {
        if (!items?.length) continue;
        const group = make('div', undefined, 'vfamily');
        group.append(make('small', label));
        for (const term of items) {
          const exists = byWord.has(term.toLowerCase()),
            node = make(exists ? 'button' : 'span', term);
          if (exists) node.onclick = () => jump(term);
          group.append(node);
        }
        d.append(group);
      }
      def.append(d);
    }
    if (w.ai != null || w.partsIPA)
      def.append(make('small', '词光 · Word Atlas contributors — CC BY 4.0'));
    else if (w.source === 'gagayu') def.append(make('small', 'Gagayu English Lab · CC BY 4.0'));
    else if (w.source === 'local') def.append(make('small', '本机导入 · 待审校'));
    const ins = el('vInsight');
    ins.replaceChildren();
    ins.hidden = hiddenMeaning || !!practice.example() || !(w.tip || w.atlasTip);
    if (!ins.hidden) {
      ins.className = 'insight';
      ins.append(
        make(
          'h2',
          w.lensType === 'Native Lens'
            ? '母语视角 · 为什么这样说？'
            : w.lensType === 'Language Lens'
              ? '语言透镜 · 为什么这样理解？'
              : '用法提示',
        ),
        make('p', w.tip || w.atlasTip),
      );
    }
    const group = Gagayu.compareGroups.find((g) => g.words.some((x) => x.w === w.w));
    const compare = el('vCompare');
    compare.hidden = !group;
    compare.open = false;
    const body = el('vCompareBody');
    body.replaceChildren();
    if (group) {
      compare.querySelector('summary').textContent =
        '易混词辨析 · ' + group.words.map((x) => x.w).join(' / ');
      body.append(make('small', '核心语义不同，具体场景可能重叠。'));
      for (const e of group.words) {
        const row = make('div', undefined, 'compareline'),
          b = make('button', e.w);
        b.onclick = () => jump(e.w);
        row.append(
          b,
          make('small', byWord.get(e.w)?.ipa ? '/' + byWord.get(e.w).ipa + '/' : ''),
          make('p', hiddenMeaning ? '' : e.focus),
        );
        const ex = make('button', e.ex, 'compareExample');
        ex.title = '点击朗读';
        ex.onclick = () => playV(e.ex, false);
        row.append(ex, make('small', hiddenMeaning ? '' : e.cn));
        body.append(row);
      }
    }
  }
  function renderCounts() {
    el('mCounts').textContent =
      W.length.toLocaleString() +
      ' 张词卡 · 收藏 ' + W.filter(w=>rec(w).star).length +
      ' · 已学 ' + W.filter(w=>rec(w).grade).length;
    el('atlasReset').disabled = !pack;
  }
  function renderReview() {
    const saved = W.filter((w) => rec(w).star),
      due = W.filter((w) => rec(w).due && rec(w).due <= Date.now());
    el('rDue').textContent = due.length;
    el('rSaved').textContent = saved.length;
    el('rKnown').textContent = W.filter((w) => rec(w).grade === 'known').length;
    el('rStart').disabled = !due.length;
    el('rFavorites').disabled = !saved.length;
    const root = el('rList');
    root.replaceChildren();
    const combined = [...new Set([...due, ...saved])];
    if (!combined.length)
      root.append(make('p', '还没有收藏或到期词汇。探索时点击 ☆ 即可收藏。', 'muted'));
    for (const w of combined.slice(0, 100)) {
      const b = make('button');
      b.append(make('span', w.w), make('small', el('vHide').checked ? '' : w.cn || '释义待补充'));
      b.onclick = () => begin(due.includes(w) ? 'review' : 'favorites', w.w);
      root.append(b);
    }
  }
  function begin(mode, word) {
    el('vMode').value = mode;
    el('vTopic').value = '';
    refreshTopics();
    syncDeck(false);
    showDeck(
      word
        ? Math.max(
            0,
            deck.findIndex((w) => w.w === word),
          )
        : 0,
    );
    setTab('vocab');
    el('filters').open = false;
    window.scrollTo(0, 0);
  }
  el('rStart').onclick = () => begin('review');
  el('rFavorites').onclick = () => begin('favorites');
  el('studyAtlas').onclick = () => begin('atlas');
  let detailState = 'loading';
  const countLabel = (n) => n.toLocaleString('en-US');
  function showDetailStatus() {
    const incomplete =
      current?.ai != null && !Gagayu.atlasReady && !(current.ex && current.coll?.length);
    if (incomplete) {
      el('vPending').hidden = false;
      el('vPending').textContent =
        detailState === 'failed' ? '例句暂时无法加载，你仍可继续查词。' : '正在加载例句和搭配…';
    }
    el('detailRetry').hidden = !incomplete || detailState !== 'failed';
    el('atlasRetry').hidden = detailState !== 'failed';
    el('atlasLoad').textContent =
      detailState === 'failed' ? '例句和搭配加载失败，单词和释义仍然可用。' : '';
    el('atlasLoad').hidden = !el('atlasLoad').textContent;
  }
  Gagayu.detailStatus = (state) => {
    detailState = state;
    showDetailStatus();
  };
  Gagayu.enrich = (rows) => {
    if (Gagayu.atlasReady) return;
    if (
      !Array.isArray(rows) ||
      rows.length !== atlasSize ||
      !rows.every((row) => Array.isArray(row) && row.length === 8)
    )
      throw Error('词库数据不完整');
    const compareOpen = el('vCompare').open;
    const oldWord = current?.w;
    for (const w of baseWords) {
      if (w.ai == null) continue;
      const [senses, examples, coll, related, tip, uk, syn, ant] = rows[w.ai];
      w.senses = senses.map(([pos, zh, en]) => ({ pos, zh, en, source: 'atlas' }));
      w.examples = examples.map(([en, zh]) => ({ en, zh }));
      w.definition = w.senses.map((s) => s.en).join(' • ');
      if (w.ex && w.ec) {
        w.examples = w.examples.filter((e) => e.en !== w.ex);
        w.examples.unshift({ en: w.ex, zh: w.ec });
      } else {
        w.ex = w.examples[0].en;
        w.ec = w.examples[0].zh;
        w.ep = '';
      }
      const used = new Set(w.coll.map((c) => c[0].toLowerCase()));
      for (const pair of coll)
        if (!used.has(pair[0].toLowerCase())) {
          w.coll.push(pair);
          used.add(pair[0].toLowerCase());
        }
      w.related = [...new Set([...(w.related || []), ...related])];
      w.uk = uk;
      w.syn = syn;
      w.ant = ant;
      w.atlasTip = tip;
      w.atlasSource = true;
    }
    Gagayu.atlasReady = true;
    detailState = 'ready';
    applyPack(pack);
    if (current?.w === oldWord && compareOpen) el('vCompare').open = true;
    showDetailStatus();
  };
  function applyPack(p) {
    pack = p;
    W = p?.words?.length ? Gagayu.atlas.merge(baseWords, p.words) : baseWords;
    lex = Gagayu.lexicon.create(W, data);
    byWord = lex.byWord;
    refreshTopics();
    filter(false);
    renderCounts();
    if (activeTab === 'review') renderReview();
    if (activeTab === 'me') notes.reconnect();
  }
  let importing = false;
  el('atlasPick').onclick = () => el('atlasFile').click();
  el('atlasFile').onchange = async () => {
    const f = el('atlasFile').files[0];
    if (!f || importing) return;
    importing = true;
    el('atlasPick').disabled = true;
    try {
      if (f.size > 40 * 1024 * 1024) throw Error('文件过大（上限 40 MB）');
      el('atlasStatus').textContent = '正在读取…';
      const p = Gagayu.atlas.convert(JSON.parse(await f.text()));
      applyPack(p);
      let durable = true;
      try {
        await Gagayu.atlas.save(p);
      } catch (e) {
        durable = false;
      }
      el('atlasStatus').textContent =
        '已导入 ' +
        p.words.length +
        ' 条有效记录，跳过 ' +
        p.skipped +
        ' 条。去重后共 ' +
        W.length +
        ' 个词条。' +
        (durable ? '已保存到当前浏览器。' : '仅本次会话可用；浏览器禁止持久存储。');
    } catch (e) {
      el('atlasStatus').textContent = '导入失败：' + e.message;
    } finally {
      importing = false;
      el('atlasPick').disabled = false;
      el('atlasFile').value = '';
    }
  };
  el('atlasReset').onclick = async () => {
    try {
      await Gagayu.atlas.clear();
      applyPack(null);
      el('atlasStatus').textContent = '已移除本机扩展，内置词库和学习记录均已保留。';
    } catch (e) {
      applyPack(null);
      el('atlasStatus').textContent = '本次会话已移除，但无法确认浏览器持久数据已清除。';
    }
  };
  el('atlasAudio').onchange = () => {
    stopOnline();
  };
  const notes = Gagayu.discoveries.mount(jump, key => byWord.has(key));
  const practice = Gagayu.practice.mount(jump, playV);
  Gagayu.updates.mount(jump);
  filter();
  setTab(document.body.dataset.focus ? 'tense' : 'vocab');
  renderCounts();
  Gagayu.atlas
    .load()
    .then((p) => {
      if (p?.words?.length && !importing && !pack) {
        applyPack(p);
        el('atlasStatus').textContent = '已恢复本机词库，去重后共 ' + countLabel(W.length) + ' 个词条。';
      }
    })
    .catch(() => {});
})();
