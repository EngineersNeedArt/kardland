# Kardland

Solitaire games for the browser, written in plain JavaScript (ES5, no frameworks, no build step),
served as static files at kardland.com (the server adds up the games played from its own log: see Stats). Currently: Baker's Dozen, FreeCell, Klondike, Canfield,
Golf, Forty Thieves, Cobweb (Easy Spider), Yukon, Pyramid, Scorpion, Montana, Eight Off and Klondike (easy). The ongoing work is **adding new solitaire games** to the lineup.

## Layout

| Path | What it is |
|---|---|
| `scripts/fiftytwo.js` | The card engine. Knows nothing about any game's rules. |
| `scripts/modal.js` | `prepare_modal_window (modalID, closeID)` → `{open, close}`. Used for win screens and dialogs. |
| `scripts/stats.js` | Counts games begun and won, for every game: the player's own counts in `localStorage`, Kardland's sent by asking for `count.txt` (see Stats). |
| `scripts/phone.js` + `phone.css` | Enlarges what a phone held upright shows too small, up to twice (such a phone lays the page out 980 pixels wide and shrinks it to under half size): the lower-left corner, the ko-fi line and the dialogs. Shared by the games with the corner logo and buttons (both Klondikes, Yukon, Scorpion, Cobweb, Baker's Dozen, Pyramid, Montana, Eight Off): `phone.css` is loaded after the game's own style sheet and holds the corner's sizes and places; `phone.js` before the game's script. In `size_the_card_table`, call `set_phone_scale_for_page_size` before placing the field, and `scale_the_corner` once it's placed, before measuring against the buttons. On its side, or in a desktop window, nothing is scaled. |
| `stats.html` + `stats.css` + `scripts/statspage.js` | The unlinked page that shows Kardland's own stats (see Stats). |
| `server/` | What the server runs to count games, installed by hand, **never uploaded to the site's folder**: `kardland_count.py`, its systemd service and timer, and Apache's settings (see Stats). `count.php` there isn't in use. |
| `scripts/freecell.js` + `freecell.html` + `freecell.css` | FreeCell: page markup, page CSS, game logic in its own file. **Model new games on this.** |
| `scripts/klondike.js` + `klondike.html` + `klondike.css` | Klondike. Its script and style sheet are shared with Klondike (easy). **Uses Yukon's layout** (moved to it 2026-12-23): corner logo and buttons, the field beside them or full width, cards sized to fit (48–111 px, but up to 132 in the full-width arrangement, so the columns fill a phone held upright from edge to edge: `largestCardWidthFullWidth`, also in Yukon, Scorpion, Baker's Dozen and Pyramid, whose layouts are seven columns wide there), columns squeezed to fit, svh, New Game confirmation; sized so six turned-down cards under a King-to-Ace run fit squeezed. The top row starts 0.1 of a card down, since a full stock rises 12 pixels. Its label is still the field's background image. Two arrangements (`arrangeTable`, as in Scorpion): the top row, or, in a short, wide window (a phone on its side), a side arrangement whenever its cards are at least 15% larger (`sideArrangementCardWidthGain`): the columns start at the top, with the stock and waste over the foundations, two by two, to their right. The piles then stand where the label is, so CSS hides it (class `side_arrangement` on `#content`). |
| `scripts/klondikeeasy.js` + `klondikeeasy.html` | Klondike (easy): one card dealt at a time, unlimited passes. **Not a copy:** its page loads `klondike.js`, then `klondikeeasy.js`, which only changes two settings (`cardsToDeal`, `klondikeStatsName`), and uses `klondike.css` and Klondike's artwork, except its label, `images/KlondikeEasyLabel.svg` (the author's, drawn solid; a masked `#field_label` in `klondike.css` gives it its size and 40% black). So a change to `klondike.js` changes both games: test both. The waste is put away automatically at any time here (nothing to gain by holding back). A simple simulated player that sees only the face-up cards won 53% of 20,000 deals, against 14% dealing three. |
| `scripts/canfield.js` + `canfield.html` + `canfield.css` | Canfield: built on FreeCell's pattern. Draws its own markings for empty stacks (see "Placeholders and table markings"). |
| `scripts/golf.js` + `golf.html` + `golf.css` | Golf: one foundation, a single click plays a card, nine-hole rounds on a scorecard (finished holes kept in `KARDLAND0_GOLF_ROUND`). Its art files (`images/golf*`, `Golf*`) are copies of other games' art, placeholders for the author to replace. |
| `scripts/fortythieves.js` + `fortythieves.html` + `fortythieves.css` | Forty Thieves: two decks (104 cards), eight foundations (`DIAMONDS1`…`SPADES2`), ten columns built down by suit. Its art files (`images/fortyThieves*`, `FortyThieves*`, `fortythieves_*`) are copies of other games' art, placeholders for the author to replace. |
| `scripts/cobweb.js` + `cobweb.html` + `cobweb.css` | Cobweb (Easy Spider): one-suit Spider, 104 cards all spades (`setIndex (39 + rank)`), ten columns, King-to-Ace runs cleared to eight foundations. Its rules are written for Spider in general, so a four-suit Spider can share them. Its columns squeeze to fit the window (`setMaximumVExtent`). Layout experiment, for phones (Cobweb only so far): the logo sits above New Game/Undo in the lower-left corner (`#leftsidebar` comes after `#field`, buttons at z-index 500 over the cards, logo under them), columns are 1.08 card widths apart, and cards are sized to fit the window (48–111 px, not preset steps, sized so a 19-card column fits fully squeezed). The field starts 16 px from the left in a tall window (width scarce) and 160 px, right of the corner, whenever that costs the cards nothing (`size_the_card_table`). In the full-width arrangement, a column over the buttons may run behind them until half its top card is hidden. New Game asks before discarding a game in progress. Its art files (`images/cobweb*`, `Cobweb*`) are copies of other games' art, placeholders for the author to replace. |
| `scripts/bakersdozen.js` + `bakersdozen.html` + `bakersdozen.css` | Baker's Dozen: one deck face up in thirteen columns, Kings tucked to the bottom at the deal, foundations by suit, columns built down regardless of suit one card at a time, an emptied column stays empty. **Built on Cobweb's pattern** (the latest practices: corner logo and buttons, cards sized to fit, `setMaximumVExtent`, svh, New Game confirmation, solid placeholder art with its alpha in CSS). Adds a choice of arrangement: one row of thirteen columns, or two rows (seven over six, the second set in half a column) when width is scarce, picked with the field's left edge by whichever gives the biggest cards (`size_the_card_table`). Stacks are moved by setting their public `hPosition`/`vPosition` (`arrangeTable`) and then laid out again by `setMaximumVExtent`. In a narrow window the field starts below the ko-fi line, which wraps there (`place_field_below_header`). Nothing is final for Undo; no worrying back. Its label, table and regions illustration are the author's; its thumbnail is still a copy of Cobweb's, a placeholder for the author to replace. No back is ever seen, so it uses the shared `cards/placeholderBack.svg`. |
| `scripts/yukon.js` + `yukon.html` + `yukon.css` | Yukon: Klondike's cousin with no stock. Seven columns (1 face up; then 1–6 turned down under 5 face up), foundations by suit centered over the columns, columns built down in alternating colors. Any face-up card moves with every card on it, in order or not; only a King goes to an empty column. **Built on Baker's Dozen's pattern**, with Klondike's two arrangements (`arrangeTable`; the foundations over the columns, or two by two to their right in a short, wide window), sized so the seventh column fits six turned-down cards and a King-to-Ace run squeezed. Turning up a card is final. Worrying back allowed, with Forty Thieves's marking (`autoPutAwayCards`) so a card brought down isn't put up again. Its label, table, card back, regions illustration and thumbnail are the author's; its column placeholder is Baker's Dozen's solid one (20% in CSS). |
| `scripts/pyramid.js` + `pyramid.html` + `pyramid.css` | Pyramid: 28 cards face up in seven overlapping rows, 24 in the stock. Free cards whose ranks add up to 13 are paired and discarded, a King alone; a card is free when both cards of the row below that overlap it are gone (a card can't pair with one it covers). Stock turned one card at a time to the waste, whose top card is free; the waste may be turned back over twice (three passes). Won when the pyramid is cleared. **One stack per pyramid position** (`P<row>_<place>`), created apex first so each row draws over the one above; the drop delegate refuses emptied and covered positions, so a drop falls through to the card the player sees (see Overlapping stacks). Pair by clicking two cards (the first is marked by a game-drawn `#selection_marking`) or by dragging one onto the other; free Kings are discarded for the player (`discardFreeKings`: after each move, joining it for Undo, and once after the deal, final), with no FreeCell-style mark against discarding again (a King can't come back free). Dealing from the stock and turning the waste over are final (the redeal count isn't kept by Undo). New Game skips its question when the game is stuck (`isGameStuck`: no moves left, `noMovesLeft`: no deal possible, no free pair; and Undo off, no cards flying; the game tracks `cardsMayBeMoving` itself, since `canUndo ()` reads false mid-animation). At a dead end Undo could back out of, the question is reworded "No moves left" (`word_newgame_question`) instead of warning that a game in progress will be lost. **Built on Yukon's pattern**, but the pyramid is kept clear of the lower-left corner in the full-width arrangement (a card under the buttons couldn't be clicked). Its art files (`images/pyramid*`, `Pyramid*`) are copies of other games' art (Yukon's label, table, back, regions and thumbnail; Klondike's waste placeholder; Yukon's solid column placeholder for the discard pile, 30% in CSS), placeholders for the author to replace. The empty stock's placeholder counts the redeals left: `pyramidStock2DealsPlaceholder.svg`, `pyramidStock1DealPlaceholder.svg`, `pyramidStockEndPlaceholder.svg`, swapped on each redeal (`update_stock_placeholder`); drawn by Claude as solid black outline plus text, 30% in CSS, for the author to redraw. |
| `scripts/scorpion.js` + `scorpion.html` + `scorpion.css` | Scorpion: seven columns of seven (three turned down in each of the first four), three cards in the stock, dealt one each to the first three columns when the player clicks it. Columns built down by suit; any face-up card moves with every card on it, in order or not; only a King goes to an empty column. A finished King-to-Ace run is cleared to its suit's foundation (`clearCompletedRuns`, Cobweb's, wherever it is: always safe), and the game is won when all four are. **Built on Yukon's pattern**, with two arrangements as in Baker's Dozen (`arrangeTable`, the side arrangement preferred unless its cards would be more than 10% smaller, `sideArrangementCardWidthTolerance`, since column room matters more here than a little card size; each with its best field left edge): the top row (stock over the first column, foundations over the last four), or the side arrangement (stock top left, foundations one under another down the right, not overlapping, the columns starting at the top: about 1.15 card heights more for the columns, at no cost to card size in a desktop window). Sized as if a column of three turned-down cards under sixteen face up could squeeze to the engine's minimum, but its face-up cards stop at a readable 0.23 (`setMinimumSqueezedVSpreadFaceUp`), so a long column runs on below the window, the page scrolling to it (in the full-width arrangement, columns 1–2 can end behind New Game/Undo). Dealing the stock and turning up a card are final. Its label, table (dark cracked earth), card back, regions illustration and thumbnail are the author's; the label is white at 50% in CSS and the foundations use the light placeholder set (see "Placeholders and table markings"). Its column and stock placeholders are still copies of Yukon's and Cobweb's (solid black, 20% in CSS). |
| `scripts/montana.js` + `montana.html` + `montana.css` | Montana (Gaps): the deck face up in four rows of thirteen, the Aces taken out a moment after the deal (final) to a fanned pile under the grid's right end, leaving four gaps. A gap takes the card one higher, same suit, than the card to its left; a first-column gap any 2; a gap after a King or a gap, nothing. Won when every row runs 2 to King. **One stack per grid position** (`G<row>_<column>`, clickable when empty), as in Pyramid but nothing overlaps. A click on a card sends it to the gap it fits (a 2 to the topmost first-column gap); a click on a gap fills it when just one card fits (a first-column gap with several 2s waits for the player's pick); or drag. Two redeals by clicking the `REDEAL` stack (any time after the Aces are out): cards not in order from each row's left edge are gathered, shuffled, and dealt back leaving the gap just right of each run, Aces staying out (rather than the variant reshuffling the Aces and removing them again); done without animation (the engine animates one card at a time), passing through the `REDEAL` stack, and final. Its placeholder counts the redeals left (copies of Pyramid's three, `montanaRedeal2/1/EndPlaceholder.svg`). Undo takes back any other move (every card is face up). New Game skips its question when stuck, and says "No moves left" at a dead end Undo could back out of (Pyramid's `isGameStuck`, `noMovesLeft`, `word_newgame_question`; no moves means no redeal left and no gap fillable). Each gap shows the rank and suit it takes (just "2" in the first column; a dead gap is left blank), drawn beneath the cards with Canfield's glyph masks (`add_gap_markings`, colors in CSS). As a move starts, markings no longer true are cleared (`clear_outdated_gap_markings`); new ones wait for the cards to land (`update_gap_markings`, from `cards_have_landed`). **Built on Pyramid's pattern**; in the full-width arrangement only the grid must clear the lower-left corner, the redeal and Aces row may go on beside it. No back is ever seen, so it uses the shared `cards/placeholderBack.svg`. Its art files are placeholders for the author to replace: table and thumbnail are copies of Yukon's, the gap placeholder Baker's Dozen's column one, the Aces' Pyramid's discard one (all 30% in CSS); the label (`MontanaLabel.svg`, plain text) and regions illustration were drawn by Claude. |
| `scripts/eightoff.js` + `eightoff.html` + `eightoff.css` | Eight Off: FreeCell's easier cousin. Eight columns of six face up, the other four cards in the first four of eight cells; columns built down by suit, only a King goes to an empty column. A run may be dragged when the empty cells could carry it (empty cells + 1; empty columns don't add to it, since only a King may rest in one). Every card that can go up is put up at once, with no "prudent" test: the only card that could need it, the next lower of its suit, is already up. So there's no worrying back either (it could never help), and the last card always flies up (no win check needed after a drop). Nothing is final for Undo; a dead end is reported by New Game ("No moves left", `noMovesLeft`). **Built on Yukon's pattern**, but with one arrangement: a cell over each column, the foundations down the right side as in Scorpion, squeezed columns kept readable (0.23). About 99% of random deals can be won (solver, 1,000 deals). No back is ever seen, so it uses the shared `cards/placeholderBack.svg`. Its label, cell and column placeholders (solid black, 20% in CSS), regions illustration and thumbnail are the author's; its table is a copy of `fine_wood.jpg`, which no other game uses. |
| `index.html` + `index.css` | Home page: one thumbnail per game. `index.css` is only its phone layout (a window at most 640 px wide or 480 tall; unlike the games, this page has a viewport `<meta>` tag): logo, welcome and a shorter text (`.phone_text`, in place of `.wide_text`) centered at the top, then the games in one centered column, the name beneath each picture, two side by side when the phone is on its side. |
| `kardland.css` | Shared styles (pill buttons, text boxes, modals) for every page. |
| `cards/` | Card faces `1c.svg`…`13s.svg` (rank + suit letter), shared by all games, and `placeholderBack.svg`, a tiny plain back for the games that never show one (every card face up: FreeCell, Baker's Dozen, Montana, Eight Off). Each game names the files it uses (see Setup). |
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
- `table = new fiftytwo.Table (<game>_card_image_path_for_rank_and_suit)`. **The engine has no
  artwork**: the game's function returns the path of every card image, relative to the page (rank
  1–13 and suit 1–4 for a face; rank 0 with `cardSuit.UNKNOWN` for the back). It's required (the
  constructor throws without it) because the table preloads the faces and back at once. Every game
  defines one at the top of its script; copy `freecell_card_image_path_for_rank_and_suit` and
  change the back to give a game its own (`images/<Game>CardBack.svg`). A game that never shows a
  back (every card face up) returns the shared `cards/placeholderBack.svg` rather than a file of its
  own: the back is preloaded either way, so keep it small.
