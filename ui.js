/* Table UI. Seat 0 is you unless you're spectating; every move goes through the engine. */
(function () {
  'use strict';
  const T = window.Towers, AI = window.TowersAI, LOG = window.TowersLog;
  const $ = id => document.getElementById(id);
  const SUITS = ['♠', '♥', '♦', '♣'];
  const rank = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r] || String(r));
  const label = c => rank(c.r) + SUITS[c.s];
  const ROSTER = AI.ROSTER, ALL = Object.keys(ROSTER);
  /* Extra time computer players wait while you have a card you could slip in. */
  const SLIP_GRACE = 250;
  let S, timer, shownPile, slipTimer, slipSeen, paused = false;
  /* Your seat, or -1 when you're only watching. */
  const seat = () => S.watch ? -1 : 0;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function face(c, onClick, cls) {
    const e = el(onClick === undefined ? 'div' : 'button', 'card' + (c.s === 1 || c.s === 2 ? ' red' : '') + (cls ? ' ' + cls : ''));
    const inner = el('span');
    inner.append(rank(c.r), el('i', '', SUITS[c.s] + '\uFE0E'));
    e.append(inner);
    if (c.r === 2) e.append(el('small', '', 'wild'));
    if (c.r === 10) e.append(el('small', '', 'kill'));
    e.setAttribute('aria-label', label(c));
    if (onClick === null) e.disabled = true;
    else if (onClick) e.onclick = onClick;
    return e;
  }
  const back = (tag = 'div') => el(tag, 'card back');

  function deal() {
    const picked = [...$('opps').querySelectorAll('input:checked')].map(x => x.value), opp = picked.length;
    const choice = $('decks').value;
    const watch = $('watch').checked;
    if (opp < (watch ? 2 : 1)) { $('status').textContent = watch ? 'Choose at least two players to watch.' : 'Choose at least one opponent.'; return; }
    const names = watch ? picked : ['You', ...picked];
    const decks = choice === '?' ? 2 + Math.floor(Math.random() * 3) : +choice;
    const dealer = S ? (S.g.dealer + 1) % names.length : names.length - 1;
    const g = T.newGame({ names, decks, dealer });
    /* Knuckles's grudge is against a person; with none at the table he just plays to win. */
    g.human = watch ? null : 0;
    names.forEach((_, p) => { if (watch || p) T.placeUp(g, p, AI.chooseUp(g, p)); });
    S = { g, sel: [], log: [], mystery: choice === '?', decks, picked, choice, watch };
    paused = false;
    if (watch) {
      S.log = [`${g.players[g.turn].name} holds the lowest card and goes first`];
      LOG.start(g, S.log[0]);
    }
    render();
  }

  function describe(ev) {
    const g = S.g, you = ev.p === seat(), who = g.players[ev.p].name;
    const v = (a, b) => you ? `You ${a}` : `${who} ${b}`;
    const cards = ev.cards && ev.cards.map(label).join(' ');
    switch (ev.type) {
      case 'play': return v('play', 'plays') + ' ' + cards;
      case 'kill': return v('kill', 'kills') + ' the pile and ' + (you ? 'go' : 'goes') + ' again';
      case 'pickup': return v('pick up', 'picks up') + ` ${ev.count} card${ev.count > 1 ? 's' : ''}` + (ev.forced ? '' : ' by choice');
      case 'miss': return v('turn over', 'turns over') + ` ${cards}, too low, and ` + (you ? 'take' : 'takes') + ' the pile';
      case 'slip': return v('slip', 'slips') + ' in ' + cards;
      case 'draw': return v('draw', 'draws');
      case 'towers': return v('pick up your', 'picks up their') + ' face-up cards';
      case 'out': return v('are', 'is') + ' out of cards';
      case 'over': return v('are', 'is') + ' the last one holding cards';
    }
  }

  function apply(events) {
    const lines = events.map(describe);
    lines.forEach(line => S.log.unshift(line));
    S.log.length = Math.min(S.log.length, 3);
    S.sel = [];
    if (lines.length) LOG.record(S.g, lines.join('. '));
    render();
  }

  function act(fn) {
    try {
      const events = fn();
      apply(events.concat(autoDraw()));
    }
    catch (err) { $('status').textContent = err.message; }
  }

  /* Gameplay option: take the optional draw after a 2 without being asked. */
  function autoDraw() {
    return !S.watch && $('auto-draw').checked && T.canDraw(S.g, 0) ? T.drawUp(S.g, 0) : [];
  }

  function toggle(c) {
    const g = S.g;
    if (S.sel.includes(c.id)) S.sel = S.sel.filter(id => id !== c.id);
    else if (g.phase === 'setup') { if (S.sel.length < 3) S.sel.push(c.id); }
    else {
      const first = T.available(g, 0).find(x => x.id === S.sel[0]);
      S.sel = first && first.r === c.r ? S.sel.concat(c.id) : [c.id];
    }
    render();
  }

  /* Low to high, with the 2s and 10s at the end. */
  const byRank = cards => [...cards].sort((a, b) => (a.r === 2 || a.r === 10) - (b.r === 2 || b.r === 10) || a.r - b.r);

  function towers(p) {
    const g = S.g, pl = g.players[p], mine = p === seat();
    const src = g.phase === 'setup' ? null : T.source(g, p);
    const myTurn = mine && g.phase === 'play' && g.turn === p;
    return [0, 1, 2].map(i => {
      const t = el('div', 'tower'), d = pl.down[i], u = pl.up[i];
      if (d) {
        const flip = myTurn && src === 'down';
        const b = back(flip ? 'button' : 'div');
        if (flip) { b.setAttribute('aria-label', `Turn over face-down card ${i + 1}`); b.onclick = () => act(() => T.flip(g, 0, i)); }
        t.append(b);
      } else t.append(el('div', 'card empty'));
      if (u) {
        t.append(face(u, undefined, 'upc'));
      }
      return t;
    });
  }

  function button(text, onClick, cls, disabled) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.disabled = !!disabled;
    b.onclick = onClick;
    return b;
  }

  function render() {
    const g = S.g, me = g.players[0];
    const playing = g.phase === 'play', myTurn = playing && g.turn === seat();

    $('opps-area').replaceChildren(...g.players.map((pl, p) => {
      if (p === seat()) return '';
      const box = el('div', 'seat' + (playing && g.turn === p ? ' turn' : ''));
      const t = el('div', 'towers');
      t.append(...towers(p));
      const place = g.finished.indexOf(p);
      box.title = ROSTER[pl.name].about;
      box.append(el('div', 'name', pl.name), el('div', 'sub', ROSTER[pl.name].level), el('div', 'sub', pl.out ? (place === 0 ? 'Out first: winner' : `Out, place ${place + 1}`) : g.loser === p ? 'Loser' : `${pl.hand.length} in hand`), t);
      if (S.watch) {
        const shown = el('div', 'shown');
        shown.append(...byRank(pl.hand).map(c => face(c)));
        box.append(shown);
      }
      return box;
    }));

    $('draw').replaceChildren(g.draw.length ? back() : el('div', 'card empty'));
    $('draw-n').textContent = g.draw.length ? (S.mystery ? 'Draw pile: ? left' : `Draw pile: ${g.draw.length}`) : 'Draw pile gone';
    /* Rebuilding the pile replays the landing animation, so only do it when the cards change. */
    const pileKey = g.pile.map(c => c.id).join();
    if (pileKey !== shownPile) {
      shownPile = pileKey;
      $('pile').replaceChildren(...(g.pile.length ? g.pile.slice(-4).map(c => face(c)) : [el('div', 'card empty')]));
      if (!g.pile.length) $('pile').firstChild.style.marginLeft = '-28px';
    }
    $('pile-n').textContent = g.pile.length ? `Pile: ${g.pile.length}` : 'Pile is empty';

    /* The top card of the last killed pile. Hidden, but keeping its place, until there is one. */
    $('discard-area').style.visibility = g.burned ? 'visible' : 'hidden';
    $('discard').replaceChildren(...(g.burned ? [face(g.burned)] : []));

    $('log').replaceChildren(...S.log.map(t => el('li', '', t)));
    $('my-towers').hidden = $('hand').hidden = S.watch;
    $('my-towers').replaceChildren(...(S.watch ? [] : towers(0)));

    const hand = S.watch ? [] : byRank(me.hand);
    /* Cards of one rank share a column. */
    const columns = new Map();
    hand.forEach(c => {
      const late = T.canSlip(g, seat()) && g.slip.ids.includes(c.id);
      const usable = late || g.phase === 'setup' || (myTurn && T.beats(g, c));
      if (!columns.has(c.r)) columns.set(c.r, el('div', 'col'));
      columns.get(c.r).append(face(c, usable ? (late ? () => act(() => T.slip(g, 0, [c.id])) : () => toggle(c)) : null, S.sel.includes(c.id) ? 'sel' : ''));
    });
    $('hand').replaceChildren(...columns.values());

    const actions = [];
    let status;
    if (g.phase === 'setup') {
      status = 'Pick three cards to build on your towers. High cards, 10s and 2s help most.';
      actions.push(button(`Place cards (${S.sel.length}/3)`, () => {
        T.placeUp(g, 0, S.sel);
        S.log = [`${g.turn === 0 ? 'You hold' : g.players[g.turn].name + ' holds'} the lowest card and ${g.turn === 0 ? 'go' : 'goes'} first`];
        LOG.start(g, S.log[0]);
        S.sel = [];
        render();
      }, 'go', S.sel.length !== 3));
    } else if (g.phase === 'over' && S.watch) {
      status = `${g.players[g.finished[0]].name} won and ${g.players[g.loser].name} lost.`;
      actions.push(button('Deal again', deal, 'go'));
    } else if (g.phase === 'over') {
      status = g.loser === 0 ? 'You are left holding cards. You lose this one.' : g.finished[0] === 0 ? 'You got out first. You win!' : `You're safe. ${g.players[g.finished[0]].name} won and ${g.players[g.loser].name} lost.`;
      actions.push(button('Deal again', deal, 'go'));
    } else if (myTurn) {
      const src = T.source(g, 0);
      if (src === 'down') status = 'Turn over one of your face-down cards.';
      else if (g.follow) status = 'Wild 2. Follow it with any card.';
      else if (!T.available(g, 0).some(c => T.beats(g, c))) status = "Nothing you have can beat that. Pick up the pile.";
      else status = !g.pile.length ? 'Your turn. Lead any card.' : `Your turn. Play ${rank(g.pile[g.pile.length - 1].r)} or higher, or a 2 or 10.`;
      if (src !== 'down') actions.push(button(S.sel.length > 1 ? `Play ${S.sel.length} cards` : 'Play card', () => act(() => T.play(g, 0, S.sel)), 'go', !S.sel.length));
      if (T.canDraw(g, 0)) actions.push(button('Draw first', () => act(() => T.drawUp(g, 0))));
      if (g.pile.length && !g.follow) actions.push(button('Pick up pile', () => act(() => T.pickUp(g, 0))));
    } else {
      status = paused ? `Paused. ${g.players[g.turn].name} is next.` : `${g.players[g.turn].name} is thinking`;
      if (S.watch) actions.push(button(paused ? 'Resume' : 'Pause', () => { paused = !paused; slipSeen = undefined; render(); }, 'go'));
    }
    if (T.canSlip(g, seat())) {
      const cards = me.hand.filter(c => g.slip.ids.includes(c.id));
      actions.push(button(`Slip in ${cards.map(label).join(' ')}`, () => act(() => T.slip(g, 0)), 'go'));
    }
    $('status').textContent = status;
    if (playing && !myTurn && !paused) {
      const dots = el('span', 'dots');
      dots.setAttribute('aria-hidden', 'true');
      dots.append(el('span', '', '.'), el('span', '', '.'), el('span', '', '.'));
      $('status').append(dots);
    }
    $('actions').replaceChildren(...actions);

    /* A computer player's chance to slip in runs on its own clock, so your clicks don't delay it. */
    if (g.slip !== slipSeen) {
      slipSeen = g.slip;
      clearTimeout(slipTimer);
      const chance = g.slip, wait = chance && !paused && chance.p !== seat() ? AI.reflex(g.players[chance.p]) : null;
      if (wait !== null) slipTimer = setTimeout(() => { if (S.g.slip === chance) apply(T.slip(S.g, chance.p)); }, wait);
    }

    clearTimeout(timer);
    if (playing && !paused && g.turn !== seat()) timer = setTimeout(() => apply(AI.act(g, g.turn)), S.watch ? 1100 : me.out ? 350 : T.canSlip(g, 0) ? 1100 + SLIP_GRACE : 1100);
  }

  ALL.forEach(name => {
    const lab = el('label'), box = el('input');
    box.type = 'checkbox';
    box.value = name;
    box.checked = true;
    lab.title = ROSTER[name].about;
    lab.append(box, ` ${name} (${ROSTER[name].level.toLowerCase()})`);
    $('opps').append(lab);
  });

  /* The choice is remembered where the browser allows it. */
  try { $('auto-draw').checked = localStorage.getItem('oldGangster.autoDraw') !== '0'; } catch (e) {}
  $('auto-draw').addEventListener('change', () => {
    try { localStorage.setItem('oldGangster.autoDraw', $('auto-draw').checked ? '1' : '0'); } catch (e) {}
    if (S) apply(autoDraw());
  });

  $('setup').addEventListener('submit', e => { e.preventDefault(); deal(); });

  window.claude?.hot?.snapshot(() => S);
  function boot(saved) {
    if (saved && saved.g) { S = saved; S.g.players.forEach((_, p) => T.collect(S.g, p)); $('opps').querySelectorAll('input').forEach(x => { x.checked = S.g.players.some(pl => pl.name === x.value); }); $('decks').value = S.choice; $('watch').checked = !!S.watch; render(); }
    else deal();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
})();
