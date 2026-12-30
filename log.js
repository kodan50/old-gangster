/* Game log and replay, for tracking down glitches. Records every move with all hands showing,
   keeps the last few games where the browser allows it, and can save them to a file. */
(function (root) {
  'use strict';
  const KEY = 'oldGangster.log', KEEP = 3;
  const $ = id => document.getElementById(id);
  const card = c => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[c.r] || c.r) + '♠♥♦♣'[c.s];
  const list = cards => cards.filter(Boolean).map(card).join(' ') || '-';
  let games = [], at = 0;
  try { games = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}

  const current = () => games[+$('log-game').value] || games[games.length - 1];

  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(games)); } catch (e) {}
  }

  function record(g, text) {
    const game = games[games.length - 1];
    if (!game) return;
    const following = !$('log-box').open || (+$('log-game').value === games.length - 1 && at >= game.frames.length - 1);
    game.frames.push({
      text, turn: g.phase === 'play' ? g.players[g.turn].name : null,
      pile: list(g.pile), draw: g.draw.length,
      players: g.players.map(p => ({ name: p.name, hand: list([...p.hand].sort((a, b) => a.r - b.r)), up: list(p.up), down: list(p.down) }))
    });
    store();
    if (following) at = game.frames.length - 1;
    show();
  }

  function start(g, text) {
    games.push({ when: new Date().toLocaleString(), frames: [] });
    games = games.slice(-KEEP);
    menu();
    at = 0;
    record(g, text);
  }

  function menu() {
    $('log-game').replaceChildren(...games.map((game, i) => new Option(`Game ${i + 1}: ${game.when}`, i)));
    $('log-game').value = games.length - 1;
  }

  function show() {
    if (!$('log-box').open) return;
    const game = current();
    if (!game) return;
    at = Math.max(0, Math.min(at, game.frames.length - 1));
    const f = game.frames[at];
    $('log-step').max = game.frames.length - 1;
    $('log-step').value = at;
    $('log-view').textContent = [
      `Move ${at} of ${game.frames.length - 1}`,
      f.text,
      '',
      `Pile (top is last): ${f.pile}`,
      `Draw pile: ${f.draw}`,
      f.turn ? `Next to move: ${f.turn}` : '',
      '',
      ...f.players.map(p => `${p.name}\n  hand: ${p.hand}\n  face up: ${p.up}\n  face down: ${p.down}`)
    ].join('\n');
  }

  function save() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(games, null, 1)], { type: 'application/json' }));
    a.download = 'old-gangster-log.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  menu();
  $('log-box').addEventListener('toggle', show);
  $('log-game').onchange = () => { at = 0; show(); };
  $('log-step').oninput = () => { at = +$('log-step').value; show(); };
  $('log-back').onclick = () => { at--; show(); };
  $('log-next').onclick = () => { at++; show(); };
  $('log-save').onclick = save;

  root.TowersLog = { start, record };
})(this);