- `table.addNewStack (identifier, role, hPos, vPos, hSpread, vSpread)` returns the `Stack`.
  Positions and spreads are in **card-width units** (`hPos 1.2` ≈ one card plus a gap), not pixels.
  `role` is a string the game chooses (`'FOUNDATION'`, `'TABLEAU'`, …) to find stacks by later.
  A negative `vPos` anchors from the bottom.
- Stack setters, chainable (every engine setter returns its object): `.setPlaceholderImage (src)`,
  `.setVSpreadFaceDown (s)` / `.setHSpreadFaceDown (s)` (tighter spread for face-down cards),
  `.setClickableWhenEmpty (true)`.
- `.setMaximumVExtent (h)`: for a tall column, how far down it may reach (card heights, top of the
  first card to the bottom of the last). Past it the engine squeezes the column, face-down gaps
  first, then face-up ones, never below a third / a half of their spreads
  (`fiftytwo.SQUEEZED_SPREAD_FACE_DOWN_MINIMUM` / `..._FACE_UP_MINIMUM`), and spreads it out again as
  it shrinks. Drops, drags and flying cards follow the squeezed positions. Default 0: no maximum.
  Cobweb sets it from the window height on load and on every resize (`set_column_maximum_extents`),
  so a taller window gives a long column more room. Useful for a phone layout too.
