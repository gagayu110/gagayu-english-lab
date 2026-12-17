(() => {
  const data = Gagayu.tenseData,
    alternatives = Gagayu.alternatives;
  const $ = (id) => document.getElementById(id),
    { times, aspects } = Gagayu.tenseEngine;
  const { speak, stopSpeech } = Gagayu.speech;
  let active = '';
  data.forEach((d, i) => $('verb').add(new Option(d[0] + ' · ' + d[6], i)));
  $('verb').selectedIndex = 1;
  function scenarios() {
    const d = data[$('verb').selectedIndex];
    return [d.slice(7, 10), ...(alternatives[d[0]] || [])];
  }
  function loadScenarios() {
    $('scenario').replaceChildren();
    scenarios().forEach((v, i) => $('scenario').add(new Option(v[2] + (v[0] ? ' · ' + v[0] : ''), i)));
  }
  loadScenarios();
  function build(t, a, m) {
    const d = data[$('verb').selectedIndex].slice();
    d.splice(7, 3, ...(scenarios()[$('scenario').selectedIndex] || scenarios()[0]));
    return Gagayu.tenseEngine.build(t, a, m, d, $('subject').selectedIndex, $('subject').value);
  }
  function render() {
    const d = data[$('verb').selectedIndex],
      t = $('time').selectedIndex,
      a = $('aspect').selectedIndex,
      m = $('mode').selectedIndex,
      r = build(t, a, m);
    $('forms').replaceChildren();
    ['原形', '过去式', '过去分词', '现在分词'].forEach((n, i) => {
      const b = document.createElement('button');
      const title = document.createElement('small');
      title.textContent = n;
      const w = document.createElement('b');
      w.textContent = d[i] + '  ♪';
      const ipa = document.createElement('span');
      ipa.className = 'ipa';
      ipa.textContent = '/' + d[5].split('|')[i] + '/';
      b.append(title, w, ipa);
      b.onclick = () => speak(d[0] === 'read' && (i === 1 || i === 2) ? 'red' : d[i]);
      $('forms').append(b);
    });
    $('name').textContent = a === 0 ? '一般' + times[t] + '时' : times[t] + aspects[a] + '时';
    $('sentence').textContent = r.sentence;
    $('ipa').textContent = '/' + r.ipa + '/';
    $('cn').textContent = r.cn;
    $('formula').textContent = r.formula;
    if (active && active !== r.sentence && Gagayu.speech.active) stopSpeech();
    active = r.sentence;
    const track = $('timeline'), variants = $('formsInContext');
    track.replaceChildren();
    const labels = t === 3 ? ['过去的想法', '相对将来'] : ['过去','现在','将来'];
    labels.forEach((label, i) => {
      const point = document.createElement('span');
      point.textContent = label;
      if (i === [1,0,2,1][t]) point.setAttribute('aria-current','true');
      track.append(point);
    });
    $('timeHint').textContent = [
      ['现在的习惯或事实','过去发生的事','预计将发生的事','从过去看后来的事'][t],
      '在这个时间点，动作正在进行',
      '截至这个时间点，关注动作的结果',
      '截至这个时间点，关注动作持续了多久',
    ][a];
    variants.replaceChildren();
    ['肯定','否定','疑问'].forEach((label,i) => {
      const line = document.createElement('button');
      const tag = document.createElement('small');
      tag.textContent = label;
      const sentence = build(t,a,i).sentence;
      line.append(tag, sentence);
      line.setAttribute('aria-pressed',String(i===m));
      line.onclick = () => {
        $('mode').selectedIndex = i;
        render();
        variants.children[i].focus({preventScroll:true});
        speak(sentence);
      };
      variants.append(line);
    });
    const table = $('matrix');
    table.replaceChildren();
    const head = table.insertRow();
    ['时间', ...aspects].forEach((x) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = x;
      head.append(th);
    });
    times.forEach((name, i) => {
      const row = table.insertRow();
      const rowTitle = document.createElement('th');
      rowTitle.scope = 'row';
      rowTitle.textContent = name;
      row.append(rowTitle);
      aspects.forEach((_, j) => {
        const cell = row.insertCell(),
          b = document.createElement('button'),
          res = build(i, j, 0);
        b.textContent = res.phrase;
        b.dataset.aspect = aspects[j];
        b.setAttribute(
          'aria-label',
          (j === 0 ? '一般' + name : name + aspects[j]) + '时，' + res.phrase + '，朗读肯定句',
        );
        const pron = document.createElement('small');
        pron.style.display = 'block';
        pron.textContent = '/' + res.phraseIPA + '/';
        b.append(pron);
        b.setAttribute('aria-pressed', String(t === i && a === j));
        b.onclick = () => {
          $('time').selectedIndex = i;
          $('aspect').selectedIndex = j;
          $('mode').selectedIndex = 0;
          render();
          const selected = table.querySelector('[aria-pressed=true]');
          selected?.focus({ preventScroll: true });
          speak(res.sentence);
        };
        cell.append(b);
      });
    });
  }
  $('verb').onchange = () => {
    loadScenarios();
    render();
  };
  ['scenario', 'subject', 'time', 'aspect', 'mode'].forEach((id) => ($(id).onchange = render));
  $('random').onclick = () => {
    for (const id of ['verb', 'subject', 'time', 'aspect', 'mode']) {
      $(id).selectedIndex = Math.floor(Math.random() * $(id).options.length);
    }
    loadScenarios();
    $('scenario').selectedIndex = Math.floor(Math.random() * $('scenario').options.length);
    render();
  };
  function updateRate() {
    const n = Number($('rate').value),
      sl = Number($('slowRate').value);
    const fmt = (r) => (r === 1 ? '1.0' : String(r));
    $('play').textContent = '▶ 朗读 ' + fmt(n) + '×';
    $('slow').textContent = '▶ 慢速 ' + fmt(sl) + '×';
  }
  $('rate').onchange = updateRate;
  $('slowRate').onchange = updateRate;
  $('play').onclick = () => speak(active, Number($('rate').value), 'normal');
  $('slow').onclick = () => speak(active, Number($('slowRate').value), 'slow');
  $('stopAll').onclick = () => stopSpeech();
  $('voiceTest').onclick = () =>
    speak(
      'Hello. Let us practice English together.',
      1,
      document.body.dataset.focus === 'slow' ? 'slow' : 'normal',
    );
  const settingIds = ['verb', 'scenario', 'subject', 'time', 'aspect', 'mode', 'rate', 'slowRate'];
  function popout(channel) {
    const cfg = {
      channel,
      values: Object.fromEntries(settingIds.map((id) => [id, $(id).value])),
      voice: $('voice').selectedOptions[0]?.dataset.uri || '',
    };
    const url = new URL(location.href);
    url.hash = 'practice=' + encodeURIComponent(JSON.stringify(cfg));
    if (Gagayu.speech.active) stopSpeech();
    const win = window.open(
      url.href,
      '_blank',
      'popup,width=680,height=560,resizable=yes,scrollbars=yes',
    );
    if (!win) $(channel + 'Status').textContent = '浏览器阻止了弹窗，请在本页直接播放。';
  }
  $('normalPop').onclick = () => popout('normal');
  $('slowPop').onclick = () => popout('slow');
  let savedVoice = '';
  try {
    if (location.hash.startsWith('#practice=')) {
      const cfg = JSON.parse(decodeURIComponent(location.hash.slice(10)));
      if (['normal', 'slow'].includes(cfg.channel)) {
        document.body.dataset.focus = cfg.channel;
        document.title =
          (cfg.channel === 'normal' ? '正常朗读' : '慢速跟读') + ' · Gagayu English Lab v' + Gagayu.release.version;
        for (const id of settingIds) {
          if (id === 'scenario') loadScenarios();
          const value = cfg.values[id];
          if ([...$(id).options].some((o) => o.value === value)) $(id).value = value;
        }
        savedVoice = cfg.voice || '';
      }
    }
  } catch (e) {}
  function restoreVoice() {
    if (savedVoice) {
      const match = [...$('voice').options].find((o) => o.dataset.uri === savedVoice);
      if (match) match.selected = true;
    }
  }
  restoreVoice();
  if (window.speechSynthesis) speechSynthesis.addEventListener('voiceschanged', restoreVoice);
  updateRate();
  render();

  Gagayu.tenseUI = {
    selectVerb(word) {
      const i = data.findIndex((d) => d[0] === word);
      if (i < 0) return false;
      $('verb').selectedIndex = i;
      loadScenarios();
      render();
      return true;
    },
    updateRate,
    render,
  };
})();
