(() => {
  const normalize = (s) => String(s ?? '').normalize('NFKC').trim().toLowerCase()
    .replace(/\s+/gu, ' ').replace(/[’‘]/g, "'").replace(/[‐‑]/g, '-');
  const exceptions = {
    be: 'am is are was were being been', have: 'has had having', do: 'does did done doing',
    go: 'went gone goes going', child: 'children', mouse: 'mice', man: 'men', woman: 'women',
    person: 'people', tooth: 'teeth', foot: 'feet', goose: 'geese', leaf: 'leaves', life: 'lives',
    good: 'better best', bad: 'worse worst', fly: 'flew flown', speak: 'spoke spoken',
    build: 'built', teach: 'taught', bring: 'brought', think: 'thought', understand: 'understood',
    know: 'knew known', find: 'found', hear: 'heard', lose: 'lost', feel: 'felt', give: 'gave given',
    begin: 'began begun', fall: 'fell fallen', leave: 'left', pay: 'paid', sell: 'sold',
    choose: 'chose chosen', break: 'broke broken', draw: 'drew drawn', win: 'won',
  };
  // A one-character gloss can refer to both sides of the same sentence.
  const pronouns = new Map(Object.entries({
    我: ['i', 'me'], 你: ['you'], 他: ['he', 'him'], 她: ['she', 'her'], 它: ['it'],
    我们: ['we', 'us'], 你们: ['you'], 他们: ['they', 'them'], 她们: ['they', 'them'],
    它们: ['they', 'them'], 我的: ['my', 'mine'], 你的: ['your', 'yours'],
    你们的: ['your', 'yours'], 他的: ['his'], 她的: ['her', 'hers'], 它的: ['its'],
    我们的: ['our', 'ours'], 他们的: ['their', 'theirs'], 她们的: ['their', 'theirs'],
    它们的: ['their', 'theirs'],
  }));
  // One insertion, deletion, replacement or adjacent transposition.
  function near(a,b) {
    if (Math.abs(a.length-b.length)>1) return false;
    let i=0;
    while (i<a.length && a[i]===b[i]) i++;
    if (a.length!==b.length) return a.length>b.length
      ? a.slice(i+1)===b.slice(i) : b.slice(i+1)===a.slice(i);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }
  function create(words, verbs) {
    const byWord = new Map(words.map((w) => [normalize(w.w), w]));
    const forms = new Map();
    function link(form, lemma) {
      const k = normalize(form);
      if (!forms.has(k)) forms.set(k, new Set());
      forms.get(k).add(normalize(lemma));
    }
    for (const d of verbs) for (const f of d.slice(0, 5)) link(f, d[0]);
    for (const [lemma, values] of Object.entries(exceptions))
      for (const f of values.split(' ')) link(f, lemma);
    const indexed = words.map((w) => ({
      w,
      key: normalize(w.w),
      expanded: (w.expansions || []).map(normalize),
      meanings: normalize(w.cn).split(/[；;、]/).map((s) => s.trim()),
      pairs: (w.coll || []).flat().map(normalize),
      text: normalize([
        w.pos, w.ex, w.ec, ...(w.examples || []).slice(1).flatMap((e) => [e.en, e.zh]),
        w.tip, w.atlasTip, w.compare, ...(w.related || []),
        ...(w.senses || []).flatMap((s) => [s.en, s.zh]), ...(w.variants || []).map((v) => v.cn),
      ].join(' ')),
    }));
    function lookup(input) {
      const q = normalize(input);
      const labels = new Map();
      if (!q) return { items: words.slice(), labels };
      const priority = pronouns.get(q) || [];
      const lemmas = new Set(forms.get(q) || []);
      const [head, ...tail] = q.split(' ');
      const add = (root, re) => {
        const candidate = [root, ...tail].join(' ');
        if (re.test(byWord.get(candidate)?.pos || '')) lemmas.add(candidate);
      };
      if (/^[a-z]+$/.test(head)) {
        if (tail.length) for (const lemma of forms.get(head) || []) add(lemma, /v\.|动词/);
        const inflected = /\b[nv]\.|verb|noun|动词|名词/i;
        if (head.endsWith('ies')) add(head.slice(0,-3)+'y', inflected);
        if (head.endsWith('es')) add(head.slice(0,-2), inflected);
        if (head.endsWith('s')) add(head.slice(0,-1), inflected);
        for (const suffix of ['ing','ed','er','est']) {
          if (!head.endsWith(suffix)) continue;
          const root = head.slice(0,-suffix.length);
          const pos = ['ing','ed'].includes(suffix) ? /\bv\.|动词|verb/i : /adj\.|形容词/i;
          add(root, pos);
          add(root+'e', pos);
          if (/ied$|ier$|iest$/.test(head)) add(root.slice(0,-1)+'y',pos);
          if (root.length > 2 && root.at(-1) === root.at(-2)) add(root.slice(0,-1),pos);
        }
      }
      // Keep an exact answer separate from suggestions and incidental matches.
      // Scanning examples for a single letter makes almost every card a hit.
      const initial = /^[a-z]$/.test(q);
      const names = ['词头', '代词', '代词', '缩写', '词形', '释义', '搭配', '前缀', '释义', '拼写', '搭配', '正文'];
      const buckets = names.map(() => []);
      for (const e of indexed) {
        const preferred = priority.indexOf(e.key);
        const rank = e.key === q ? 0 : preferred !== -1 ? 1 + preferred :
          e.expanded.includes(q) ? 3 : lemmas.has(e.key) ? 4 :
          e.meanings.includes(q) ? 5 : e.pairs.includes(q) ? 6 :
          e.key.startsWith(q) ? 7 : initial ? -1 :
          e.meanings.some((s) => s.includes(q)) ? 8 :
          e.key.includes(q) ? 9 : e.pairs.some((s) => s.includes(q)) ? 10 :
          e.text.includes(q) ? 11 : -1;
        if (rank >= 0) {
          labels.set(e.w, names[rank]);
          buckets[rank].push(e.w);
        }
      }
      if (/^[a-z]{4,32}$/.test(q) && !buckets.slice(0,8).some(b=>b.length)) {
        const guesses = indexed.filter(e=>/^[a-z]+$/.test(e.key) && near(q,e.key))
          .sort((a,b)=>Number(!!b.w.starter)-Number(!!a.w.starter)).slice(0,4).map(e=>e.w);
        for (const w of guesses) labels.set(w,'拼写建议');
        if (guesses.length)
          return { items: [...new Set([...guesses,...buckets.flat()])], labels };
      }
      return { items: buckets.flat(), labels };
    }
    return { byWord, lookup, search: (q) => lookup(q).items, stages: Gagayu.wordLens.stages };
  }
  Gagayu.lexicon = { create, normalize };
})();