- `.setMinimumSqueezedVSpreadFaceUp (s)`: a floor of the stack's own for squeezed face-up gaps, in
  card heights (never more than `vSpread`), when half the spread hides too much. On the cards in
  `cards/` the corner rank and small suit pip need 0.23 of a card (rank 11–38, pip 40–56 of 249
  units); the engine's half of a 0.25 spread showed neither suit nor whole rank. A column that
  can't fit at the floor runs on below the window (over the help; the page scrolls). Default 0:
  the engine's own minimum. Scorpion uses it (0.23).
- Stacks cache their hit-test rectangles in window coordinates; every drag start forgets them, so
  drops land right after the page has been scrolled (which long columns make part of play).
- `table.setCardWidth (px)` (height follows at 2.5:3.5). Games pick a width from the field width on
  load and on resize (see `size_the_card_table` in `freecell.js`).

**Dealing a game**
- `deck = table.newDeck (false)`, then `table.shuffle (deck)` (random), or
  `table.shuffle (deck, n)` (Microsoft FreeCell deal #n; only meaningful for a full 52-card deck).
- Two decks: `table.newDeck (false).concat (table.newDeck (false))`. Cards are told apart by object
  (the engine compares with `===`, undo records stacks), so two 7♥s never get confused.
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
- Stacking: a stack's cards take z-index 1…n. A card flying or being dragged rises to
  `fiftytwo.FLYING_CARD_Z_INDEX` (1001, + i for the cards of a drag), its shadow to
  `fiftytwo.SHADOW_Z_INDEX` (1000), so any number of decks works. A page element meant to cover moving
  cards needs a higher z-index (the modals use 9999).

**Delegates** (assign on the table in `window.onload`; defaults allow everything / do nothing)
- `canDragCardFromStack (card, stack)` → may the player pick this card (and those on it) up?
- `canDropStackFromStackOnStack (stack, srcStack, destStack)` → may the dragged cards (`stack`, a
  temporary `Stack` cut from the picked-up card to the top of `srcStack`) land on `destStack`?
  Also asked while dragging, to highlight the stack the cards would land on. Keep it free of side
  effects: it may be asked about several stacks under the pointer (see Overlapping stacks below).
- `isDragUndoable (stack, srcStack, destStack)` → see Undo.
- `cardDragCompleted (table, dragged)`: follow-ups after a drop (auto put-away, flips, scoring).
- `cardDoubleClicked (card, stack)` (a double tap on touch screens too), `cardClicked (card, stack)`.
  `card` is null when a clickable empty stack was clicked.
- `animationComplete (table)`. Not called after a drop or an `undo ()`: those put the cards in place at
  once, with nothing to animate. A game that waits for it (to show a win, say) must also act there
  itself when no other card flies (`show_win_if_game_over` in FreeCell, Klondike, Forty Thieves and
  Yukon, where the last card can be the player's to drop; Montana's `cards_have_landed`).

**Overlapping stacks** (see the "Overlapping stacks" section of the `Table` header comment)
- Stacks created later draw over earlier ones (between stacks the browser draws by page order, set
  once by `appendCardElementsToElement`, so deal into the stacks before calling it). A drop goes to
  the newest stack under the pointer that `canDropStackFromStackOnStack` accepts; a refused stack
  lets the pointer through to the ones under it. For Pyramid or TriPeaks: one stack per card
  position, created from the back row forward, the delegate refusing emptied and covered stacks.
  Clicks go straight to the card element on top and need none of this.

**Undo** (see the "Undo" section of the `Table` header comment)
- Entries are grouped into **player moves**: a drag, click or double-click starts one, and the
  game's follow-up calls join it. `undo ()` takes back a whole move. Call `table.beginMove ()`
  before changing cards from any other control (a page button, a timer).
- **The game decides which moves are final**: a move whose consequence reveals information the
  player could use to choose differently (Klondike: dealing from the stock, turning over a tableau
  card). Pass `undoable = false` on that call, or return false from `isDragUndoable`. FreeCell,
  Baker's Dozen and Eight Off (every card face up) have no final moves.
- `canUndo ()` is false after a final move; `canUndo (true)` ignores finality. `undo ()` itself
  takes back any move, so the **game's Undo button must check `canUndo ()` first** (a grayed
  button still receives clicks). Refresh the button state after each move **and** in
  `animationComplete` (`canUndo ()` is false while cards animate).
