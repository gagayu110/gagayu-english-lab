(() => {
  const clean = (v, max = 3000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const norm = Gagayu.lexicon.normalize;
  const ipa = (s) => clean(s, 160).replace(/^\/+|\/+$/g, '');
  const ipaNorm = (s) => ipa(s).normalize('NFC').replace(/g/g, 'ɡ');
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
      if (!w || !us || !cn || !senses.length) {
        skipped++;
        continue;
      }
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
      const match = JSON.stringify([norm(w), ipaNorm(us), senses, examples, coll, ipa(r.uk), related, clean(r.tip,1500)]);
      if (seen.has(match)) {
        skipped++;
        continue;
      }
      seen.add(match);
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
        source: 'local',
        complete: !!(examples.length && coll.length),
        glossSource: '本机导入 · 待审校',
        atlasId: /^[a-zA-Z0-9_-]+$/.test(id) ? id : '',
      });
    }
    if (!out.length) throw Error('未找到有效词条；请选择官方 word-atlas.json');
    return { words: merge([], out), skipped };
  }
  function unique(items, signature) {
    const seen = new Map();
    for (const item of items) {
      const key = signature(item);
      if (!seen.has(key)) seen.set(key, item);
    }
    return [...seen.values()];
  }
  const pairKey = (pair) => JSON.stringify(pair.map(norm));
  const senseKey = (s) => [s.pos, s.zh, s.en].map(norm).join('\n');
  // Gather by headword before folding. Do not mutate the pinned records, even
  // when an old IndexedDB pack is restored before the detail script arrives.
  function merge(base, imported) {
    const map = new Map(base.map(w => [norm(w.w), w]));
    const groups = new Map();
    for (const entry of imported) {
      if (!entry || !clean(entry.w) || !ipa(entry.ipa) || !clean(entry.cn)) continue;
      const key = norm(entry.w);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    }
    for (const [key, rows] of groups) {
      const builtin = map.get(key);
      const old = builtin || { ...rows[0], source: 'local', ai: undefined, starter: false,
        atlasId: /^[a-zA-Z0-9_-]+$/.test(rows[0].atlasId || '') ? rows[0].atlasId : '', lens: undefined, variants: undefined, estimated: undefined };
      const all = builtin ? [builtin, ...rows] : rows;
      const senses = new Map();
      for (const row of all) {
        for (const sense of row.senses || []) {
          const id = senseKey(sense);
          const first = senses.get(id);
          const source = row === builtin ? (row.source || 'atlas') : 'local';
          const item = first || { ...sense, source, sources: [], pronunciations: [] };
          if (!item.sources.includes(source)) item.sources.push(source);
          const ipas = sense.pronunciations || (row.variants ? [] : [row.ipa]);
          for (const sound of ipas)
            if (!item.pronunciations.some(p => ipaNorm(p) === ipaNorm(sound))) item.pronunciations.push(sound);
          senses.set(id,item);
        }
      }
      const list = [...senses.values()];
      const coll = unique(all.flatMap(r => r.coll || []), pairKey);
      const examples = unique(all.flatMap(r => r.examples || []), e => pairKey([e.en,e.zh]));
      const alt = unique(all.flatMap(r => [r.ipa, ...(r.alt || [])]), ipaNorm).slice(1);
      const cn = unique(all.flatMap(r => r.cn.split('；')).filter(Boolean), norm).join('；');
      const pos = unique(all.flatMap(r => (r.pos || '').split(' / ')).filter(Boolean), norm).join(' / ');
      map.set(key, {
        ...old, alt, cn, pos, senses: list, definition: list.map(s=>s.en).filter(Boolean).join(' • '),
        related: unique(all.flatMap(r=>r.related || []), norm), examples, coll,
        ex: old.ex || examples[0]?.en || '', ec: old.ec || examples[0]?.zh || '',
        uk: old.uk || rows.find(r=>r.uk)?.uk || '',
        atlasTip: old.atlasTip || rows.find(r=>r.atlasTip)?.atlasTip || '',
        complete: !!(old.complete || (cn && examples.length && coll.length)),
        localSources: rows.map(r=>({ source: 'local', id: r.atlasId || '', ipa: r.ipa,
          senses: (r.senses || []).map(senseKey), coll: (r.coll || []).map(pairKey),
          examples: (r.examples || []).map(e => pairKey([e.en,e.zh])) })),
      });
    }
    return [...map.values()];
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
