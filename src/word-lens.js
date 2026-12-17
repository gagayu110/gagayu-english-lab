
(() => {
  // Phone boundaries matter: a split inside /tʃ/ or /aɪ/ must fail even when
  // concatenating the raw strings would give the original text.
  const phones = (ipa) =>
    ipa.split(/\s+/).flatMap(part => part.replace(/[.∅]/g, '').match(/tʃ|dʒ|aɪ|aʊ|eɪ|oʊ|ɔɪ|.ː?/gu) || []);
  const modes = ['ch', 'sy', 'mo', 'ph'];
  function valid(word, mode, parts) {
    if (!modes.includes(mode) || !Array.isArray(parts) || parts.length < 2 || !word.ipa)
      return false;
    if (!parts.every((part) => Array.isArray(part) && typeof part[0] === 'string' &&
        part[0].trim() && typeof part[1] === 'string' && part[1].trim() &&
        (!part[1].includes('∅') || (mode === 'ph' && part[1] === '∅')))) return false;
    if (parts.map(([text]) => text).join('') !== word.w) return false;
    const all = phones(word.ipa);
    const split = parts.flatMap(([,ipa]) => phones(ipa));
    if (split.length !== all.length || split.some((sound, i) => sound !== all[i])) return false;
    if (mode === 'sy') return parts.every(([,ipa]) =>
      !/[ˈˌ]/.test(ipa.slice(1)) && (phones(ipa).filter(t => /^[ɑæeɛəɚɝɜɪiʊuʌɔao]/.test(t)).length === 1 ||
      /^(fl|bl|tl|kl|pl|vl|sl|dl)$/.test(ipa)));
    if (mode === 'mo') return parts.every((p) => typeof p[2] === 'string' && p[2].trim());
    if (mode === 'ch') return parts.map(([,ipa]) => ipa).join(' ') === word.ipa &&
      parts.every(([text,ipa]) => text.trim().replace(/-$/, '').split(/[\s-]+/).length === ipa.split(' ').length);
    return true;
  }
  function stages(word) {
    const result = ['whole'];
    if (word.variants?.length) {
      return word.variants.every(v=>valid({w:word.w,ipa:v.ipa},'ph',v.parts))
        ? ['whole','context'] : result;
    }
    if (!word.lens) return result;
    for (const mode of modes)
      if (valid(word, mode, word.lens[mode])) return ['whole',mode];
    return result;
  }
  const norm = s => String(s).toLowerCase().trim().replace(/[’‘]/g,"'");
  const plain = s => s.replace(/[ˌˈ. ]/g,'');
  // Display only one active spelling pattern at a time. A colour boundary is
  // not a syllable break. Every family below has a spelling AND a sound test.
  const examples = [
    ['igh',/igh(t)?$/, /aɪt?$/, 'igh 在这些词里都读 /aɪ/。', 'night light right fight sight bright tight flight high sigh'],
    ['arry', /arry$/, /æri$/, '只换开头，后面的 arry 还是读 /æri/。', 'carry marry',true],
    ['gry', /gry$/, /ŋɡri$/, '听第二拍，gry 都读 /ɡri/。', 'angry hungry'],
    ['rry', /rry$/, /ri$/, '结尾 rry 读 /ri/，留意前面的元音。', 'sorry lorry carry marry hurry worry berry'],
    ['ai', /ai[nldmt]$/, /eɪ[nldmt]$/, 'ai 在这些词里都读 /eɪ/。', 'rain train pain main gain chain tail mail'],
    ['oa', /oa[tldknp]$/, /oʊ[tldknp]$/, 'oa 在这些词里都读 /oʊ/。', 'boat coat goat road soap float load'],
    ['ee', /ee[a-z]*$/, /iː[^ɑæeɛəɚɝɜɪiʊuʌɔao]*$/, '看两个 e，听一个长音 /iː/。', 'sheep sleep green tree see feet need'],
    ['oo', /oo[kdt]$/, /ʊ[kdt]$/, '这里的 oo 读短音 /ʊ/。', 'book cook look good foot wood'],
    ['oo', /oo[mdtln]$/, /uː[mdtln]$/, '这里的 oo 读长音 /uː/。', 'moon soon food school cool pool room'],
    ['ay', /ay$/, /eɪ$/, '结尾的 ay 都读 /eɪ/。', 'play day stay say may way pay'],
    ['bb', /bb/, /b/, '写两个 b，只发一次 /b/。', 'rabbit hobby rubber ribbon cabbage bubble',true],
    ['help', /^help/, /^help/, '认出 help，再看词尾怎样改变意思。','helpful helpless help helper',true],
    ['tooth', /^tooth/, /^tuːθ/, '看到 tooth，想一想这个词和牙齿有什么关系。','toothbrush tooth toothpaste toothache',true],
    ['stairs', /stairs$/, /sterz$/, '认出 stairs，再看方向是向上还是向下。','upstairs downstairs stairs',true],
    ['ese', /ese$/, /iːz$/, '这些词的结尾 -ese 都读 /iːz/。','Japanese Chinese Portuguese Vietnamese Cantonese',true],
    ['ian',/ian$/, /iən$/, '听结尾的 /iən/，留意前一拍的重音。','Australian Canadian Italian Indian'],
    ['or', /or[tds][a-z]*$/, /ɔːr[tds]/, '这里的 or 读 /ɔːr/。','horse short sport north fork born',true],
    ['tion', /tion$/, /ʃən$/, '这些词里的 tion 读 /ʃən/。','station nation action information attention education'],
    ['ful', /ful$/, /fəl$/, '结尾的 -ful 轻轻读 /fəl/。','careful useful beautiful painful hopeful'],
    ['less', /less$/, /ləs$/, '-less 常表示缺少某样东西。','careless homeless useless endless harmless'],
    ['ly', /ly$/, /li$/, '这些词结尾的 -ly 都读 /li/。','quickly slowly really easily finally'],
    ['all', /all$/, /ɔːl$/, '结尾 all 读 /ɔːl/。','small tall wall ball call fall'],
    ['y', /[^aeiou]y$/, /i$/, '这些词最后的 y 都读 /i/。','pretty happy sunny lucky easy funny very'],
    ['air', /air$/, /er$/, '同一个 air，听结尾的 /er/。','hair fair chair pair air'],
    ['ow',/ow$/, /oʊ$/, '这组 ow 读 /oʊ/。','snow grow low show slow know'],
    ['ow',/ow$/, /aʊ$/, '这组 ow 读 /aʊ/。','now how cow wow'],
    ['sh', /^sh/, /^ʃ/, '词首的 sh 读 /ʃ/。','ship shop she short sharp'],
    ['ch', /^ch/, /^tʃ/, '词首的 ch 读 /tʃ/。','chair cheese child change choose'],
    ['ing',/ing$/, /ɪŋ$/, '结尾的 ing 都读 /ɪŋ/。','reading morning running interesting swimming'],
    ['er',/er$/, /ər$/, '这些词的最后一拍都有 /ər/。','teacher sister mother brother father water'],
  ];
  // Keep the spelling cue and the sound cue on the same part, even when
  // the highlighted spelling spans two syllables (carry, rabbit).
  const sounds={igh:'aɪ',arry:'æri',gry:'ɡri',rry:'ri',ai:'eɪ',oa:'oʊ',ee:'iː',
    ay:'eɪ',bb:'b',help:'help',tooth:'tuːθ',stairs:'sterz',ese:'iːz',ian:'iən',
    or:'ɔːr',tion:'ʃən',ful:'fəl',less:'ləs',ly:'li',all:'ɔːl',y:'i',air:'er',
    sh:'ʃ',ch:'tʃ',ing:'ɪŋ',er:'ər'};
  function buildIndex(words) {
    const groups=new Map(), applied=new Map();
    for(const w of words) {
      const key=norm(w.w);
      if(!/^[a-z]+$/.test(key) || w.variants || !w.ipa || w.source==='local') continue;
      const sound=plain(w.ipa);
      for(const rule of examples) {
        const [letters,re,match,,favourites,whitelist]=rule;
        if (!re.test(key) || !match.test(sound) || (sounds[letters] && !sound.includes(sounds[letters]))) continue;
        if (whitelist && !favourites.toLowerCase().split(' ').includes(key)) continue;
        const list=groups.get(rule)||[];
        list.push(w);
        groups.set(rule,list);
      }
    }
    for(const [i,rule] of examples.entries()) {
      const [letters,,,message,favourites,whitelist]=rule;
      const items=groups.get(rule)||[];
      if(items.length<2) continue;
      const pref=favourites.toLowerCase().split(' ');
      const rank=w=>{const j=pref.indexOf(norm(w.w));return j<0?50+(w.starter?0:20)+w.w.length:j;};
      items.sort((a,b)=>rank(a)-rank(b));
      const focus=w=>{
        const ipa=plain(w.ipa);
        const sound=letters==='oo'?(/ʊ[kdt]$/.test(ipa)?'ʊ':'uː'):
          letters==='ow'?(ipa.endsWith('oʊ')?'oʊ':'aʊ'):sounds[letters];
        const first=['sh','ch','help','tooth'].includes(letters);
        const start=first?0:norm(w.w).lastIndexOf(letters);
        return {start,length:letters.length,sound,soundAt:first?0:ipa.lastIndexOf(sound)};
      };
      for(const w of items) {
        if(applied.has(norm(w.w))) continue;
        const peers=[];
        for(const x of items) {
          if(x!==w) peers.push({word:x,...focus(x)});
          if(peers.length===5) break;
        }
        applied.set(norm(w.w),{...focus(w),message,peers,id:i,letters});
      }
    }
    return applied;
  }

  // Positions are counted without stress marks. A cue can cross a syllable boundary.
  function marked(host, text, cue, ipa = false, offset = 0) {
    const from = ipa ? cue?.soundAt : cue?.start;
    const width = cue && (ipa ? cue.sound.length : cue.length);
    let mark;
    for (const ch of text) {
      const counted = !ipa || !/[ˈˌ. ∅/]/.test(ch);
      if (counted && offset >= from && offset < from + width) {
        if (!mark) {
          mark = document.createElement('mark');
          host.append(mark);
        }
        mark.append(ch);
      } else {
        mark = null;
        host.append(ch);
      }
      if (counted) offset++;
    }
    host.normalize();
    return offset;
  }
  Gagayu.wordLens = {valid, stages, buildIndex, marked};
})();