- Klondike's Undo is honest only (disabled after a final move). A "Cheat Undo" variant existed in
  commit e6315d8 if it's ever wanted back. Canfield's is honest too: dealing from the stock and
  turning up a reserve card are final. So is Forty Thieves's: dealing from the stock is final. And Cobweb's: dealing
  from the stock and turning up a column card are final. And Yukon's: turning up a column card is final.
  And Pyramid's: dealing from the stock and turning the waste back over are final.
  And Scorpion's: dealing the stock and turning up a column card are final.
  And Montana's: a redeal is final (so is taking out the Aces after the deal).

## Per-game rule decisions

- **Worrying back** (dragging a card off a foundation): FreeCell, Klondike, Forty Thieves and Yukon allow
  it (Cobweb and Scorpion clear whole runs, which stay cleared); Canfield doesn't (a gambling game paid by the card put up), nor does Baker's Dozen (traditional, and its
  safe auto put-away never strands a card the player wanted back) or Eight Off (built by suit: it could never help). Each game's help text says which.
  Forty Thieves also keeps a worried-back card from being put straight back up (it notes the card
  picked up from a foundation in `canDragCardFromStack` and marks it in `cardDragCompleted`).
- **Auto put-away** uses the same "prudent" rule in every game (don't put a card up while a card
  of the other color might still need it in the tableau), and Klondike and Canfield leave the waste
  alone while there's stock to deal. Canfield counts ranks from its base rank. Forty Thieves builds
  by suit, so its rule is about the suit, not the color: a card goes up once the *other* foundation
  of its suit is within two ranks of it (the lower card it could hold can then go straight up). It
  puts the waste away at any time (one card dealt at a time, no redeal: holding back gains nothing),
  and the waste first: after each card put up, the search starts over at the waste, so when a waste
  card and a column card could both go up, the waste's does (the waste can only be dug from the top).
