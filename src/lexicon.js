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
      meanings: normalize(w.cn).split(/[；;、]/).map((s) => s.trim()),
      pairs: (w.coll || []).flat().map(normalize),
      text: normalize([
        w.pos, w.ex, w.ec, ...(w.examples || []).slice(1).flatMap((e) => [e.en, e.zh]),
        w.tip, w.atlasTip, w.compare, ...(w.related || []),
        ...(w.senses || []).flatMap((s) => [s.en, s.zh]), ...(w.variants || []).map((v) => v.cn),
      ].join(' ')),
    }));
    function search(input) {
      const q = normalize(input);
      if (!q) return words.slice();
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
      const buckets = Array.from({length: 9}, () => []);
      for (const e of indexed) {
        const rank = e.key === q ? 0 : lemmas.has(e.key) ? 1 :
          e.meanings.includes(q) ? 2 : e.pairs.includes(q) ? 3 :
          e.key.startsWith(q) ? 4 : e.meanings.some((s) => s.includes(q)) ? 5 :
          e.key.includes(q) ? 6 : e.pairs.some((s) => s.includes(q)) ? 7 :
          e.text.includes(q) ? 8 : -1;
        if (rank >= 0) buckets[rank].push(e.w);
      }
      return buckets.flat();
    }
    return { byWord, search, stages: Gagayu.wordLens.stages };
  }
  Gagayu.lexicon = { create, normalize };
})();
