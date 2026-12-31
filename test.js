/* Run with: node test.js */
const assert = require('assert');
const T = require('./engine.js'), AI = require('./ai.js');
AI.settings.samples = 4;
let seed = 1;
const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const c = (r, i = 0) => ({ id: `t-${i}-${r}`, r, s: i });
function table(hand, pile = [], draw = []) {
  const g = T.newGame({ names: ['A', 'B'], rng });
  Object.assign(g, { phase: 'play', turn: 0, pile, draw });
  g.players[0].hand = hand;
  return g;
}
let g = table([c(7), c(3)], [c(7, 1)]);
T.play(g, 0, ['t-0-7']); assert.equal(g.turn, 1, 'equal rank is legal and passes the turn');
g = table([c(3)], [c(11)]);
assert.throws(() => T.play(g, 0, ['t-0-3']), /too low/);
T.pickUp(g, 0); assert.equal(g.turn, 0); assert.equal(g.players[0].hand.length, 2);
g = table([c(10), c(4)], [c(14)], [c(5), c(6)]);
T.play(g, 0, ['t-0-10']); assert.equal(g.burned.r, 10, 'the killing card shows on the discard'); assert.equal(g.pile.length, 0); assert.equal(g.turn, 0); assert.equal(g.players[0].hand.length, 3);
g = table([c(2), c(3)], [c(14)], [c(5), c(6)]);
T.play(g, 0, ['t-0-2']); assert(T.canDraw(g, 0));
T.play(g, 0, ['t-0-3']); assert.equal(g.turn, 1, 'any card follows a 2');
g = table([c(6, 0), c(6, 1), c(6, 2), c(6, 3), c(9)], [c(4)]);
T.play(g, 0, ['t-0-6', 't-1-6', 't-2-6', 't-3-6']); assert.equal(g.pile.length, 0); assert.equal(g.turn, 0);
g = table([c(6, 2), c(6, 3), c(9)], [c(4), c(6, 0), c(6, 1)]);
T.play(g, 0, ['t-2-6', 't-3-6']); assert.equal(g.pile.length, 0, 'two 6s on two 6s kill'); assert.equal(g.turn, 0);
g = table([c(12, 3), c(9)], [c(12, 0), c(12, 1), c(12, 2)]);
T.play(g, 0, ['t-3-12']); assert.equal(g.pile.length, 0, 'the fourth face card kills'); assert.equal(g.turn, 0);
g = table([c(6, 2), c(9)], [c(6, 0), c(6, 1)]);
T.play(g, 0, ['t-2-6']); assert.equal(g.pile.length, 3, 'three of a rank stay'); assert.equal(g.turn, 1);
g = table([c(6, 3), c(9)], [c(6, 0), c(6, 1), c(2), c(6, 2)]);
T.play(g, 0, ['t-3-6']); assert.equal(g.pile.length, 5, 'the four must be in a row');
g = table([], [c(13)]); g.players[0].up = [null, null, null]; g.players[0].down = [c(4), null, null];
T.flip(g, 0, 0); assert.equal(g.players[0].hand.length, 2, 'a failed blind card takes the pile');
g = table([c(5)], []); g.players[0].up = [c(9), c(8), c(12)];
T.play(g, 0, ['t-0-5']); assert.equal(g.players[0].hand.length, 3, 'face-up cards become the hand');
const seat = (name, hand, pile, draw) => { const t = table(hand, pile, draw); t.players[0].name = name; t.players[1].name = 'You'; return t; };
g = seat('Dot', [c(10), c(2), c(13)], [c(4)], [c(5)]);
AI.act(g, 0, rng); assert.equal(g.pile[g.pile.length - 1].r, 13, 'Dot holds back 2s and 10s');
/* Moving unseen cards around must not change what Knuckles does. */
const choice = swap => {
  let s = 5; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const a = [c(3, 1), c(4, 1), c(6, 1)], b = [c(14, 1), c(2, 1), c(10, 1)];
  const t = seat('Knuckles', [c(5), c(8), c(12)], [c(4)], swap ? a.slice() : b.slice());
  t.players[1].hand = swap ? b.slice() : a.slice();
  t.players.forEach((x, i) => { x.down = [c(7 + i, 2), c(9 + i, 2), c(11 + i, 2)]; x.up = [c(7 + i, 3), c(9 + i, 3), c(11 + i, 3)]; });
  AI.act(t, 0, r); return t.pile.map(x => x.r).join();
};
assert.equal(choice(false), choice(true));
g = seat('Dot', [c(3)], [c(9)]); T.pickUp(g, 0); assert(g.players[0].known.includes('t-0-9'), 'picked up cards are remembered');
g = table([c(12), c(3), c(4)], [c(9)], [c(12, 1)]);
T.play(g, 0, ['t-0-12']); assert(T.canSlip(g, 0), 'drew the rank just played'); assert.equal(g.turn, 1);
T.slip(g, 0); assert.equal(g.pile.length, 3); assert.equal(g.turn, 1);
g = table([c(12), c(3), c(4)], [c(9)], [c(12, 1)]); g.players[1].hand = [c(14, 1), c(5, 1)];
T.play(g, 0, ['t-0-12']); T.play(g, 1, ['t-1-14']); assert(!T.canSlip(g, 0), 'too late once the next player moves');
g = table([c(12), c(3), c(4)], [c(12, 2), c(12, 3)], [c(12, 1)]);
T.play(g, 0, ['t-0-12']); T.slip(g, 0); assert.equal(g.pile.length, 0, 'a slipped fourth card kills'); assert.equal(g.turn, 0);
g = table([c(3, 0), c(3, 1), c(3, 2), c(9)], [c(2)]);
T.play(g, 0, ['t-0-3']); assert(T.canSlip(g, 0), 'a match already in hand can be slipped');
T.slip(g, 0, ['t-1-3']); assert.equal(g.pile.length, 3); assert(T.canSlip(g, 0), 'and then the next one');
g = table([c(2), c(3), c(4)], [c(14)]);
T.play(g, 0, ['t-0-2']); assert.throws(() => T.pickUp(g, 0), /Follow your 2/);
console.log('rule checks passed');