- **Dragging runs** (Forty Thieves): the rules move one card at a time; a same-suit run may be
  dragged as a short cut when the empty columns could carry it, 2^(empty columns) cards, not counting
  the source column or an empty destination. Double-click never fills an empty column.
- **Only safe moves are made for the player.** Auto put-away and double-click put a card up only
  when both foundations of the other color are within one rank of it, so every card it could hold
  is already up (`foundationShouldTakeCardSmart` in each game). A looser rule (within two, the
  "NETCell way") was dropped because it could cost a game. Baker's Dozen builds
  regardless of suit, so a card goes up when *every* foundation holds the rank below it (Aces and 2s
  at once). Yukon puts only Aces up at once, not 2s: an Ace with cards on it may be moved onto a 2. Eight Off builds by
  suit, so any card that can go up is safe. When the safe rule says no, double-click
  tries the tableau first: a card there can still go up on the player's next move.

## Placeholders and table markings

The engine's placeholder (`setPlaceholderImage`) is one image per stack, shown while it's empty.
That covers the common case. Canfield needs more (each empty foundation shows the base rank, which
changes every game, plus its suit), and its table is dark walnut, so it draws its own markings
instead and passes no placeholder images:

- `add_stack_markings ()` in `canfield.js` puts a card-sized element for each marked stack first in
  `#field` (so the cards draw over it; `pointer-events: none`), and `update_stack_markings ()`
  positions them from `stack.hPosition`/`vPosition` and the card size. They're always drawn, like
  printing on the table, and the cards cover them (hiding them while a stack held cards made them
  blink back only after a move finished). Call it after resizing; re-add them on each new game (the
  field is emptied).
