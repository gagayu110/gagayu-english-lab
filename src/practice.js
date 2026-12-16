// Short contrast lessons. Each pair keeps the same situation while one point changes.
(() => {
  const lessons = [
    {
      title: '下雨了，向朋友借伞',
      prompt: '主语从 I 换成 you，伞最后到了谁手里？',
      lines: [
        ['borrow', 'Can I borrow your umbrella?', '我能借你的伞吗？',
          '我拿到伞，用 borrow。用完后，我会把伞还给你。'],
        ['lend', 'Can you lend me your umbrella?', '你能把伞借给我吗？',
          '你把伞借给我，用 lend。两句话都是我在请求借伞。'],
      ],
      diagram: () => ['You', '借出伞', 'I', '借入伞'],
      object: 'umbrella',
      task: {
        prompt: '手机快没电了。请朋友把充电器借给你，先自己说一遍。',
        gap: 'Can you ___ me your charger?', options: ['borrow', 'lend'], answer: 1,
        hint: '再想想，you 是拿到充电器的人，还是把它递过来的人？',
        why: '朋友把充电器借给你。换个说法也可以问 Can I borrow your charger?',
      },
    },
    {
      title: '搬箱子，谁帮谁？',
      prompt: '两句话里的「我」有什么不同？',
      lines: [
        ['I', 'I can help you.', '我可以帮你。', '我去帮人。这里的「我」是主语，写作大写的 I。'],
        ['me', 'You can help me.', '你可以帮我。', '我接受帮助。这里的「我」在 help 后作宾语，用 me。'],
      ],
      diagram: (i) => [i ? 'You' : 'I', '帮忙的人', i ? 'me' : 'you', '接受帮助'],
      object: 'box',
      task: {
        prompt: '你在等朋友的电话。请对方今晚打给你。',
        gap: 'Can you call ___ tonight?', options: ['I', 'me'], answer: 1,
        hint: '谁打给谁？再看看 call 后面的位置。',
        why: '接电话的人是我，call 后面用 me。换成我打给朋友，可以说 I can call you tonight.',
      },
    },
    {
      title: '夸你，还是夸你的点子？',
      prompt: '换成 you are，哪一句还说得通？',
      lines: [
        ['your', 'Your idea is great.', '你的点子真棒。', '这里夸的是点子。your 说明点子是谁的。'],
        ["you're", "You're great!", '你真棒！', '这里夸的是你。把 you’re 展开，就成了 You are great!'],
      ],
      diagram: (i) => i ? ['You’re = You are', '你真棒！'] : ['Your idea', '你的点子'],
      task: {
        prompt: '同桌画了一幅画。你想说「你的画真漂亮」。',
        gap: '___ drawing is beautiful.', options: ['Your', 'You’re'], answer: 0,
        hint: '把 You’re 换成 You are，能用它表示「你的画」吗？',
        why: '说的是你的画，所以用 Your。如果想夸同桌画得好，可以说 You’re good at drawing!',
      },
    },
  ];
  const el = id => document.getElementById(id);
  const norm = Gagayu.lexicon.normalize;
  const find = word => lessons.find(g => g.lines.some(([w]) => norm(w) === norm(word)));
  function make(tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = text;
    return node;
  }
  function diagram(lesson, side) {
    const view = el('relation');
    view.replaceChildren();
    const [from, label, to, other] = lesson.diagram(side);
    function person(term, caption) {
      const node = make('span', term, 'actor');
      node.append(make('small', caption));
      return node;
    }
    view.append(person(from, label));
    if (!to) return;
    const art = make('span', '', 'bridge');
    art.setAttribute('aria-hidden','true');
    // Only the two built-in drawings are used here. All word and note text uses textContent.
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox','0 0 60 54');
    const shapes = lesson.object === 'umbrella' ? [
      ['M30 4V46q0 7 7 4 3-1 3-5 M5 6l-2 4M48 2l-2 4m12 6-2 4','none'],
      ['M3 30C4 1 55-2 57 30Q50 23 44 30Q37 23 30 30Q23 23 16 30Q9 23 3 30Z','#16867c'],
      ['M16 29Q16 11 30 6Q43 11 44 29Q37 23 30 30Q23 23 16 29Z','#8ccfbd'],
    ] : [
      ['M6 14 30 3l24 11v27L30 52 6 41Z','#d4ad77'],
      ['m6 14 24 11 24-11L30 3Z','#f1dfb3'], ['M30 25v27L6 41V14Z','#ecd097'],
      ['m19 8 23 11v10','none'],
    ];
    for (const [d,fill] of shapes) {
      const path = document.createElementNS(ns,'path');
      path.setAttribute('d',d);
      path.setAttribute('fill',fill);
      icon.append(path);
    }
    art.append(icon, make('span','','direction'));
    view.append(art, person(to,other));
  }

  function mount(select, play) {
    let active, side, concealed;
    const buttons = [...el('pairWords').children];
    const sentences = [...el('pairExamples').querySelectorAll('button')];
    const answers = [...el('practiceOptions').children];
    const toggle = el('practiceToggle');
    function close() {
      el('practicePanel').hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }
    function answer(index) {
      const task = active.task;
      const success = index === task.answer;
      el('practiceLine').textContent = success ? task.gap.replace('___', task.options[index]) : task.gap;
      el('practiceFeedback').textContent = index == null ? '' : success ? task.why : task.hint;
      answers.forEach((b,i) => {
        b.textContent = task.options[i];
        b.setAttribute('aria-pressed', i === index);
      });
    }
    answers.forEach((b,i) => b.onclick = () => answer(i));
    toggle.onclick = () => {
      const panel = el('practicePanel');
      if (!panel.hidden) return close();
      el('practicePrompt').textContent = active.task.prompt;
      answer(null);
      panel.hidden = false;
      toggle.setAttribute('aria-expanded','true');
      panel.scrollIntoView({ block:'nearest' });
    };
    function choose(i, listen) {
      const line = active.lines[i];
      if (side !== i) select(line[0], concealed);
      if (listen) play(line[1], false);
    }
    buttons.forEach((b,i) => b.onclick = () => choose(i,false));
    sentences.forEach((b,i) => b.onclick = () => choose(i,true));
    function show(word, hidden) {
      const lesson = find(word);
      const changed = lesson !== active;
      active = lesson;
      concealed = hidden;
      if (changed || hidden) close();
      el('pairExamples').hidden = el('pairWords').hidden = !lesson;
      el('relation').hidden = toggle.hidden = !lesson || hidden;
      el('plainExample').hidden = !!lesson;
      el('exampleTitle').textContent = !lesson ? '生活例句' : hidden ? '对比例句' : lesson.title;
      if (!lesson) return;
      side = lesson.lines.findIndex(([term]) => norm(term) === norm(word));
      diagram(lesson,side);
      lesson.lines.forEach(([term, en, zh], i) => {
        const b = buttons[i], line = sentences[i];
        b.textContent = term;
        b.setAttribute('aria-pressed',side === i);
        line.setAttribute('aria-pressed',side === i);
        const pos = en.toLowerCase().indexOf(term.toLowerCase());
        const example = make('span', en.slice(0,pos), 'spoken');
        example.lang = 'en-US';
        example.append(make('strong', en.slice(pos,pos+term.length)), en.slice(pos+term.length));
        line.replaceChildren(example);
        if (!hidden) line.append(make('span',zh,'translation'));
        line.title = '切换到 ' + term + ' 并朗读整句';
      });
      el('why').hidden = hidden;
      el('why').textContent = hidden ? '' : lesson.lines[side][3];
    }
    return { show, example: () => active?.lines[side][1] };
  }
  Gagayu.practice = { mount, find, lessons };
})();
