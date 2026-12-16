// Private plain-text notes live separately from the legacy grading records.
(() => {
  const key = 'gagayu-discoveries-1';
  const norm = Gagayu.lexicon.normalize;
  const el = id => document.getElementById(id);
  const signature = n => JSON.stringify([norm(n.word), n.text]);
  function merge(current, additions) {
    if (!Array.isArray(additions)) throw Error('Invalid notes');
    const rows = new Map();
    for (const item of [...current,...additions]) {
      if (!item || typeof item.word !== 'string' || !norm(item.word) || item.word.length > 120 ||
          typeof item.text !== 'string' || !item.text.trim() || item.text.length > 600 ||
          !Number.isSafeInteger(item.updated) || item.updated <= 0 || item.updated > 8640000000000000)
        throw Error('Invalid note');
      const row = {word:item.word.trim(), text:item.text.trim(), updated:item.updated};
      const id = signature(row);
      if (!rows.has(id) || rows.get(id).updated < row.updated) rows.set(id,row);
    }
    return [...rows.values()].sort((a,b) => b.updated - a.updated);
  }

  function mount(openWord, exists) {
    const toggle = el('noteToggle'), panel = el('notePanel'), catalog = el('myNoteList');
    const drafts = new Map();
    let rows = [], anchor = '', related = [], concealed = false, reveal = false;
    let durable = true, invalid = false, catalogHidden = false, shown = 12;
    const read = () => merge([], JSON.parse(localStorage.getItem(key) || '[]'));
    try { rows = read(); } catch (error) {
      durable = false;
      invalid = error.name !== 'SecurityError';
    }

    function make(tag, text, cls) {
      const node = document.createElement(tag);
      if (text != null) node.textContent = text;
      if (cls) node.className = cls;
      return node;
    }
    function button(text, onClick, cls='quiet') {
      const b = make('button',text,cls);
      b.onclick = onClick;
      return b;
    }
    function save(next) {
      rows = next;
      try {
        if (invalid) throw Error('Unreadable note store');
        localStorage.setItem(key,JSON.stringify(rows));
        durable = true;
      } catch { durable = false; }
      refresh();
    }
    // Keep a newer version written in another tab when this tab still has an old draft.
    function update(original, replacement) {
      let base = rows;
      if (durable) {
        try { base = read(); } catch { invalid = true; }
      }
      const keep = original ? base.filter(n => signature(n) !== signature(original)) : base;
      save(merge(keep, replacement ? [replacement] : []));
    }
    function status(root) {
      if (durable) return;
      const warning = make('p', invalid
        ? '无法读取原笔记，未覆盖原数据。请在离开前导出当前记录。'
        : '当前笔记仅在本页有效，请在离开前导出记录与笔记。', 'noteWarning');
      warning.setAttribute('role','status');
      root.prepend(warning);
    }
    function editor(root, word, original, onCancel) {
      const id = original ? signature(original) : norm(word);
      const form = make('form',null,'noteEditor');
      const box = make('textarea');
      box.maxLength = 600;
      box.rows = 3;
      box.placeholder = Gagayu.practice.find(word)?.prompt || '我发现……试着再用它说一句话。';
      box.setAttribute('aria-label','写下关于 ' + word + ' 的发现');
      box.value = drafts.get(id) ?? original?.text ?? '';
      const actions = make('div',null,'noteActions');
      const count = make('small');
      const submit = make('button',original ? '保存修改' : '保存发现','primary');
      submit.type = 'submit';
      function validate() {
        count.textContent = box.value.length + ' / 600';
        submit.disabled = !box.value.trim() || box.value.length > 600;
      }
      box.oninput = () => {
        drafts.set(id,box.value);
        validate();
      };
      validate();
      actions.append(count);
      if (onCancel) {
        const cancel = button('取消', () => { drafts.delete(id); onCancel(); });
        cancel.type = 'button';
        actions.append(cancel);
      }
      actions.append(submit);
      form.append(box,actions);
      form.onsubmit = e => {
        e.preventDefault();
        if (submit.disabled) return;
        const fromCard = panel.contains(root);
        drafts.delete(id);
        update(original,{word,text:box.value.trim(),updated:Date.now()});
        (fromCard ? toggle : el('findNote')).focus({preventScroll:true});
      };
      root.append(form);
      if (original) box.focus();
    }
    function item(note, fromCatalog) {
      const row = make('div',null,'discovery');
      const header = make('div',null,'noteActions');
      const date = new Date(note.updated).toLocaleDateString('zh-CN');
      if (fromCatalog && exists(norm(note.word))) {
        const link = button(note.word,() => {
          openWord(note.word);
          if (!concealed && panel.hidden) toggle.click();
          el('vLens').focus({preventScroll:true});
        }, 'noteWord');
        header.append(link);
      } else header.append(make('b',note.word));
      header.append(make('small',date));
      const text = make('p',note.text);
      const edit = button('编辑',() => {
        row.replaceChildren(make('b',note.word));
        editor(row,note.word,note,() => row.replaceWith(item(note,fromCatalog)));
      });
      const remove = button('删除',() => {
        const cancel = button('取消',() => { header.replaceChildren(...previous); remove.focus(); });
        const confirm = button('确认删除',() => {
          drafts.delete(signature(note));
          update(note,null);
        });
        const previous = [...header.children];
        header.replaceChildren(make('span','删除这条发现？'),cancel,confirm);
        cancel.focus();
      });
      header.append(edit,remove);
      row.append(header,text);
      return row;
    }

    function drawPanel() {
      const notes = rows.filter(n => related.includes(norm(n.word)));
      el('noteCount').textContent = '我的发现' + (notes.length && !concealed ? ' · ' + notes.length : '');
      panel.replaceChildren();
      toggle.hidden = concealed;
      toggle.setAttribute('aria-expanded',!panel.hidden);
      if (panel.hidden || concealed || !anchor) return;
      editor(panel,anchor);
      for (const note of notes) panel.append(item(note,false));
      status(panel);
    }
    function drawCatalog() {
      const field = el('findNote');
      const hide = catalogHidden && !reveal;
      field.hidden = hide || !rows.length;
      el('myNoteTotal').textContent = rows.length + ' 条';
      catalog.replaceChildren();
      if (!rows.length) {
        catalog.append(make('p','在词卡点「我的发现」，写下你刚刚看懂的规律。','muted'));
      } else if (hide) {
        catalog.append(button('本次查看笔记',() => {reveal=true; drawCatalog();}));
      } else {
        const q = norm(field.value);
        const matches = rows.filter(n => !q || norm(n.word).includes(q) || norm(n.text).includes(q) ||
          Gagayu.practice.find(n.word)?.lines.some(([w]) => norm(w).includes(q)));
        if (!matches.length) catalog.append(make('p','没有找到相关笔记。','muted'));
        for (const note of matches.slice(0,shown)) catalog.append(item(note,true));
        if (matches.length > shown) catalog.append(button('查看更多',() => {shown+=12; drawCatalog();}));
      }
      status(catalog);
    }
    function refresh() {
      drawPanel();
      drawCatalog();
    }
    el('findNote').oninput = () => {shown=12; drawCatalog();};
    toggle.onclick = () => {
      panel.hidden = !panel.hidden;
      drawPanel();
      if (!panel.hidden) {
        panel.querySelector('textarea')?.focus({preventScroll:true});
        panel.scrollIntoView({block:'nearest'});
      }
    };
    window.addEventListener('storage',event => {
      if (!durable || (event.key !== null && event.key !== key)) return;
      try {
        rows = read();
        if (!document.activeElement?.matches('.noteEditor textarea')) refresh();
      } catch { invalid = true; durable = false; refresh(); }
    });
    function show(word, hidden) {
      const wasHidden = concealed;
      concealed = hidden;
      reveal = false;
      if (word !== anchor || concealed) panel.hidden = true;
      if (word === anchor && hidden === wasHidden) return;
      anchor = word;
      const lesson = Gagayu.practice.find(word);
      related = lesson ? lesson.lines.map(([term]) => norm(term)) : [norm(word)];
      drawPanel();
    }
    return {
      show, catalog(hide) {
        catalogHidden = hide;
        reveal = false;
        shown = 12;
        el('findNote').value = '';
        drawCatalog();
      },
      reconnect() {
        if (!catalog.querySelector('.noteEditor')) drawCatalog();
      },
      snapshot: () => rows,
      restore(incoming) {
        const next = merge(rows,incoming);
        save(next);
        return durable;
      },
    };
  }
  Gagayu.discoveries = {merge, mount};
})();