- The artwork is used as **CSS masks**, so a file supplies only a shape and the color comes from
  CSS: `images/rankGlyph1.svg`…`rankGlyph13.svg` (the corner indices copied from `cards/*s.svg`),
  `diamondGlyph.svg`…`spadeGlyph.svg`, `placeholderOutline.svg`, `canfieldWasteMarking.svg`,
  `canfieldReserveMarking.svg`, `canfieldRedealMarking.svg`, `CanfieldLabel.svg`. These files are
  drawn in plain black with no opacity of their own.
  Older `*Placeholder.svg` files bake their color in (black at ~20%, red at ~33%), which suits the
  light tables but barely shows on walnut; Canfield's markings, label and Info Scroll use a warm
  ivory (`rgba(255, 240, 220, …)`) and a light red instead.
- Forty Thieves draws a pen (a darker rounded rectangle, `#stock_and_waste_pen`, plain CSS) under
  its stock and waste the same way, first in `#field`, so the waste doesn't read as one more
  foundation in its evenly spaced top row. `update_stock_and_waste_pen ()` sizes it from the card
  size, the same margin all round a single card; a tall pile rises over its top edge, by design.
  Its stock and waste placeholders are drawn solid white and given their strength (50%) in
  `fortythieves.css`, by `opacity` on `#field img[src$="…Placeholder.svg"]`: the engine's placeholder
  `<img>` has no class or id, but its file name is enough to pick it out, so art can be drawn at full
  strength and tuned in CSS without an engine change.
