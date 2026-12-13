# Kardland

Solitaire games for the browser, written in plain JavaScript (ES5, no frameworks, no build step),
served as static files at kardland.com. Currently: FreeCell and Klondike. The ongoing work is
**adding new solitaire games** to the lineup.

## Layout

| Path | What it is |
|---|---|
| `scripts/fiftytwo.js` | The card engine. Knows nothing about any game's rules. |
| `scripts/modal.js` | `prepare_modal_window (modalID, closeID)` → `{open, close}`. Used for win screens and dialogs. |
| `scripts/freecell.js` + `freecell.html` + `freecell.css` | FreeCell: page markup, page CSS, game logic in its own file. **Model new games on this.** |
| `klondike.html` + `klondike.css` | Klondike: its game logic is inline in the HTML (older style; don't copy that). |
| `index.html` | Home page: one thumbnail per game. |
| `kardland.css` | Shared styles (pill buttons, text boxes, modals) for every page. |
| `cards/` | Card faces `1c.svg`…`13s.svg` (rank + suit letter) and `back.png`. Shared by all games. |
| `images/` | Logos, table textures, per-game labels/thumbnails/region illustrations, stack placeholders. |

## The one rule: fiftytwo stays rule-agnostic

`fiftytwo.js` is the author's "CardEngine" idea (from earlier Objective-C iPad solitaires): a
`Table` holds `Stack`s, `Stack`s hold `Card`s, and **games supply all rules through delegate
callbacks** the table calls. Game-specific policy belongs in the game's file, never the engine.
When a game needs something the engine can't do, add a general mechanism: a new delegate with a
default that changes nothing, or an optional trailing argument whose omission keeps today's
behavior. Existing games must keep working unchanged. Discuss engine changes with the author
before making them.

## The engine API (as games use it)

Read the header comment at the top of each class in `fiftytwo.js`; it lists public and private
members. In brief:

**Setup**
- `table = new fiftytwo.Table ('cards')` (path to the card images).
- `table.addNewStack (identifier, role, hPos, vPos, hSpread, vSpread)` returns the `Stack`.
  Positions and spreads are in **card-width units** (`hPos 1.2` ≈ one card plus a gap), not pixels.
  `role` is a string the game chooses (`'FOUNDATION'`, `'TABLEAU'`, …) to find stacks by later.
  A negative `vPos` anchors from the bottom.
- Stack setters, chainable (every engine setter returns its object): `.setPlaceholderImage (src)`, `.setVSpreadFaceDown (s)` /
  `.setHSpreadFaceDown (s)` (tighter spread for face-down cards), `.setClickableWhenEmpty (true)`.
- `table.setCardWidth (px)` (height follows at 2.5:3.5). Games pick a width from the field width on
  load and on resize (see `size_the_card_table` in `freecell.js`).

**Dealing a game**
- `deck = table.newDeck (false)`, then `table.shuffle (deck)` (random), or
  `table.shuffle (deck, n)` (Microsoft FreeCell deal #n; only meaningful for a full 52-card deck).
- `table.flipCards (deck, true)` for face-up deals. `table.dealCardToStack (card, stack)`. Neither
  records undo.
- `table.performFunctionWhenLoadingComplete (fn)`; inside it,
  `table.appendCardElementsToElement (document.getElementById ('field'))`.
- New game: `table.reset ()`, empty the `#field` element's children, deal again (see
  `start_new_game` in `freecell.js`).

**Cards and stacks**
- `card.rank` (1 = Ace … 13 = King), `card.suit` (`cardSuit.DIAMONDS` 1, `CLUBS` 2, `HEARTS` 3,
  `SPADES` 4), `card.faceUp`, `card.compareColorWithCard (other)` → `cardColorComparison.SAME` /
  `OPPOSITE`.
- `stack.numberOfCards`, `stack.topCard ()`, `stack.cardAtIndex (i)`, `stack.indexOfCard (card)`,
  `stack.identifier`, `stack.role`. `table.stackWithIdentifier (id)`, `table.stacksWithRole (role)`.

**Moving cards** (each records one undo entry; `animate` true for the flying-card animation)
- `table.moveTopCardFromStackToStack (src, dest, animate, undoable)`
- `table.flipTopCard (stack, animate, undoable)`
- `table.moveTopCardFromStackToStackAndFlip (src, dest, animate, undoable)`
- These move **one card**. Multi-card moves happen through player drags, which the engine performs.

**Delegates** (assign on the table in `window.onload`; defaults allow everything / do nothing)
- `canDragCardFromStack (card, stack)` → may the player pick this card (and those on it) up?
- `canDragStackFromStackToStack (stack, srcStack, destStack)` → may they drop there?
- `isDragUndoable (stack, srcStack, destStack)` → see Undo.
- `cardDragCompleted (table, dragged)`: follow-ups after a drop (auto put-away, flips, scoring).
- `cardDoubleClicked (card, stack)`, `cardClicked (card, stack)`. `card` is null when a
  clickable empty stack was clicked.
- `animationComplete (table)`

**Undo** (see the "Undo" section of the `Table` header comment)
- Entries are grouped into **player moves**: a drag, click or double-click starts one, and the
  game's follow-up calls join it. `undo ()` takes back a whole move. Call `table.beginMove ()`
  before changing cards from any other control (a page button, a timer).
- **The game decides which moves are final**: a move whose consequence reveals information the
  player could use to choose differently (Klondike: dealing from the stock, turning over a tableau
  card). Pass `undoable = false` on that call, or return false from `isDragUndoable`. FreeCell has
  no final moves.
- `canUndo ()` is false after a final move; `canUndo (true)` ignores finality. `undo ()` itself
  takes back any move, so the **game's Undo button must check `canUndo ()` first** (a grayed
  button still receives clicks). Refresh the button state after each move **and** in
  `animationComplete` (`canUndo ()` is false while cards animate).
