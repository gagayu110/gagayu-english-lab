(() => {
  const $ = (id) => document.getElementById(id);
  let voices = [],
    utterance = null;
  const femaleNames =
    /samantha|ava|allison|susan|victoria|zoe|karen|jenny|aria|michelle|emma|natasha|sara|female/i;
  function femaleRank(v) {
    return (
      (/ava|samantha|allison|jenny|aria|emma|michelle/i.test(v.name)
        ? 0
        : femaleNames.test(v.name)
          ? 10
          : /google us english/i.test(v.name)
            ? 20
            : 30) + (/premium|enhanced|natural|neural/i.test(v.name) ? 0 : 1)
    );
  }
  function loadVoices() {
    if (!window.speechSynthesis) return;
    voices = speechSynthesis
      .getVoices()
      .filter((v) => /^en[-_]US$/i.test(v.lang))
      .sort((a, b) => femaleRank(a) - femaleRank(b));
    let old = $('voice').selectedOptions[0]?.dataset.uri;
    $('voice').replaceChildren(new Option('优先美式女性音色', ''));
    voices.forEach((v, i) => {
      const o = new Option(v.name + (femaleRank(v) < 20 ? '（常见女性音色）' : ''), i);
      o.dataset.uri = v.voiceURI;
      $('voice').add(o);
      if (old && old === v.voiceURI) o.selected = true;
    });
  }
  if (window.speechSynthesis) {
    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);
  }
  let generation = 0,
    startTimer = null,
    restartTimer = null,
    activeChannel = null;
  function setStatus(channel, message) {
    $(channel === 'normal' ? 'slowStatus' : 'normalStatus').textContent = '';
    $(channel + 'Status').textContent = message;
  }
  function setActive(channel) {
    activeChannel = channel;
    $('stopAll').disabled = !channel;
  }
  function clearSpeechTimers() {
    clearTimeout(startTimer);
    clearTimeout(restartTimer);
  }
  function stopSpeech(channel = activeChannel) {
    if (!channel || channel !== activeChannel) return;
    generation++;
    clearSpeechTimers();
    if (window.speechSynthesis) speechSynthesis.cancel();
    utterance = null;
    setActive(null);
    setStatus(channel, '已停止');
  }
  function speak(txt, rate = Number($('rate').value), channel = 'normal') {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setStatus(channel, '当前环境不支持语音，请用 Safari 或 Chrome 打开 HTML 文件。');
      return;
    }
    if (!txt) return;
    rate = Number.isFinite(rate) ? Math.max(0.25, Math.min(1.25, rate)) : 1;
    const synth = window.speechSynthesis,
      token = ++generation;
    clearSpeechTimers();
    const busy = synth.speaking || synth.pending || synth.paused || !!utterance;
    if (activeChannel && activeChannel !== channel) setStatus(activeChannel, '已切换到另一朗读模式');
    setActive(channel);
    const voice = $('voice').value !== '' ? voices[Number($('voice').value)] : voices[0];
    const tag = rate === 1 ? '1.0×' : rate + '×';
    setStatus(channel, '正在准备朗读 · ' + tag);
    function launch(fallback = false) {
      if (token !== generation) return;
      let started = false;
      const u = new SpeechSynthesisUtterance(txt);
      utterance = u;
      u.lang = 'en-US';
      u.rate = rate;
      u.pitch = 1;
      u.volume = 1;
      if (voice && !fallback) u.voice = voice;
      function fail(reason) {
        if (token !== generation || utterance !== u) return;
        clearTimeout(startTimer);
        if (!fallback) {
          utterance = null;
          synth.cancel();
          restartTimer = setTimeout(() => launch(true), 180);
          setStatus(channel, '正在尝试系统默认语音 · ' + tag);
        } else {
          utterance = null;
          synth.cancel();
          setActive(null);
          setStatus(channel, '朗读未启动或中断（' + reason + '）。请切换音色或重新打开。');
        }
      }
      u.onstart = () => {
        if (token !== generation || utterance !== u) return;
        started = true;
        clearTimeout(startTimer);
        setStatus(channel, '正在朗读 · ' + tag + ' · ' + (u.voice?.name || '系统默认音色'));
      };
      u.onend = () => {
        if (token !== generation || utterance !== u) return;
        clearTimeout(startTimer);
        utterance = null;
        setActive(null);
        setStatus(channel, '朗读完成 · ' + tag);
      };
      u.onerror = (e) => fail(e.error || '语音错误');
      startTimer = setTimeout(() => {
        if (!started) fail('启动超时');
      }, 3500);
      try {
        if (synth.paused) synth.resume();
        synth.speak(u);
      } catch (e) {
        fail('无法播放');
      }
    }
    if (busy) {
      utterance = null;
      synth.cancel();
      restartTimer = setTimeout(() => launch(), 150);
    } else launch();
  }

  // Samantha may spell an isolated capital as "capital I". Sentence punctuation
  // only belongs on the spoken, stand-alone pronoun, never on surrounding text.
  function headwordText(word) {
    return word.source === 'gagayu' && word.w === 'I' ? 'I.' : word.w;
  }
  Object.assign(Gagayu, {
    speech: {
      headwordText,
      speak,
      stopSpeech,
      loadVoices,
      get active() {
        return activeChannel;
      },
    },
  });
})();