- A light set of suit foundation placeholders, `images/*FoundationPlaceholderLight.svg` (white
  outline, white or red suit, drawn solid), serves dark tables; Scorpion sets their strength (30%)
  in CSS. The shared dark set (`*FoundationPlaceholder.svg`) still bakes in its alpha (outline 20%,
  suit 33%). One opacity covers a whole placeholder: split outline and suit into separate art only
  if they turn out to need different strengths.
- An empty stack that takes clicks (`setClickableWhenEmpty`) still does without a placeholder
  image: the engine sizes the stack's element either way.
- Canfield's "Canfield" label is a masked `#field_label` element placed before `#field`, rather than
  the field's background image as in the other games, so its color comes from CSS too.
- **Give artwork its size in CSS.** Affinity Designer exports SVGs with `width="100%"
  height="100%"` (just a `viewBox`), and such a file used as a CSS background or mask with no size
  set fills its whole element: the first Canfield label drew across the entire field. Set the
  element's `width`/`height` and the `mask-size` (or an `<img>`'s `width`), as `canfield.css` does.
- **Export with "Flatten transforms" on.** Without it, Affinity Designer may export several
  rounded rectangles as one shape stretched by an uneven `matrix (…)`, which stretches the outline
  too: thick on two sides, thin on the other two (seen in `montana_regions.svg`).

## Adding a new game: checklist

1. `index.html`: add a `thumbnail_block` (225×150 image `images/<game>_thumbnail.jpg`, label),
   keeping the games in alphabetical order.