- Klondike's Undo is honest only (disabled after a final move). A "Cheat Undo" variant existed in
  commit e6315d8 if it's ever wanted back.

## Adding a new game: checklist

1. `index.html`: add a `thumbnail_block` (225×150 image `images/<game>_thumbnail.jpg`, label).
2. `<game>.html`: copy `freecell.html`'s structure: `#leftsidebar` (logo linking home,
   absolutely-positioned `pillbutton`s 48px apart: New Game, Undo, …), `#header` (the ko-fi line),
   `#field` (background: `images/<Game>Label.svg` bottom right), `#basement` (`text_box` help:
   what the game is, how to play, short cuts, esoterica; with an `images/<game>_regions.svg`
   illustration), the win modal. Scripts at the end, in this order: `fiftytwo.js`, `modal.js`,
   `<game>.js`.
3. `<game>.css`: copy `freecell.css` (table background, sidebar/header/field/basement geometry).
4. `scripts/<game>.js`: layout (`layoutTable`), delegates, dealing, auto put-away if the game wants
   it, win detection, undo button state, sizing on resize, `window.onload` wiring.
5. Stats in `localStorage`: `KARDLAND0_<GAME>_PLAYED` (counted on the player's first move, not on
   the deal) and `KARDLAND0_<GAME>_WON`, shown on the win modal.
6. Artwork: the author supplies placeholder art to replace later. Reuse existing placeholders
   (`images/*Placeholder.svg`) and table textures where they fit.

## Style

Match the existing code: ES5 (`var`, `"use strict"` in functions, prototypes), a space before call
parentheses (`foo (x)`), extra parentheses around conditions, section header comments
(`// ----…---- name ()`) padded to column 100. The engine uses Allman braces; game files use K&R.
Keep the engine's class header comments up to date when adding public members. Comments explain
*why*.

## Running and testing

Serve the folder; don't open the files directly (the built-in browser shows `file://` pages as
static snapshots, and `localStorage` / `history.replaceState` behave differently there):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. After any engine change, check that **every** game still deals,
drags, auto-plays, undoes and wins. Clicks are ignored while cards animate; wait between test
clicks. Restore `localStorage` stats after testing win screens.

Known, harmless: the image cache requests joker images `cards/jr.svg` / `cards/jb.svg`, which
don't exist (two 404s per page). Not supported: touch/mobile (handlers sketched, commented out in
`fiftytwo.js`). The drag shadow covers only one card when dragging several.

## Deploying

Static hosting: the author uploads changed files to the server by hand. After a change, list the
files to upload (and any to delete), from `git diff --name-status <last deployed commit> HEAD`;
`README.md` and `CLAUDE.md` don't need uploading. Tag `BC` marks the codebase before Claude's
changes.
