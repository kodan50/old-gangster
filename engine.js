/* Old Gangster ("Three Towers") rules engine. No DOM; state is plain JSON.
   Ranks are 2..14 (11=J, 12=Q, 13=K, 14=A). 2 is wild, 10 kills the pile. */
(function (root) {
  'use strict';

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* opts: { names: [..2 to 4], decks: 1..n, dealer: seat, rng } */
  function newGame(opts) {
    const rng = opts.rng || Math.random;
    const cards = [];
    for (let d = 0; d < (opts.decks || 1); d++)
      for (let s = 0; s < 4; s++)
        for (let r = 2; r <= 14; r++) cards.push({ id: `${d}-${s}-${r}`, r, s });
    shuffle(cards, rng);

    const n = opts.names.length;
    const dealer = (opts.dealer || 0) % n;
    const players = opts.names.map(name => ({ name, hand: [], up: [null, null, null], down: [null, null, null], ready: false, out: false, known: [], burnedBy: null }));
    const seats = players.map((_, i) => (dealer + 1 + i) % n);
    for (let k = 0; k < 3; k++) seats.forEach(i => { players[i].down[k] = cards.pop(); });
    for (let round = 0; round < 2; round++)
      seats.forEach(i => { for (let k = 0; k < 3; k++) players[i].hand.push(cards.pop()); });

    return { players, draw: cards, pile: [], dead: 0, dealer, turn: seats[0], phase: 'setup', follow: false, by: null, slip: null, finished: [], loser: null };
  }

  function need(ok, msg) { if (!ok) throw new Error(msg); }

  /* Each player moves three hand cards onto their face-down cards. */
  function placeUp(g, p, ids) {
    const pl = g.players[p];
    need(g.phase === 'setup' && !pl.ready, 'Cards are already placed.');
    need(new Set(ids).size === 3, 'Choose exactly three cards.');
    const chosen = ids.map(id => pl.hand.find(c => c.id === id));
    need(chosen.every(Boolean), 'Those cards are not in your hand.');
    pl.hand = pl.hand.filter(c => !ids.includes(c.id));
    pl.up = chosen;
    pl.ready = true;
    if (g.players.every(x => x.ready)) start(g);
  }

  /* Lowest card in hand (3 is lowest, 2 is wild) leads; ties go to dealer's left. */
  function start(g) {
    const n = g.players.length;
    let best = Infinity;
    for (let i = 1; i <= n; i++) {
      const seat = (g.dealer + i) % n;
      const low = Math.min(...g.players[seat].hand.map(c => c.r === 2 ? 15 : c.r));
      if (low < best) { best = low; g.turn = seat; }
    }
    g.phase = 'play';
  }

  function source(g, p) {
    const pl = g.players[p];
    if (pl.hand.length) return 'hand';
    if (pl.down.some(Boolean)) return 'down';
    return null;
  }

  function beats(g, card) {
    const top = g.pile[g.pile.length - 1];
    return !top || top.r === 2 || card.r === 2 || card.r === 10 || card.r >= top.r;
  }

  /* Cards the player may choose from (none while playing blind). */
  function available(g, p) {
    return g.players[p].hand;
  }

  /* Cards everyone has seen go into this player's hand. */
  function saw(pl, cards) { pl.known = (pl.known || []).concat(cards.map(c => c.id)); }

  /* With the hand and draw pile gone, the face-up cards are picked up as a new hand. */
  function collect(g, p) {
    const pl = g.players[p];
    if (pl.hand.length || g.draw.length || !pl.up.some(Boolean)) return false;
    pl.hand = pl.up.filter(Boolean);
    pl.up = [null, null, null];
    saw(pl, pl.hand);
    return true;
  }

  function refill(g, p) {
    const hand = g.players[p].hand;
    let n = 0;
    while (hand.length < 3 && g.draw.length) { hand.push(g.draw.pop()); n++; }
    return n;
  }

  function nextTurn(g) {
    const n = g.players.length;
    do { g.turn = (g.turn + 1) % n; } while (g.players[g.turn].out);
  }

  function checkTurn(g, p) {
    need(g.phase === 'play', 'The game is not in play.');
    need(g.turn === p, 'It is not your turn.');
  }

  /* Put already-removed cards on the pile and resolve what happens next. */
  function resolve(g, p, cards) {
    const pl = g.players[p];
    const rank = cards[0].r;
    g.pile.push(...cards);
    g.by = p;
    /* Four of a rank on top kills, whether played at once or built up over turns. */
    const kill = rank === 10 || (g.pile.length >= 4 && g.pile.slice(-4).every(c => c.r === rank));
    const wild = !kill && rank === 2;
    if (kill) { g.dead += g.pile.length; g.burned = g.pile[g.pile.length - 1]; g.pile = []; }
    /* After a 2 the draw is optional, unless the hand is empty. */
    if (!wild || !pl.hand.length) refill(g, p);
    /* A matching card, held or just drawn, may be added before anyone else moves. */
    const match = kill || wild ? [] : pl.hand.filter(c => c.r === rank);
    g.slip = match.length ? { p, ids: match.map(c => c.id) } : null;
    const took = collect(g, p);
    g.follow = wild;
    const events = [{ type: 'play', p, cards }];
    if (kill) events.push({ type: 'kill', p });
    if (took) events.push({ type: 'towers', p });

    if (!source(g, p)) {
      pl.out = true;
      g.follow = false;
      g.finished.push(p);
      events.push({ type: 'out', p });
      const left = g.players.map((x, i) => i).filter(i => !g.players[i].out);
      if (left.length === 1) {
        g.phase = 'over';
        g.loser = left[0];
        events.push({ type: 'over', p: left[0] });
      } else nextTurn(g);
    } else if (!kill && !wild) nextTurn(g);
    return events;
  }

  /* Play one or more cards of the same rank from hand. */
  function play(g, p, ids) {
    checkTurn(g, p);
    const pl = g.players[p];
    const pool = available(g, p);
    const cards = ids.map(id => pool.find(c => c.id === id));
    need(ids.length && new Set(ids).size === ids.length && cards.every(Boolean), 'Those cards cannot be played now.');
    need(cards.every(c => c.r === cards[0].r), 'Cards played together must share a rank.');
    need(beats(g, cards[0]), 'That card is too low.');
    pl.hand = pl.hand.filter(c => !ids.includes(c.id));
    return resolve(g, p, cards);
  }

  /* Out of turn, but only until the next player plays or picks up. */
  function canSlip(g, p) { return g.phase === 'play' && !!g.slip && g.slip.p === p; }
  /* Slips every matching card, or only the ones named in `only`. */
  function slip(g, p, only) {
    need(canSlip(g, p), 'Too late to slip that card in.');
    const pl = g.players[p], ids = only || g.slip.ids;
    need(ids.length && ids.every(id => g.slip.ids.includes(id)), 'That card cannot be slipped in.');
    const cards = pl.hand.filter(c => ids.includes(c.id));
    pl.hand = pl.hand.filter(c => !ids.includes(c.id));
    g.turn = p;
    const events = resolve(g, p, cards);
    events[0].type = 'slip';
    return events;
  }

  /* Turn over one face-down card. If it can't be played, take it and the pile. */
  function flip(g, p, slot) {
    checkTurn(g, p);
    need(source(g, p) === 'down', 'You still have other cards to play.');
    const pl = g.players[p];
    const card = pl.down[slot];
    need(card, 'There is no card there.');
    pl.down[slot] = null;
    g.slip = null;
    if (beats(g, card)) return resolve(g, p, [card]);
    pl.hand = g.pile.concat(card);
    saw(pl, pl.hand);
    pl.burnedBy = g.by;
    g.pile = [];
    g.follow = false;
    return [{ type: 'miss', p, cards: [card] }];
  }

  /* Allowed on your turn, but not once you've played a 2. The same player then leads anything. */
  function pickUp(g, p) {
    checkTurn(g, p);
    need(g.pile.length, 'There is nothing to pick up.');
    need(!g.follow, 'Follow your 2 with a card first.');
    const count = g.pile.length, pl = g.players[p];
    /* Only a forced pickup is something to hold against the last player. */
    const forced = !pl.hand.some(c => beats(g, c));
    if (forced) pl.burnedBy = g.by;
    g.slip = null;
    saw(pl, g.pile);
    pl.hand.push(...g.pile);
    g.pile = [];
    g.follow = false;
    return [{ type: 'pickup', p, count, forced }];
  }

  /* The optional draw between a 2 and the card that follows it. */
  function canDraw(g, p) {
    return g.phase === 'play' && g.turn === p && g.follow && g.draw.length > 0 && g.players[p].hand.length < 3;
  }
  function drawUp(g, p) {
    need(canDraw(g, p), 'You cannot draw now.');
    return [{ type: 'draw', p, count: refill(g, p) }];
  }

  const api = { newGame, placeUp, play, flip, pickUp, drawUp, canDraw, slip, canSlip, source, available, beats, collect };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Towers = api;
})(this);
