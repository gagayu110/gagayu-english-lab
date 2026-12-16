(() => {
  // Phone boundaries matter: a split inside /tʃ/ or /aɪ/ must fail even when
  // concatenating the raw strings would give the original text.
  const phones = (ipa) =>
    ipa.replace(/[. ∅]/g, '').match(/tʃ|dʒ|aɪ|aʊ|eɪ|oʊ|ɔɪ|.ː?/gu) || [];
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
      !/[ˈˌ]/.test(ipa.slice(1)) && (phones(ipa).filter(t => /^[ɑæeəɚɝɜɪiʊuʌɔao]/.test(t)).length === 1 ||
      /^(fl|bl|tl|kl|pl)$/.test(ipa)));
    if (mode === 'mo') return parts.every((p) => typeof p[2] === 'string' && p[2].trim());
    if (mode === 'ch') return parts.map(([,ipa]) => ipa).join(' ') === word.ipa &&
      parts.every(([text,ipa]) => text.trim().replace(/-$/, '').split(/[\s-]+/).length === ipa.split(' ').length);
    return true;
  }
  function stages(word) {
    const result = ['whole'];
    if (!word.lens || word.variants?.length) return result;
    for (const mode of modes)
      if (valid(word, mode, word.lens[mode])) result.push(mode);
    return result;
  }
  Gagayu.wordLens = { valid, stages };
})();