/* Computer-only games must finish and never lose a card. */
let longest = 0, total = 0;
for (let i = 0; i < 600; i++) {
  const n = 2 + i % 3, decks = 1 + i % 4;
  const g = T.newGame({ names: Array.from({ length: n }, (_, k) => ['Vinnie', 'Dot', 'Knuckles', 'cpu'][(i + k) % 4]), decks, dealer: i % n, rng });
  g.players.forEach((_, p) => T.placeUp(g, p, AI.chooseUp(g, p, rng)));
  let turns = 0;
  while (g.phase === 'play') {
    AI.act(g, g.turn, rng);
    if (g.slip && rng() < 0.5) T.slip(g, g.slip.p);
    assert(++turns < 20000, 'game did not finish: ' + g.players.map(x => x.name + ' hand=' + x.hand.map(c => c.r) + ' down=' + x.down.filter(Boolean).length) + ' pile=' + g.pile.map(c => c.r) + ' draw=' + g.draw.length);
    const held = g.players.reduce((s, x) => s + x.hand.length + x.up.filter(Boolean).length + x.down.filter(Boolean).length, 0);
    assert.equal(held + g.pile.length + g.draw.length + g.dead, 52 * decks);
  }
  assert.equal(g.finished.length, n - 1);
  longest = Math.max(longest, turns); total += turns;
}
console.log(`600 games finished; average ${Math.round(total / 600)} actions, longest ${longest}`);

/* Head to head, the harder player should win more. */
for (const [a, b] of [['Dot', 'Vinnie'], ['Knuckles', 'Vinnie'], ['Knuckles', 'Dot']]) {
  let wins = 0;
  for (let i = 0; i < 600; i++) {
    const g = T.newGame({ names: i % 2 ? [a, b] : [b, a], dealer: (i >> 1) % 2, rng });
    g.players.forEach((_, p) => T.placeUp(g, p, AI.chooseUp(g, p, rng)));
    let turns = 0;
    while (g.phase === 'play') { AI.act(g, g.turn, rng); assert(++turns < 20000, 'game did not finish: ' + g.players.map(x => x.name + ' hand=' + x.hand.map(c => c.r) + ' down=' + x.down.filter(Boolean).length) + ' pile=' + g.pile.map(c => c.r) + ' draw=' + g.draw.length); }
    if (g.players[g.finished[0]].name === a) wins++;
  }
  console.log(`${a} beats ${b} in ${Math.round(wins / 6)}% of games`);
}
