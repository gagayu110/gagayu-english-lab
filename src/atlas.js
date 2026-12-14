(() => {
  const clean = (v, max = 3000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const norm = (s) => clean(s).normalize('NFKC').toLowerCase();
  const ipa = (s) => clean(s, 160).replace(/^\/+|\/+$/g, '');
  const ipaNorm = (s) => s.replace(/[ˈˌː. ∅]/g, '').replace(/g/g, 'ɡ');
  function convert(raw) {
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > 40000)
      throw Error('需要 Word Atlas 词条数组（1–40000 条）');
    let out = [],
      seen = new Set(),
      skipped = 0;
    for (const r of raw) {
      if (!r || typeof r !== 'object') {
        skipped++;
        continue;
      }
      const w = clean(r.w, 120),
        id = clean(r.id, 120),
        us = ipa(r.us),
        senses = Array.isArray(r.senses)
          ? r.senses
              .slice(0, 20)
              .map((s) => ({ pos: clean(s?.pos, 40), zh: clean(s?.zh, 500), en: clean(s?.en, 700) }))
              .filter((s) => s.zh || s.en)
          : [];
      let cn = senses
        .map((s) => s.zh)
        .filter(Boolean)
        .join('；');
      if (!w || !us || !cn || !senses.length || seen.has(norm(w))) {
        skipped++;
        continue;
      }
      seen.add(norm(w));
      const examples = (Array.isArray(r.ex) ? r.ex : [])
        .slice(0, 6)
        .map((e) => ({ en: clean(e?.en, 500), zh: clean(e?.zh, 500) }))
        .filter((e) => e.en && e.zh);
      const coll = (Array.isArray(r.col) ? r.col : [])
        .slice(0, 12)
        .map((c) => clean(c, 500).split(/[｜|]/))
        .filter((c) => c.length >= 2 && c[0].trim() && c[1].trim())
        .map((c) => [c[0].trim(), c.slice(1).join('｜').trim()]);
      const related = (Array.isArray(r.fam) ? r.fam : [])
        .slice(0, 20)
        .map((x) => clean(x, 120).replace(/\s*\([^)]*\)\s*$/, ''))
        .filter(Boolean);
      out.push({
        w,
        ipa: us,
        uk: ipa(r.uk),
        cn,
        pos: [...new Set(senses.map((s) => s.pos).filter(Boolean))].join(' / '),
        senses,
        definition: senses
          .map((s) => s.en)
          .filter(Boolean)
          .join(' • '),
        topic: clean(r.topic, 60) || '导入词库',
        cefr: clean(r.cefr, 8),
        ex: examples[0]?.en || '',
        ec: examples[0]?.zh || '',
        ep: '',
        examples,
        coll,
        related,
        atlasTip: clean(r.tip, 1500),
        alt: [],
        rank: 100000,
        complete: !!(examples.length && coll.length),
        glossSource: 'Word Atlas · AI 生成，待审校',
        atlasId: /^[a-zA-Z0-9_-]+$/.test(id) ? id : '',
      });
    }
    if (!out.length) throw Error('未找到有效词条；请选择官方 word-atlas.json');
    return { words: out, skipped };
  }
  function merge(base, imported) {
    const result = base.map((w) => ({ ...w })),
      map = new Map(result.map((w, i) => [norm(w.w), i]));
    for (const w of imported) {
      const i = map.get(norm(w.w));
      if (i === undefined) {
        map.set(norm(w.w), result.length);
        result.push(w);
        continue;
      }
      const old = result[i],
        same = ipaNorm(old.ipa) === ipaNorm(w.ipa);
      const merged = {
        ...old,
        atlasId: same ? w.atlasId : '',
        atlasTip: w.atlasTip,
        atlasSource: true,
        cefr: w.cefr,
        uk: w.uk,
        senses: w.senses,
        definition: w.definition,
        related: [...new Set([...(old.related || []), ...w.related])],
        cn: old.cn || w.cn,
        pos: old.pos || w.pos,
        examples: old.ex
          ? [{ en: old.ex, zh: old.ec }, ...w.examples.filter((x) => x.en !== old.ex)]
          : w.examples,
        ex: old.ex || w.ex,
        ec: old.ex ? old.ec : w.ec,
        ep: old.ep || '',
        coll: [...new Map([...(old.coll || []), ...w.coll].map((c) => [c[0], c])).values()].slice(0, 12),
        glossSource: old.cn ? old.glossSource : w.glossSource,
      };
      merged.complete = !!(merged.cn && merged.ex && merged.ec && merged.coll.length);
      if (!same) {
        merged.alt = [...new Set([...(old.alt || []), w.ipa])];
      }
      result[i] = merged;
    }
    return result;
  }
  function store(mode, action) {
    return new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(Error('IndexedDB 不可用'));
        return;
      }
      const req = indexedDB.open('gagayu-lexicon-002', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('packs');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        let tx;
        try {
          tx = db.transaction('packs', mode);
          const r = action(tx.objectStore('packs'));
          tx.oncomplete = () => {
            db.close();
            resolve(r.result);
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error || Error('事务中断'));
          };
        } catch (e) {
          db.close();
          reject(e);
        }
      };
    });
  }
  Gagayu.atlas = {
    convert,
    merge,
    load: () => store('readonly', (s) => s.get('atlas')),
    save: (x) => store('readwrite', (s) => s.put(x, 'atlas')),
    clear: () => store('readwrite', (s) => s.delete('atlas')),
  };
})();
