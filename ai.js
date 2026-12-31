/* Computer players. They use only what anyone at the table can see: their own hand,
   the face-up cards, the pile, hand sizes, and cards someone was seen picking up.
   They never look at a face-down card or an unseen card. */
(function (root) {
  'use strict';
  const T = typeof module !== 'undefined' ? require('./engine.js') : root.Towers;
  const worth = r => r === 10 ? 100 : r === 2 ? 90 : r;
  const special = r => r === 2 || r === 10;

  /* Who is who. A name not listed here plays like Dot. */
  const ROSTER = {
    Vinnie: { level: 'Easy', style: 'reckless', reflex: 1600, notices: 0.5, about: 'Plays on impulse and blows 10s and 2s early.' },
    Dot: { level: 'Medium', style: 'careful', reflex: 900, notices: 0.9, about: 'Sheds low cards and saves 2s and 10s.' },
    Knuckles: { level: 'Hard', style: 'grudge', reflex: 600, notices: 1, about: 'Counts cards, thinks ahead, and wants you to lose.' }
  };
  const styleOf = pl => (ROSTER[pl.name] || ROSTER.Dot).style;
  /* How long this player takes to slip a card in, or null if they miss the chance. */
  const reflex = (pl, rng = Math.random) => { const who = ROSTER[pl.name] || ROSTER.Dot; return rng() < who.notices ? who.reflex : null; };

  function chooseUp(g, p, rng = Math.random) {
    const hand = g.players[p].hand, style = styleOf(g.players[p]);
    let score = c => worth(c.r);
    if (style === 'reckless') { const luck = new Map(hand.map(c => [c.id, rng()])); score = c => luck.get(c.id); }
    /* Matching face-up cards come back as a pair, so Knuckles values them. */
    if (style === 'grudge') score = c => worth(c.r) + (hand.filter(x => x.r === c.r).length > 1 && !special(c.r) ? 4 : 0);
    return [...hand].sort((a, b) => score(b) - score(a)).slice(0, 3).map(c => c.id);
  }

  const any = (list, rng) => list[Math.floor(rng() * list.length)];

  /* How many cards of this rank are in a row on top of the pile. */
  function run(g, r) {
    let n = 0;
    while (n < g.pile.length && g.pile[g.pile.length - 1 - n].r === r) n++;
    return n;
  }
  const kills = (g, group) => group[0].r === 10 || run(g, group[0].r) + group.length >= 4;

  /* Vinnie: any legal card, leaning low, and not always the whole set. */
  function reckless(g, p, groups, rng) {
    const pool = g.follow && groups.some(x => !special(x[0].r)) ? groups.filter(x => x[0].r !== 2) : groups;
    const pick = rng() < 0.35 ? any(pool, rng) : [any(pool, rng), any(pool, rng)].sort((a, b) => a[0].r - b[0].r)[0];
    return pick[0].r === 10 || rng() < 0.3 ? [pick[0]] : pick;
  }

  /* Dot: completes a four, otherwise lowest first, with 2s and 10s held back. */
  function careful(g, p, groups, rng) {
    const plain = groups.filter(x => !special(x[0].r));
    const tens = groups.find(x => x[0].r === 10), twos = groups.find(x => x[0].r === 2);
    const four = plain.find(x => kills(g, x));
    if (four) return four;
    if (tens && g.pile.length >= 8 && rng() < 0.6) return [tens[0]];
    if (plain.length) return plain[0];
    if (twos && !(tens && g.pile.length >= 4)) return [twos[0]];
    return [tens[0]];
  }

  /* How many ways Knuckles imagines the unseen cards before each move. */
  const settings = { samples: 80 };
  /* Looking ahead only works when imagined games reach the end, so he saves it for late play. */
  const LATE_DRAW = 12, LATE_CARDS = 45;
  /* How much better (per imagined deal) a 2, a 10 or a chosen pickup must do to be worth it. */
  const MARGIN = 0.06;

  /* A copy of the game with every card Knuckles can't see dealt out afresh. He knows
     which cards are unaccounted for, as a card counter would, but not where they are. */
  function imagine(g, p, rng) {
    const known = pl => new Set(pl.known || []);
    const hidden = (pl, i) => { const k = known(pl); return i === p ? [] : pl.hand.filter(c => !k.has(c.id)); };
    const pool = g.draw.concat(...g.players.map((pl, i) => hidden(pl, i).concat(pl.down.filter(Boolean))))
      .sort((a, b) => a.id < b.id ? -1 : 1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const players = g.players.map((pl, i) => {
      const unseen = new Set(hidden(pl, i).map(c => c.id));
      return Object.assign({}, pl, {
        hand: pl.hand.map(c => unseen.has(c.id) ? pool.pop() : c),
        down: pl.down.map(c => c && pool.pop()), up: pl.up.slice()
      });
    });
    return Object.assign({}, g, { players, draw: pool, pile: g.pile.slice(), finished: g.finished.slice() });
  }
  const copy = g => Object.assign({}, g, {
    players: g.players.map(pl => Object.assign({}, pl, { hand: pl.hand.slice(), down: pl.down.slice(), up: pl.up.slice() })),
    draw: g.draw.slice(), pile: g.pile.slice(), finished: g.finished.slice()
  });

  const held = pl => pl.hand.length + pl.up.filter(Boolean).length + pl.down.filter(Boolean).length;

  /* 1 for first out down to 0 for last, plus extra for finishing ahead of you. */
  function payoff(g, p) {
    const place = i => g.finished.includes(i) ? g.finished.indexOf(i)
      : g.phase === 'over' ? g.players.length - 1 : g.finished.length + held(g.players[i]) / 1000;
    const mine = place(p);
    return 1 - mine / (g.players.length - 1) + (g.human !== null && p !== 0 && mine < place(0) ? 0.5 : 0);
  }

  /* Until then: clear the pile when he can, trap a hand he knows, otherwise play soundly. */
  function sound(g, p, groups, rng) {
    let next = (p + 1) % g.players.length;
    while (g.players[next].out) next = (next + 1) % g.players.length;
    const them = g.players[next], seen = them.hand.filter(c => (them.known || []).includes(c.id));
    const four = groups.find(x => x[0].r !== 10 && kills(g, x));
    if (four) return four;
    if (them.hand.length && seen.length === them.hand.length && !seen.some(c => special(c.r))) {
      const lock = groups.find(x => !special(x[0].r) && seen.every(c => c.r < x[0].r));
      if (lock) return lock;
    }
    return careful(g, p, groups, rng);
  }

  /* Late in the game, tries every move in the same imagined deals, playing each out as Dot would. */
  function grudge(g, p, groups, rng) {
    const cards = g.draw.length + g.players.reduce((n, pl) => n + held(pl), 0);
    if (g.draw.length > LATE_DRAW || cards > LATE_CARDS) return sound(g, p, groups, rng);

    /* A sure thing needs no thought: clear the pile with four of a rank. */
    const four = groups.find(x => x[0].r !== 10 && kills(g, x));
    if (four) return four;
    const costly = m => m === null || special(m[0].r);
    const moves = groups.slice();
    if (g.pile.length && !g.follow) moves.push(null);
    if (moves.length === 1) return moves[0];
    const total = moves.map(() => 0);
    for (let s = 0; s < settings.samples; s++) {
      const world = imagine(g, p, rng);
      moves.forEach((move, m) => {
        const t = copy(world);
        if (move) T.play(t, p, move.map(c => c.id)); else T.pickUp(t, p);
        for (let k = 0; t.phase === 'play' && k < 600; k++) step(t, t.turn, rng, 'careful');
        total[m] += payoff(t, p);
      });
    }
    const score = m => total[m] - (costly(moves[m]) ? MARGIN * settings.samples : 0);
    return moves[moves.map((_, m) => m).sort((a, b) => score(b) - score(a))[0]];
  }

  /* Takes one action for player p and returns the engine events. */
  function act(g, p, rng = Math.random) { return step(g, p, rng, styleOf(g.players[p])); }
  function step(g, p, rng, style) {
    const pl = g.players[p];
    if (T.canDraw(g, p)) return T.drawUp(g, p);
    if (T.source(g, p) === 'down') {
      const slots = [0, 1, 2].filter(i => pl.down[i]);
      return T.flip(g, p, any(slots, rng));
    }
    const legal = T.available(g, p).filter(c => T.beats(g, c));
    if (!legal.length) return T.pickUp(g, p);

    const byRank = {};
    legal.forEach(c => (byRank[c.r] = byRank[c.r] || []).push(c));
    const groups = Object.values(byRank).sort((a, b) => a[0].r - b[0].r);

    let pick;
    /* Vary the lead now and then, or two players can trade the same cards forever. */
    const looking = style === 'grudge' && g.draw.length <= LATE_DRAW;
    const ordinary = groups.filter(x => !special(x[0].r));
    if (!looking && !g.pile.length && rng() < (g.draw.length ? 0.1 : 0.3)) pick = any(ordinary.length ? ordinary : groups, rng);
    else pick = { reckless, careful, grudge }[style](g, p, groups, rng);
    return pick ? T.play(g, p, pick.map(c => c.id)) : T.pickUp(g, p);
  }

  const api = { ROSTER, settings, chooseUp, act, reflex };
  if (typeof module !== 'undefined') module.exports = api;
  else root.TowersAI = api;
})(this);
