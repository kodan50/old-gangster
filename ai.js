/* Computer players. They read only their own hand, the face-up cards and the pile. */
(function (root) {
  'use strict';
  const T = typeof module !== 'undefined' ? require('./engine.js') : root.Towers;
  const worth = r => r === 10 ? 100 : r === 2 ? 90 : r;

  function chooseUp(g, p) {
    return [...g.players[p].hand].sort((a, b) => worth(b.r) - worth(a.r)).slice(0, 3).map(c => c.id);
  }

  /* Takes one action for player p and returns the engine events. */
  function act(g, p, rng = Math.random) {
    const pl = g.players[p];
    if (T.canDraw(g, p)) return T.drawUp(g, p);
    if (T.source(g, p) === 'down') {
      const slots = [0, 1, 2].filter(i => pl.down[i]);
      return T.flip(g, p, slots[Math.floor(rng() * slots.length)]);
    }
    const legal = T.available(g, p).filter(c => T.beats(g, c));
    if (!legal.length) return T.pickUp(g, p);

    const groups = {};
    legal.forEach(c => (groups[c.r] = groups[c.r] || []).push(c));
    const plain = Object.values(groups).filter(x => x[0].r !== 2 && x[0].r !== 10).sort((a, b) => a[0].r - b[0].r);
    const tens = groups[10], twos = groups[2];

    let pick;
    const quad = plain.find(x => x.length >= 4);
    if (quad && g.pile.length >= 4) pick = quad;
    else if (tens && g.pile.length >= 8 && rng() < 0.6) pick = [tens[0]];
    /* Once the draw pile is gone, vary the lead so two players can't trade the same cards forever. */
    else if (!g.pile.length && !g.draw.length && rng() < 0.3) { const all = Object.values(groups); pick = all[Math.floor(rng() * all.length)]; }
    else if (plain.length) pick = plain[0];
    else if (twos && !(tens && g.pile.length >= 4)) pick = [twos[0]];
    else pick = [tens[0]];
    return T.play(g, p, pick.map(c => c.id));
  }

  const api = { chooseUp, act };
  if (typeof module !== 'undefined') module.exports = api;
  else root.TowersAI = api;
})(this);
