# Old Gangster

A card game for one player against up to three computer opponents. Also known as Three Towers, and close to Shithead, Palace or Karma.

## Play

Open `index.html` in a browser. There is nothing to install or build.

## A night

A night is a run of games with the same players. Each game gives one point for every player you finish ahead of. The first to the target wins: 5 points per opponent for a short night, 10 for a long one. Seats are shuffled on every deal. The standings are kept if you reload; a half-played game is not.

## Rules

- Each player gets three face-down cards and six hand cards, then places three hand cards face up on the face-down ones.
- The lowest card in hand goes first (3 is lowest), ties going to the dealer's left.
- Play a card equal to or higher than the top of the pile. Aces are high. Cards of one rank can be played together.
- A 2 is wild and is followed by any card. A 10 kills the pile. So does four of a rank in a row on top, played at once or by different players. Whoever kills the pile plays again.
- Draw back to three cards while cards remain.
- If you hold or draw another card of the rank you just played, you may slip it on top before the next player moves.
- You may pick up the pile on your turn, but not after playing a 2, and must if you can't play. You then lead any card.
- With your hand and the draw pile gone, pick up your face-up cards. After those, play your face-down cards blind. A blind card that is too low goes to your hand with the pile.
- First out wins. The last one holding cards loses.

One to four decks can be shuffled together.

## Opponents

Before each game, choose any one, two or all three. It starts with just Vinnie, and seats are shuffled on every deal.

| Name | Level | How they play |
|---|---|---|
| Vinnie | Easy | Plays on impulse and blows 10s and 2s early. |
| Dot | Medium | Sheds low cards, saves 2s and 10s, and completes a four when able. |
| Knuckles | Hard | Remembers what was picked up and, late in the game, counts cards and plays each move out many ways before choosing. He wants to finish ahead of you. |

No computer player looks at face-down or unseen cards.

Tick **Spectate** to watch two or three of them play each other, with their hands showing.

## Code

| File | What it does |
|---|---|
| `engine.js` | Rules and game state, with no screen code |
| `ai.js` | Computer players |
| `ui.js`, `index.html` | The table you play on |
| `log.js` | Game log and replay |
| `test.js` | Rule checks and computer-only games: `node test.js` |
