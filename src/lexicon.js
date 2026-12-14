(() => {
  const normalize = (s) =>
    String(s ?? '')
      .normalize('NFKC')
      .trim()
      .toLowerCase();
  function create(words, verbs) {
    const byWord = new Map(words.map((w) => [normalize(w.w), w]));
    const forms = new Map();
    for (const d of verbs) {
      for (const f of d.slice(0, 5)) {
        const k = normalize(f);
        if (!forms.has(k)) forms.set(k, new Set());
        forms.get(k).add(d[0]);
      }
    }
    const indexed = words.map((w) => ({
      w,
      key: normalize(w.w),
      cn: normalize(w.cn),
      firstCn: normalize(w.cn).split('；', 1)[0],
      extraCn: normalize((w.senses || []).map((s) => s.zh).join('；')),
      text: normalize(
        [
          w.w,
          w.pos,
          w.ex,
          w.ec,
          ...(w.examples || []).slice(1).flatMap((e) => [e.en, e.zh]),
          w.tip,
          w.atlasTip,
          w.compare,
          ...(w.related || []),
          ...(w.senses || []).map((s) => s.en),
          ...(w.coll || []).flat(),
          ...(w.variants || []).map((v) => v.cn),
        ].join(' '),
      ),
    }));
    function search(input) {
      const q = normalize(input);
      if (!q) return words.slice();
      const lemmas = new Set(forms.get(q) || []);
      if (/^[a-z]+$/.test(q)) {
        const candidates = [];
        if (q.endsWith('ies')) candidates.push(q.slice(0, -3) + 'y');
        if (q.endsWith('es')) candidates.push(q.slice(0, -2));
        if (q.endsWith('s')) candidates.push(q.slice(0, -1));
        for (const suffix of ['ing', 'ed'])
          if (q.endsWith(suffix)) {
            const b = q.slice(0, -suffix.length);
            candidates.push(b, b + 'e');
            if (b.length > 2 && b.at(-1) === b.at(-2)) candidates.push(b.slice(0, -1));
          }
        for (const c of candidates)
          if (byWord.has(c) && /动词|verb|\bv\b/i.test(byWord.get(c).pos || '')) lemmas.add(c);
      }
      const buckets = Array.from({ length: 7 }, () => []);
      for (const e of indexed) {
        let rank =
          e.key === q
            ? 0
            : lemmas.has(e.key)
              ? 1
              : e.cn === q || e.firstCn === q
                ? 2
                : e.key.startsWith(q)
                  ? 3
                  : e.cn.includes(q) || e.extraCn.includes(q)
                    ? 4
                    : e.key.includes(q)
                      ? 5
                      : e.text.includes(q)
                        ? 6
                        : 99;
        if (rank < 99) buckets[rank].push(e.w);
      }
      return buckets.flat();
    }
    function stages(w) {
      return ['whole', ...['sy', 'mo', 'ph'].filter((k) => Array.isArray(w[k]) && w[k].length > 1)];
    }
    return { byWord, search, stages };
  }
  Gagayu.lexicon = { create };
})();
