(() => {
  const {version, summary, items} = Gagayu.release;
  const key = 'gagayu-seen-release-' + version;
  const el = id => document.getElementById(id);

  // An older offline copy must never reset the announcement for a newer build.
  function storage() {
    for (const name of ['localStorage', 'sessionStorage']) {
      try {
        if (window[name].getItem(key)) return false;
        window[name].setItem(key,'1');
        return true;
      } catch { /* A read-only browser can still use the app and dismiss the notice. */ }
    }
    return true;
  }
  function mount(jump) {
    if (document.body.dataset.focus) return;
    const notice = el('updates'), versionButton = el('version');
    el('updateSummary').textContent = summary;
    for (const id of ['updateItems','meUpdateItems']) {
      const list = document.createElement('ul');
      for (const text of items) {
        const li = document.createElement('li');
        li.textContent = text;
        list.append(li);
      }
      const links = document.createElement('div');
      links.className = 'lessonLinks';
      for (const {lines} of Gagayu.practice.lessons) {
        const b = document.createElement('button');
        b.textContent = lines.map(l => l[0]).join(' / ');
        b.onclick = () => {
          display(false);
          jump(lines[0][0]);
          el('vLens').focus({preventScroll:true});
        };
        links.append(b);
      }
      for (const word of ['night','carry','minute']) {
        const b = document.createElement('button');
        b.textContent = word;
        b.onclick = () => {
          display(false);
          jump(word);
          el('vLens').focus({preventScroll:true});
        };
        links.append(b);
      }
      el(id).append(list, links);
    }
    function display(visible, expanded = false) {
      notice.hidden = !visible;
      el('updateItems').hidden = !expanded;
      el('showUpdates').setAttribute('aria-expanded', expanded);
      versionButton.setAttribute('aria-expanded', expanded);
    }
    versionButton.onclick = () => display(el('updateItems').hidden, el('updateItems').hidden);
    el('showUpdates').onclick = () => display(true, el('updateItems').hidden);
    el('dismissUpdates').onclick = () => {
      display(false);
      versionButton.focus({preventScroll:true});
    };
    display(storage());
  }
  Gagayu.updates = { mount };
})();
