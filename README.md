# Old Gangster

A card game for one player against up to three computer opponents. Also known as Three Towers, and close to Shithead, Palace or Karma.

## Play

Open `index.html` in a browser. There is nothing to install or build.

## Rules

- Each player gets three face-down cards and six hand cards, then places three hand cards face up on the face-down ones.
- The lowest card in hand goes first (3 is lowest), ties going to the dealer's left.
- Play a card equal to or higher than the top of the pile. Aces are high. Cards of one rank can be played together.
- A 2 is wild and is followed by any card. A 10 kills the pile. So does four of a rank in a row on top, played at once or by different players. Whoever kills the pile plays again.
- Draw back to three cards while cards remain.
- You may pick up the pile at any time, and must if you can't play. You then lead any card.
- With your hand and the draw pile gone, pick up your face-up cards. After those, play your face-down cards blind. A blind card that is too low goes to your hand with the pile.
- First out wins. The last one holding cards loses.

One to four decks can be shuffled together.

## Code

| File | What it does |
|---|---|
| `engine.js` | Rules and game state, with no screen code |
| `ai.js` | Computer players |
| `ui.js`, `index.html` | The table you play on |
| `test.js` | Rule checks and computer-only games: `node test.js` |