2. `<game>.html`: copy `freecell.html`'s structure: `#leftsidebar` (logo linking home,
   absolutely-positioned `pillbutton`s 48px apart: New Game, Undo, …), `#header` (the ko-fi line),
   `#field` (background: `images/<Game>Label.svg` bottom right), `#basement` (`text_box` help:
   what the game is, how to play, short cuts, esoterica; with an `images/<game>_regions.svg`
   illustration), the win modal. Scripts at the end, in this order: `fiftytwo.js`, `modal.js`,
   `stats.js`, `phone.js` (with `phone.css` after the game's style sheet), `<game>.js`.
3. `<game>.css`: copy `freecell.css` (table background, sidebar/header/field/basement geometry).
4. `scripts/<game>.js`: layout (`layoutTable`), delegates, dealing, auto put-away if the game wants
   it, win detection, undo button state, sizing on resize, `window.onload` wiring.
5. Stats in `localStorage`: `KARDLAND0_<GAME>_PLAYED` (counted on the player's first move, not on
   the deal) and `KARDLAND0_<GAME>_WON`, shown on the win modal. `count_game_begun ('<GAME>')` and
   `count_game_won ('<GAME>')` in `stats.js` keep them and tell the server. Add `<GAME>` to `GAMES` in
   `server/kardland_count.py` (it passes over names it doesn't know; reinstall it on the server) and to `gameTitles` in `scripts/statspage.js`.
6. Artwork: the author supplies placeholder art to replace later. Reuse existing placeholders
   (`images/*Placeholder.svg`) and table textures where they fit. On a dark table, draw markings
   light (see "Placeholders and table markings").

## Stats

- **What counts:** a game is begun on the player's first move, dealing from the stock included, never
  on the deal. Played minus won is lost or abandoned. Each hole of Golf is a game.
- **What is sent** (`stats.js`, by `sendBeacon`, only from kardland.com itself, so testing on
  localhost never counts): the game, a random ID for the game (ties a win to its beginning; a win
  can't count twice) and a random ID for the browser (`KARDLAND0_PLAYER_ID`). **No personal
  information**: no IP address or browser details are kept with it, and the database has only the
  day of a game. Keep it so. The games never wait for the server or notice its failure.
- **How it's counted:** no code runs for a visitor. The game asks for the static `count.txt` with the
  event in its query; Apache notes that in `/var/log/httpd/kardland_count_log`, without the IP
  address, and leaves it out of the ordinary log, which has them (`server/kardland_count_vhost.conf`,
  included in Kardland's https `<VirtualHost>`). Every
  five minutes `kardland-count.timer` runs `kardland_count.py` (Python 3.6 or later, nothing else),
  which adds the log to `/var/lib/kardland-stats/stats.sqlite` and writes `stats.json` in the site's
  folder (don't upload or delete one). It rereads the whole log, rotated ones too: seeing a line
  again changes nothing. To try it here: `python3 server/kardland_count.py <log> <database> <json>`.
- **`stats.html`** is linked from nowhere and marked `noindex`, but isn't private. "This browser is
  mine" marks the author's browsers, whose games "Everyone but me" leaves out, past ones too.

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
clicks. Any test move counts a game played, so note the `KARDLAND0_*` stats before testing and
restore them after. The browser may keep serving a cached CSS or JS file after an edit: fetch it
with `{cache: 'reload'}` and reload the page.

Input is **Pointer Events**, so mouse, touch and pen share one code path: a card has
`touch-action: none` (a touch drags it rather than scrolling the page), the drag follows one
pointer (a second finger is ignored), and `pointercancel` sends the cards back. Mobile browsers
don't reliably send `dblclick` for a double tap, so the engine recognizes a touch double tap itself
in `Card._click ()` and calls `cardDoubleClicked` as usual. The game pages have no viewport
`<meta>` tag, so a phone shows the desktop layout zoomed out; a phone-sized layout is still to be
designed. To test touch in the built-in browser, dispatch `PointerEvent`s with
`pointerType: 'touch'` (its own clicks arrive as mouse events even in mobile emulation).

## Deploying

Static hosting: the author uploads changed files to the server by hand. After a change, list the
files to upload (and any to delete), from `git diff --name-status <last deployed commit> HEAD`;
`README.md` and `CLAUDE.md` don't need uploading. Tag `BC` marks the codebase before Claude's
changes.

The server is the author's own Apache on CentOS (site folder `/var/www/html/kardland`).
`/etc/httpd/conf.d/kardland-cache.conf` on the server, not in this repository, sends
`Cache-Control: no-cache` for pages, scripts, style sheets and images: browsers revalidate before
reusing a file, so an upload reaches visitors on their next load. No version strings (`?v=…`) in
URLs are needed. (`.htaccess` files are ignored there: `AllowOverride None`.)
