/* Run with: node test.js */
const assert = require('assert');
const T = require('./engine.js'), AI = require('./ai.js');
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
T.play(g, 0, ['t-0-10']); assert.equal(g.pile.length, 0); assert.equal(g.turn, 0); assert.equal(g.players[0].hand.length, 3);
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
console.log('rule checks passed');

/* Computer-only games must finish and never lose a card. */
let longest = 0, total = 0;
for (let i = 0; i < 6000; i++) {
  const n = 2 + i % 3, decks = 1 + i % 4;
  const g = T.newGame({ names: Array(n).fill('cpu'), decks, dealer: i % n, rng });
  g.players.forEach((_, p) => T.placeUp(g, p, AI.chooseUp(g, p)));
  let turns = 0;
  while (g.phase === 'play') {
    AI.act(g, g.turn, rng);
    assert(++turns < 20000, 'game did not finish');
    const held = g.players.reduce((s, x) => s + x.hand.length + x.up.filter(Boolean).length + x.down.filter(Boolean).length, 0);
    assert.equal(held + g.pile.length + g.draw.length + g.dead, 52 * decks);
  }
  assert.equal(g.finished.length, n - 1);
  longest = Math.max(longest, turns); total += turns;
}
console.log(`6000 games finished; average ${Math.round(total / 6000)} actions, longest ${longest}`);
