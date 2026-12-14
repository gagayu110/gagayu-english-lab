(() => {
  const times = ['现在', '过去', '将来', '过去将来'],
    aspects = ['一般', '进行', '完成', '完成进行'],
    sp = ['aɪ', 'juː', 'hiː', 'ʃiː', 'wiː', 'ðeɪ'],
    sc = ['我', '你', '他', '她', '我们', '他们'];
  const ap = {
    am: 'æm',
    is: 'ɪz',
    are: 'ɑr',
    was: 'wʌz',
    were: 'wɝ',
    have: 'hæv',
    has: 'hæz',
    had: 'hæd',
    been: 'bɪn',
    be: 'biː',
    will: 'wɪl',
    would: 'wʊd',
    do: 'duː',
    does: 'dʌz',
    did: 'dɪd',
    not: 'nɑt',
  };
  function build(t, a, m, d, si, s) {
    const third = si === 2 || si === 3,
      be = si === 0 ? 'am' : third ? 'is' : 'are',
      pb = si === 0 || third ? 'was' : 'were',
      hv = third ? 'has' : 'have';
    let aux = [
      [[], [be], [hv], [hv, 'been']],
      [[], [pb], ['had'], ['had', 'been']],
      [['will'], ['will', 'be'], ['will', 'have'], ['will', 'have', 'been']],
      [['would'], ['would', 'be'], ['would', 'have'], ['would', 'have', 'been']],
    ][t][a].slice();
    let f = a === 1 || a === 3 ? 3 : a === 2 ? 2 : t === 1 ? 1 : t === 0 && third ? 4 : 0;
    if (m && t < 2 && a === 0) {
      aux = [t === 1 ? 'did' : third ? 'does' : 'do'];
      f = 0;
    }
    const long = ['go', 'come', 'get', 'see', 'live', 'travel', 'learn', 'study', 'meet'].includes(d[0]),
      dur = long ? 'two weeks' : 'ten minutes',
      dip = long ? 'tuː wiːks' : 'tɛn ˈmɪnɪts',
      dc = long ? '两周' : '十分钟';
    let tail =
      a === 3
        ? 'for ' + dur + (t ? ' by then' : '')
        : a === 2
          ? t
            ? 'by then'
            : ''
          : a === 1
            ? ['right now', 'at that time', 'at this time tomorrow', 'at that time'][t]
            : ['every day', 'yesterday', 'tomorrow', 'the next day'][t];
    let tip =
      a === 3
        ? 'fɚ ' + dip + (t ? ' baɪ ðɛn' : '')
        : a === 2
          ? t
            ? 'baɪ ðɛn'
            : ''
          : a === 1
            ? ['raɪt naʊ', 'æt ðæt taɪm', 'æt ðɪs taɪm təˈmɑroʊ', 'æt ðæt taɪm'][t]
            : ['ˈɛvri deɪ', 'ˈjɛstɚdeɪ', 'təˈmɑroʊ', 'ðə nɛkst deɪ'][t];
    let rest = [d[f], d[7], tail].filter(Boolean).join(' '),
      rip = [d[5].split('|')[f], d[8], tip].filter(Boolean).join(' '),
      p = aux.map((x) => ap[x]);
    const order = (subject, aa, r) =>
      m === 2 && t !== 3
        ? [aa[0], subject, ...aa.slice(1), r]
        : [subject, ...aa.slice(0, 1), ...(m === 1 ? ['not'] : []), ...aa.slice(1), r];
    let words = order((t === 3 && s !== 'I') || (m === 2 && s !== 'I') ? s.toLowerCase() : s, aux, rest);
    let ip = order(sp[si], p, rip).map((x) => (x === 'not' ? ap.not : x));
    if (t === 3) {
      words.unshift(m === 2 ? 'Did you think' : 'I thought');
      ip.unshift(m === 2 ? 'dɪd juː θɪŋk' : 'aɪ θɔt');
    }
    let sentence =
      words
        .filter(Boolean)
        .join(' ')
        .replace(/^./, (x) => x.toUpperCase()) + (m === 2 ? '?' : '.');
    let act = d[9],
      c = [
        ['每天' + act, '正在' + act, '已经' + act + '了', '已经持续' + act + dc + '了'],
        [
          '昨天' + act + '了',
          '当时正在' + act,
          '到那时已经' + act + '了',
          '到那时已经持续' + act + dc + '了',
        ],
        [
          '明天会' + act,
          '明天此时会正在' + act,
          '到那时就已经' + act + '了',
          '到那时就已经持续' + act + dc + '了',
        ],
        [
          '第二天会' + act,
          '到那时会正在' + act,
          '到那时就已经' + act + '了',
          '到那时就已经持续' + act + dc + '了',
        ],
      ][t][a];
    if (m === 1)
      c =
        a === 3
          ? (t ? '到那时' : '') + '持续' + act + '还不到' + dc
          : a === 2
            ? (t ? '到那时' : '') + '还没有' + act
            : a === 1
              ? (t ? '那时' : '现在') + '没有在' + act
              : ['并非每天都', '昨天没有', '明天不会', '第二天不会'][t] + act;
    let cn =
      (t === 3 ? (m === 2 ? '你当时认为' : '我当时以为') : '') + sc[si] + c + (m === 2 ? '吗？' : '。');
    let formula = order('主语', aux, ['V', 'V2', 'V3', 'V-ing', 'V-s'][f]).filter(Boolean).join(' + ');
    return {
      sentence,
      ipa: ip.filter(Boolean).join(' '),
      cn,
      formula: (t === 3 ? (m === 2 ? 'Did you think + ' : 'I thought + ') : '') + formula,
      phrase: [...aux, d[f]].join(' '),
      phraseIPA: [...p, d[5].split('|')[f]].join(' '),
    };
  }
  Object.assign(Gagayu, { tenseEngine: { build, times, aspects } });
})();
