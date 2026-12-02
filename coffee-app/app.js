(() => {
  const root = document.documentElement;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const money = (cents) => '$' + (cents / 100).toFixed(2);

  // The menu lives in the markup; read it once.
  const menu = {};
  $$('.item').forEach((li) => {
    menu[li.dataset.id] = {
      id: li.dataset.id,
      name: $('h3', li).textContent,
      about: $('p', li).textContent,
      price: Number(li.dataset.price),
      drink: 'drink' in li.dataset,
      milk: 'milk' in li.dataset,
      shot: 'shot' in li.dataset,
    };
  });

  const SIZE = { small: 0, regular: 50, large: 100 };
  const MILK = { whole: 0, skim: 0, oat: 50, almond: 50 };
  const state = { lines: [], nextKey: 1, current: null, qty: 1, removed: null, undoTimer: 0, placed: null };

  /* ---------- menu tabs ---------- */
  const tabs = $$('[role="tab"]');
  const selectTab = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      selectTab(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });
  selectTab(tabs[0]);

  /* ---------- the order ---------- */
  const lineTotal = (l) => l.unit * l.qty;
  const orderTotal = () => state.lines.reduce((sum, l) => sum + lineTotal(l), 0);
  const orderCount = () => state.lines.reduce((sum, l) => sum + l.qty, 0);

  const lineNode = (l, removable) => {
    const li = document.createElement('li');
    li.className = 'line';
    const add = (cls, text, tag = 'span') => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = text;
      li.append(el);
      return el;
    };
    add('line__qty num', l.qty + ' x');
    add('line__name', l.name);
    add('line__price num', money(lineTotal(l)));
    if (l.detail) add('line__detail', l.detail);
    if (removable) {
      const btn = add('line__remove', 'Remove', 'button');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Remove ' + l.name);
      btn.addEventListener('click', () => removeLine(l.key));
    }
    return li;
  };

  const renderOrder = () => {
    const count = orderCount();
    const total = money(orderTotal());
    $('[data-lines]').replaceChildren(...state.lines.map((l) => lineNode(l, true)));
    $('[data-empty]').hidden = count > 0 || Boolean(state.removed);
    $('[data-total-row]').hidden = count === 0;
    $('#checkout').hidden = count === 0;
    $('[data-order-count]').textContent = count === 0 ? '' : count === 1 ? '1 item' : count + ' items';
    $$('[data-total]').forEach((el) => { el.textContent = total; });
    $$('[data-count]').forEach((el) => { el.textContent = count; el.hidden = count === 0; });
    $('[data-orderbar-label]').textContent = count === 0 ? 'Your ticket is empty' : 'View your ticket';
    $('.orderbar__sum').hidden = count === 0;
    root.classList.toggle('has-items', count > 0);
  };

  const addLine = (line) => {
    const same = state.lines.find((l) => l.id === line.id && l.detail === line.detail);
    if (same) same.qty += line.qty;
    else state.lines.push({ ...line, key: state.nextKey++ });
    clearUndo();
    renderOrder();
  };

  const clearUndo = () => {
    clearTimeout(state.undoTimer);
    state.removed = null;
    const undo = $('[data-undo]');
    undo.hidden = true;
    undo.replaceChildren();
  };

  const removeLine = (key) => {
    const index = state.lines.findIndex((l) => l.key === key);
    if (index < 0) return;
    clearUndo();
    state.removed = { line: state.lines[index], index };
    state.lines.splice(index, 1);
    const undo = $('[data-undo]');
    const text = document.createElement('span');
    text.textContent = 'Removed ' + state.removed.line.name + '.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'line__remove';
    btn.textContent = 'Undo';
    btn.addEventListener('click', () => {
      const { line, index: at } = state.removed;
      state.lines.splice(Math.min(at, state.lines.length), 0, line);
      clearUndo();
      renderOrder();
    });
    undo.append(text, btn);
    undo.hidden = false;
    state.undoTimer = setTimeout(() => { clearUndo(); renderOrder(); }, 8000);
    renderOrder();
  };

  // Bakery items go straight on the ticket.
  $$('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
    const item = menu[btn.dataset.add];
    addLine({ id: item.id, name: item.name, detail: '', unit: item.price, qty: 1 });
  }));

  /* ---------- drink options ---------- */
  const form = $('#drink-form');
  const readDrink = () => {
    const item = state.current;
    const data = new FormData(form);
    const size = data.get('size');
    const milk = item.milk ? data.get('milk') : null;
    const shot = item.shot && data.has('shot');
    const vanilla = data.has('vanilla');
    const cupName = String(data.get('cupName') || '').trim();
    const unit = item.price + SIZE[size] + (milk ? MILK[milk] : 0) + (shot ? 100 : 0) + (vanilla ? 50 : 0);
    const parts = [size[0].toUpperCase() + size.slice(1)];
    if (milk) parts.push(milk + ' milk');
    if (shot) parts.push('extra shot');
    if (vanilla) parts.push('vanilla');
    if (cupName) parts.push('for ' + cupName);
    return { size, milk, shot, vanilla, cupName, unit, detail: parts.join(', ') };
  };

  const renderDrink = () => {
    if (!state.current) return;
    const d = readDrink();
    $('[data-drink-total]').textContent = money(d.unit * state.qty);
    $('#qty-value').textContent = state.qty;
    $('[data-step="-1"]').disabled = state.qty <= 1;
    $('[data-step="1"]').disabled = state.qty >= 9;
    const summary = $('[data-summary]');
    const mark = document.createElement('mark');
    mark.textContent = [d.size, d.milk ? d.milk + ' milk' : '', state.current.name.toLowerCase()].filter(Boolean).join(' ');
    const tail = [d.shot ? 'an extra shot' : '', d.vanilla ? 'vanilla' : ''].filter(Boolean).join(' and ');
    summary.replaceChildren(
      state.qty === 1 ? 'One ' : state.qty + ' x ',
      mark,
      (tail ? ' with ' + tail : '') + (d.cupName ? ', for ' + d.cupName : '') + '.'
    );
  };

  const openDrink = (id) => {
    const item = menu[id];
    if (!item || !item.drink) return false;
    state.current = item;
    state.qty = 1;
    form.reset();
    $('[data-drink-name]').textContent = item.name;
    $('[data-drink-about]').textContent = item.about;
    $('[data-milk-field]').hidden = !item.milk;
    $('[data-shot-field]').hidden = !item.shot;
    renderDrink();
    return true;
  };

  form.addEventListener('input', renderDrink);
  $$('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
    state.qty = Math.min(9, Math.max(1, state.qty + Number(btn.dataset.step)));
    renderDrink();
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.current) return;
    const d = readDrink();
    addLine({ id: state.current.id, name: state.current.name, detail: d.detail, unit: d.unit, qty: state.qty });
    location.hash = matchMedia('(min-width: 60rem)').matches ? 'menu' : 'order';
  });

  /* ---------- placing the order ---------- */
  const checkout = $('#checkout');
  const nameInput = $('#order-name');
  const nameHelp = $('#order-name-help');
  const helpText = nameHelp.textContent;
  const checkName = () => {
    const ok = nameInput.value.trim().length > 0;
    nameInput.setAttribute('aria-invalid', String(!ok));
    nameHelp.toggleAttribute('data-error', !ok);
    nameHelp.textContent = ok ? helpText : 'Add a name so we know who to call. A first name is plenty.';
    return ok;
  };
  let nameTouched = false;
  nameInput.addEventListener('blur', () => { nameTouched = true; checkName(); });
  nameInput.addEventListener('input', () => { if (nameTouched) checkName(); });

  checkout.addEventListener('submit', (e) => {
    e.preventDefault();
    nameTouched = true;
    if (!checkName()) { nameInput.focus(); return; }
    if (state.lines.length === 0) return;
    // No endpoint is connected, so the ticket is shown and nothing is sent.
    state.placed = {
      name: nameInput.value.trim(),
      when: new FormData(checkout).get('when'),
      lines: state.lines.map((l) => ({ ...l })),
      total: orderTotal(),
    };
    location.hash = 'ticket';
  });

  const renderTicket = () => {
    const t = state.placed;
    const possessive = t.name + (/s$/i.test(t.name) ? '’' : '’s');
    $('[data-ticket-head]').textContent = possessive + ' ticket';
    $('[data-ticket-when]').textContent = t.when;
    $('[data-ticket-lines]').replaceChildren(...t.lines.map((l) => lineNode(l, false)));
    $('[data-ticket-total]').textContent = money(t.total);
  };

  $('[data-new-order]').addEventListener('click', () => {
    state.lines = [];
    state.placed = null;
    clearUndo();
    checkout.reset();
    nameTouched = false;
    nameInput.removeAttribute('aria-invalid');
    nameHelp.removeAttribute('data-error');
    nameHelp.textContent = helpText;
    renderOrder();
    location.hash = 'menu';
  });

  /* ---------- which screen shows ---------- */
  const route = () => {
    const hash = location.hash.slice(1);
    let view = 'menu';
    if (hash.startsWith('drink-') && openDrink(hash.slice(6))) view = 'drink';
    else if (hash === 'order') view = 'order';
    else if (hash === 'ticket' && state.placed) view = 'ticket';
    if (view === 'ticket') renderTicket();
    const changed = root.dataset.view && root.dataset.view !== view;
    root.dataset.view = view;
    if (changed) {
      window.scrollTo(0, 0);
      const head = view === 'order' ? $('#order-head') : $('#view-' + view + ' h1');
      if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
    }
  };
  window.addEventListener('hashchange', route);
  renderOrder();
  route();
})();
