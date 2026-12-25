// =================================================================================================
// Scorpion
// =================================================================================================
// One deck dealt to seven columns of seven cards, three of them turned down in each of the first
// four columns; the last three cards wait in the stock, to be dealt one each to the first three
// columns when the player chooses. Columns build down by suit, and any face-up card may be moved
// with every card on it, in order or not, onto the next higher card of its suit. Only a King (with
// its cards) may go to an empty column. A finished King-to-Ace run is cleared to a foundation, and
// the game is won when all four are. Turning up a card and dealing the stock are final for Undo.
// Built on Yukon's pattern (its dealing and dragging) with Cobweb's run clearing and stock.


// --------------------------------------------------- scorpion_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN).

function scorpion_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/ScorpionCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (scorpion_card_image_path_for_rank_and_suit);
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// Foundation stack identifiers are the suit's name (indexed by card suit, cardSuit.DIAMONDS 1 ...
// SPADES 4). Each suit makes exactly one run, so each run has its own foundation. The placeholders
// are the light set (white outline and black suits made white, red suits as they are), for
// Scorpion's dark table.
var suitNameForSuit = ['', 'DIAMONDS', 'CLUBS', 'HEARTS', 'SPADES'];
var foundationPlaceholderForSuit = ['', 'images/diamondFoundationPlaceholderLight.svg',
		'images/clubFoundationPlaceholderLight.svg', 'images/heartFoundationPlaceholderLight.svg',
		'images/spadeFoundationPlaceholderLight.svg'];

// The smallest and largest card widths the table may use (see size_the_card_table ()), and the room
// kept clear right of the last column, matching the field's margin on the left. Across the full width
// of a phone held upright the cards may grow larger, until they reach from edge to edge.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var largestCardWidthFullWidth = 132;
var fieldRightMargin = 16;

// The layout in card widths and card heights. Columns are 1.08 card widths apart. The top row starts
// just a little way down: the engine draws a pile half a pixel taller for each card in it, and a
// foundation holding a cleared run rises 6 pixels.
var horizontalSpacing = 1.08;
var topRowVPosition = 0.06;
var columnVSpread = 0.25;
var columnVSpreadFaceDown = 0.12;

// The closest a squeezed column may bring its face-up cards, in card heights. On the cards in cards/
// (249 units tall) the corner rank runs from 11 to 38 units down and the small suit pip under it
// from 40 to 56: 0.23 of a card shows both. Scorpion builds by suit, so a card whose suit is hidden
// can't be played from sight; the engine's own minimum (half the spread, 0.125) covered the pip and
// clipped the rank. Readable cards leave little to squeeze (0.25 down to 0.23): face-down cards
// still squeeze, and a long column runs on below the window (over the help, below it).
var columnMinimumSqueezedVSpreadFaceUp = 0.23;

// Room left below the longest column, in card heights, so a squeezed column doesn't touch the
// bottom of the window.
var columnBottomMargin = 0.1;

// The height of a column the cards are sized for, from the top of its first card to the bottom of
// its last: three turned-down cards under sixteen face up (the four dealt face up, say, with a
// King-to-Ace run less its Ace built over them), as if squeezed as tight as the engine allows
// (fiftytwo.SQUEEZED_SPREAD_..._MINIMUM). The face-up cards stop at a readable gap instead
// (columnMinimumSqueezedVSpreadFaceUp), so such a column runs on below the window: kept on purpose,
// since sizing for it would make the cards about a quarter smaller in every game, for a column that
// seldom grows that long.
var columnHeightInCards = 1.0 +
		(3 * columnVSpreadFaceDown * fiftytwo.SQUEEZED_SPREAD_FACE_DOWN_MINIMUM) +
		(15 * columnVSpread * fiftytwo.SQUEEZED_SPREAD_FACE_UP_MINIMUM);

// In the side arrangement, the room between the stock and the first column, and between the last
// column and the foundations, in card widths: wider than the gap between columns, so neither reads
// as one more column.
var sideStackGap = 0.2;

// The foundations' spacing down the right-hand side, in card heights.
var foundationVSpacing = 1.1;

// The two arrangements (see arrangeTable ()): their size in card widths and card heights, and where
// the columns start. The top row is Yukon's: the stock over the first column, the foundations over
// the last four, the columns below them. The side arrangement gives the columns that row's height:
// the stock to their left, the foundations down their right, the columns starting at the top. It is
// wider, so it costs card size where width is scarce (a phone held upright).
var topRowArrangement = {
	name: 'TOP_ROW',
	widthInCards: (6 * horizontalSpacing) + 1.0,
	heightInCards: topRowVPosition + 1.15 + columnHeightInCards + columnBottomMargin,
	firstColumnHPosition: 0.0,
	columnVPosition: topRowVPosition + 1.15
};
var sideArrangement = {
	name: 'SIDE',
	widthInCards: 1.0 + sideStackGap + (6 * horizontalSpacing) + 1.0 + sideStackGap + 1.0,
	heightInCards: Math.max (topRowVPosition + columnHeightInCards,
			topRowVPosition + (3 * foundationVSpacing) + 1.0) + columnBottomMargin,
	firstColumnHPosition: 1.0 + sideStackGap,
	columnVPosition: topRowVPosition
};
var arrangement = topRowArrangement;

// Where the field may start: at the window's left edge, with the columns over the logo and buttons
// in the lower-left corner, or just right of that corner (see size_the_card_table ()).
var fieldLeftFullWidth = 16;
var fieldLeftBesideButtons = 160;

// ---------------------------------------------------------------------------------- layoutTable ()
// The stacks are created once; arrangeTable () places them for the arrangement in use.

function layoutTable () {
	"use strict";
	var suit;
	var i;

	table.addNewStack ('STOCK', 'STOCK', 0.0, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/scorpionStockPlaceholder.svg');

	for (suit = 1; suit <= 4; suit += 1) {
		table.addNewStack (suitNameForSuit[suit], 'FOUNDATION', 0.0, topRowVPosition, 0.0, 0.0).setPlaceholderImage (foundationPlaceholderForSuit[suit]);
	}

	for (i = 0; i < 7; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', 0.0, 0.0, 0.0, columnVSpread).setPlaceholderImage ('images/scorpionColumnPlaceholder.svg').setVSpreadFaceDown (columnVSpreadFaceDown).setMinimumSqueezedVSpreadFaceUp (columnMinimumSqueezedVSpreadFaceUp);
	}

	arrangeTable ();
}

// --------------------------------------------------------------------------------- arrangeTable ()
// Places the stacks for the current arrangement. In the top row: the stock over the first column
// (the columns it deals to start there), a gap, the foundations over the last four columns. In the
// side arrangement: the stock top left, beside the first column, and the foundations one under
// another down the right, beside the last; they don't overlap, so each shows its whole placeholder.
//
// A stack's position is a public property the engine reads whenever it lays the stack out; the
// stacks are laid out again by set_column_maximum_extents (), which follows this on every resize.

function arrangeTable () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var lastColumnRight = arrangement.firstColumnHPosition + (6 * horizontalSpacing) + 1.0;
	var i;

	stockStack.hPosition = 0.0;
	stockStack.vPosition = topRowVPosition;

	for (i = 0; i < foundationStacks.length; i += 1) {
		if (arrangement === sideArrangement) {
			foundationStacks[i].hPosition = lastColumnRight + sideStackGap;
			foundationStacks[i].vPosition = topRowVPosition + (i * foundationVSpacing);
		} else {
			foundationStacks[i].hPosition = (3 + i) * horizontalSpacing;
			foundationStacks[i].vPosition = topRowVPosition;
		}
	}

	for (i = 0; i < columnStacks.length; i += 1) {
		columnStacks[i].hPosition = arrangement.firstColumnHPosition + (i * horizontalSpacing);
		columnStacks[i].vPosition = arrangement.columnVPosition;
	}
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// Seven cards to each column: in the first four, three turned down under four face up; in the last
// three, all seven face up. The other three cards go to the stock, turned down.

function dealInitialHand (cards) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var column;
	var card;
	var i;

	for (column = 0; column < 7; column += 1) {
		for (i = 0; i < 7; i += 1) {
			card = cards.shift ();
			card.setFaceUp ((column >= 4) || (i >= 3));
			table.dealCardToStack (card, columnStacks[column]);
		}
	}

	while (cards.length > 0) {
		card = cards.shift ();
		card.setFaceUp (false);
		table.dealCardToStack (card, table.stackWithIdentifier ('STOCK'));
	}
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// In the tableau a card may go on the card one rank higher of its own suit.

function canBuildOnCard (card, onCard) {
	"use strict";
	return ((onCard.faceUp) && (onCard.rank === card.rank + 1) && (onCard.suit === card.suit));
}

// --------------------------------------------------------------------------------- cardsFormRun ()
// True if the cards from 'startingAtIndex' to the top of the stack are face up, of one suit and
// down in rank one at a time.

function cardsFormRun (stack, startingAtIndex) {
	"use strict";
	var card;
	var previousCard;
	var i;

	if (!stack.cardAtIndex (startingAtIndex).faceUp) {
		return false;
	}

	for (i = startingAtIndex + 1; i < stack.numberOfCards; i += 1) {
		card = stack.cardAtIndex (i);
		previousCard = stack.cardAtIndex (i - 1);
		if ((!card.faceUp) || (card.suit !== previousCard.suit) || (card.rank !== previousCard.rank - 1)) {
			return false;
		}
	}

	return true;
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// Any face-up card in a column may be picked up, with every card on it. The stock is clicked, not
// dragged, and cleared runs stay cleared.

function canDragCardFromStack (card, stack) {
	"use strict";
	return ((card.faceUp) && (stack.role === 'TABLEAU'));
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// Onto a column only: the card picked up (the bottom of those dragged) must be the next lower card
// of the column's top card's suit; an empty column takes only a King.

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var card = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();

	if (destStack.role !== 'TABLEAU') {
		return false;
	}

	if (topDestCard) {
		return canBuildOnCard (card, topDestCard);
	}

	return (card.rank === 13);
}

// ---------------------------------------------------------------------- columnHoldsCompletedRun ()
// True if the column's top thirteen cards are a run from King down to Ace.

function columnHoldsCompletedRun (stack) {
	"use strict";
	var count = stack.numberOfCards;

	return ((count >= 13) && (stack.cardAtIndex (count - 13).rank === 13) && (cardsFormRun (stack, count - 13)));
}

// --------------------------------------------------------------------------- clearCompletedRuns ()
// Each King-to-Ace run is cleared to its suit's foundation, a card at a time from the top (Ace
// first, so the King ends up showing). Always safe: nothing can go on the Ace, and the run could
// only ever move to an empty column, which would uncover no more than clearing it does. Clearing
// is part of the player's move that finished the run: if it turns up no card, Undo takes back the
// move and the clearing together.

function clearCompletedRuns () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var foundationStack;
	var i;
	var j;

	for (i = 0; i < columnStacks.length; i += 1) {
		if (columnHoldsCompletedRun (columnStacks[i])) {
			foundationStack = table.stackWithIdentifier (suitNameForSuit[columnStacks[i].topCard ().suit]);
			for (j = 0; j < 13; j += 1) {
				table.moveTopCardFromStackToStack (columnStacks[i], foundationStack, true);
			}
		}
	}
}

// ------------------------------------------------------------------------- turnUpUncoveredCards ()
// A turned-down card left on top of a column is turned up. Final: Undo would otherwise let the
// player see the card and then choose a different move.

function turnUpUncoveredCards () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var topCard;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		topCard = columnStacks[i].topCard ();
		if ((topCard) && (!topCard.faceUp)) {
			table.flipTopCard (columnStacks[i], true, false);
		}
	}
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_scorpion ();
	}
}

// ---------------------------------------------------------------------------- cardDragCompleted ()

function cardDragCompleted (table, dragged) {
	"use strict";

	if (dragged) {
		playerMadeAMove ();
		evaluate_table ();
	}
}

// ---------------------------------------------------------------------------- cardDoubleClicked ()
// Moves a column's top card onto the next higher card of its suit, if that is on top of another
// column (there's only one such card, so only one place it can go), else (a King not already at
// the bottom of its column) to an empty column. Only the top card: the engine moves several cards
// at once only for a drag.

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var destinationStack = null;
	var emptyColumn = null;
	var topCard;
	var i;

	if ((stackContaining.role !== 'TABLEAU') || (stackContaining.topCard () !== card) || (!card.faceUp)) {
		return;
	}

	for (i = 0; (i < columnStacks.length) && (!destinationStack); i += 1) {
		if (columnStacks[i] !== stackContaining) {
			topCard = columnStacks[i].topCard ();
			if (!topCard) {
				if (!emptyColumn) {
					emptyColumn = columnStacks[i];
				}
			} else if (canBuildOnCard (card, topCard)) {
				destinationStack = columnStacks[i];
			}
		}
	}

	if ((!destinationStack) && (card.rank === 13) && (stackContaining.numberOfCards > 1)) {
		destinationStack = emptyColumn;
	}

	if (destinationStack) {
		table.moveTopCardFromStackToStack (stackContaining, destinationStack, true);
		playerMadeAMove ();
		evaluate_table ();
	}
}

// ---------------------------------------------------------------------------------- cardClicked ()

function cardClicked (card, stackContaining) {
	"use strict";

	if (stackContaining.identifier === 'STOCK') {
		deal_from_stock ();
	}
}

// ------------------------------------------------------------------------------ deal_from_stock ()
// The stock's three cards, face up, one to each of the first three columns, whenever the player
// likes (an empty column takes its card too). Final: no taking back a deal once you've seen the
// cards.

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var i;

	if (stockStack.numberOfCards === 0) {
		return;
	}

	for (i = 0; (i < 3) && (stockStack.numberOfCards > 0); i += 1) {
		table.moveTopCardFromStackToStackAndFlip (stockStack, columnStacks[i], true, false);
	}
	playerMadeAMove ();
	evaluate_table ();
}

// ---------------------------------------------------------------------------- evaulateUndoState ()
// Undo is honest: it is disabled after a deal from the stock or after a card was turned up (undoing
// either would let you peek), as well as when there is nothing to undo.

function evaulateUndoState () {
	var undoButton = document.getElementById ('undo_button');

	if (table.canUndo ()) {
		undoButton.style.color = '#000000';
		undoButton.className = "pillbutton unselectable";
	} else {
		undoButton.style.color = '#999999';
		undoButton.className = "pillbutton unselectable nohover";
	}
}

// --------------------------------------------------------------------- indicate_played_scorpion ()

function indicate_played_scorpion () {
	count_game_begun ('SCORPION');
}

// ------------------------------------------------------------------------ indicate_won_scorpion ()

function indicate_won_scorpion () {
	return count_game_won ('SCORPION');
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_SCORPION_PLAYED"));
	var gamesWon = indicate_won_scorpion ();

	document.getElementById ('gameover_played').innerHTML = gamesPlayed;
	document.getElementById ('gameover_won').innerHTML = gamesWon;
	gameover_modal.open ();
}

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	// Undo is not available while cards are moving; now that they've stopped, it may be.
	evaulateUndoState ();

	if (gameOver) {
		// Only once: later animations (an Undo, say) must not count the win again.
		gameOver = false;
		setTimeout (displayGameOver, 750);
	}
}

// ------------------------------------------------------------------------ evaluate_if_game_over ()
// Won when all four runs have been cleared.

function evaluate_if_game_over () {
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var i;

	for (i = 0; i < foundationStacks.length; i += 1) {
		if (foundationStacks[i].numberOfCards < 13) {
			return false;
		}
	}

	return true;
}

// ------------------------------------------------------------------------------- evaluate_table ()
// After every move: clear finished runs, then turn up whatever they (or the move) uncovered.

function evaluate_table () {
	clearCompletedRuns ();
	turnUpUncoveredCards ();
	evaulateUndoState ();
	gameOver = evaluate_if_game_over ();
	if (gameOver) {
		gameWon = true;
	}
}

// ------------------------------------------------------------------------------- start_new_game ()

function start_new_game () {
	gameOver = false;
	table.reset ();

	// Clear the cards from the DOM.
	var fieldNode = document.getElementById ('field');
	while (fieldNode.firstChild) {
		fieldNode.removeChild (fieldNode.firstChild);
	}

	begin_game ();
}

// ----------------------------------------------------------------------------- new_button_click ()
// Starting over loses the game in progress, so ask first (unless there's nothing to lose): the New
// Game button sits right below the left columns, where a long column's top card may be picked up.

function new_button_click () {
	if ((playerHasNotYetMoved) || (gameWon)) {
		start_new_game ();
	} else {
		newgame_modal.open ();
	}
}

// ------------------------------------------------------------------------ newgame_confirm_click ()

function newgame_confirm_click () {
	newgame_modal.close ();
	start_new_game ();
}

// ---------------------------------------------------------------------------- undo_button_click ()

function undo_button_click () {
	// The table will undo any move; it is up to us to only allow honest ones.
	if (table.canUndo ()) {
		table.undo ();
	}
	evaulateUndoState ();
}

// ------------------------------------------------------------------------ cardWidthForFieldSize ()
// The largest card width at which an arrangement fits a field of this size, no larger than
// 'largestWidth'. Not held to the smallest allowed: size_the_card_table () compares arrangements
// by this, and one that fits only with cards too small to play must lose to one that fits better.

function cardWidthForFieldSize (layout, width, height, largestWidth) {
	var widthToFitWidth = (width - fieldRightMargin) / layout.widthInCards;
	var widthToFitHeight = (height / layout.heightInCards) * 2.5 / 3.5;

	return Math.min (largestWidth, Math.floor (Math.min (widthToFitWidth, widthToFitHeight)));
}

// ------------------------------------------------------------------------- steady_window_height ()
// The window's height with the browser's own bars showing. Safari on a phone hides its address bar
// as the page is scrolled, which makes the window taller and sends a resize: sized to that, the
// table would change size as the player scrolls down to the help. The CSS unit svh (small viewport
// height) is the height with the bars showing, and stays put; on a desktop it's simply the window's
// height. Measured with a hidden element; a browser without svh falls back to the window's current
// height.

function steady_window_height () {
	var probe = document.getElementById ('steady_height_probe');

	if (!probe) {
		probe = document.createElement ('div');
		probe.id = 'steady_height_probe';
		probe.style.position = 'fixed';
		probe.style.top = '0';
		probe.style.left = '0';
		probe.style.width = '0';
		probe.style.visibility = 'hidden';
		probe.style.pointerEvents = 'none';
		probe.style.height = '100svh';
		document.body.appendChild (probe);
	}

	if ((probe.style.height === '') || (probe.offsetHeight === 0)) {
		return window.innerHeight;
	}

	return probe.offsetHeight;
}

// --------------------------------------------------------------------- place_field_below_header ()
// The field starts below the header's line of text ("Enjoy this ad-free game? ..."). That is 32
// pixels down (the field's top in scorpion.css) while the line fits on one line, but in a narrow
// window it wraps onto two or more and runs down past the header, where it would overlap the top
// row. The header is at the top of the page, so the line's bottom within it is its distance from
// the top; its own padding keeps it a few pixels clear of the cards.

function place_field_below_header () {
	var fieldNode = document.getElementById ("field");
	var headerText = document.querySelector ("#header .buy_me_a_coffee");
	var fieldTop = 32;

	fieldNode.style.top = '';
	if (headerText) {
		fieldTop = Math.max (fieldNode.offsetTop, headerText.offsetTop + headerText.offsetHeight);
	}
	fieldNode.style.top = fieldTop + 'px';
}

// ---------------------------------------------------- best_field_left_and_card_width_for_layout ()
// For one arrangement, the field's left edge that gives the biggest cards, and that card width: at
// the window's left edge (the left columns sharing the lower-left corner with the logo and buttons)
// or just right of that corner. On a tie, beside the buttons (no column runs behind them), as in
// Cobweb.

function best_field_left_and_card_width_for_layout (layout, pageWidth, fieldHeight) {
	var cardWidthBesideButtons = cardWidthForFieldSize (layout, pageWidth - fieldLeftBesideButtons, fieldHeight, largestCardWidth);
	var cardWidthFullWidth = cardWidthForFieldSize (layout, pageWidth - fieldLeftFullWidth, fieldHeight, largestCardWidth);

	if (cardWidthBesideButtons >= cardWidthFullWidth) {
		return {fieldLeft: fieldLeftBesideButtons, cardWidth: cardWidthBesideButtons};
	}

	return {fieldLeft: fieldLeftFullWidth, cardWidth: cardWidthFullWidth};
}

// -------------------------------------------------------------------------- size_the_card_table ()
// The side arrangement is preferred, unless its cards would come out more than
// sideArrangementCardWidthTolerance smaller than the top row's. It gives the columns the top row's
// height, and in Scorpion column room matters more than a little card size: a column that doesn't
// fit runs on below the window. In a desktop window the cards are often at their largest either
// way; on a phone on its side the side arrangement costs a few pixels of card width and nearly
// doubles what a column holds. On a phone held upright, where width is scarce, the top row keeps
// the cards much bigger and wins.

var sideArrangementCardWidthTolerance = 0.1;

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldHeight;
	var side;
	var topRow;
	var best;

	set_phone_scale_for_page_size (pageWidth, steady_window_height ());
	place_field_below_header ();
	fieldHeight = steady_window_height () - fieldNode.offsetTop;

	side = best_field_left_and_card_width_for_layout (sideArrangement, pageWidth, fieldHeight);
	topRow = best_field_left_and_card_width_for_layout (topRowArrangement, pageWidth, fieldHeight);

	if (side.cardWidth >= topRow.cardWidth * (1.0 - sideArrangementCardWidthTolerance)) {
		arrangement = sideArrangement;
		best = side;
	} else {
		arrangement = topRowArrangement;
		best = topRow;
	}

	if (best.fieldLeft === fieldLeftFullWidth) {
		// Only now may the cards pass the usual limit: allowed to when choosing, they would pull the
		// field over the corner in a desktop window too.
		best.cardWidth = cardWidthForFieldSize (arrangement, pageWidth - fieldLeftFullWidth, fieldHeight, largestCardWidthFullWidth);
	}

	fieldNode.style.left = best.fieldLeft + 'px';
	fieldWidth = fieldNode.offsetWidth;
	scale_the_corner (best.fieldLeft === fieldLeftFullWidth);

	arrangeTable ();
	table.setCardWidth (Math.max (smallestCardWidth, best.cardWidth));
	set_column_maximum_extents ();
}

// ------------------------------------------------------------------- set_column_maximum_extents ()
// A column may reach the bottom of the window (less a margin); past that the engine squeezes its
// cards closer together. A column over the New Game and Undo buttons in the lower-left corner may
// cover the logo and run on behind the buttons (which draw over the cards), but only until half of
// its top card is hidden. Set again on every resize: a player who makes the window taller to give a
// long column more room gets it.

function set_column_maximum_extents () {
	var fieldNode = document.getElementById ("field");
	var fieldBounds = fieldNode.getBoundingClientRect ();
	var newButtonBounds = document.getElementById ("new_button").getBoundingClientRect ();
	var undoButtonBounds = document.getElementById ("undo_button").getBoundingClientRect ();
	var buttonsRight = Math.max (newButtonBounds.right, undoButtonBounds.right);
	var fieldHeight = steady_window_height () - fieldNode.offsetTop;
	var cardWidth = table.cardWidth;
	var cardHeight = table.cardHeight;
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var vPosition;
	var extent;
	var columnLeft;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		vPosition = columnStacks[i].vPosition;
		extent = (fieldHeight / cardHeight) - vPosition - columnBottomMargin;
		columnLeft = fieldBounds.left + (columnStacks[i].hPosition * cardWidth);
		if (columnLeft < buttonsRight) {
			extent = ((newButtonBounds.top - fieldBounds.top) / cardHeight) + 0.5 - vPosition;
		}
		columnStacks[i].setMaximumVExtent (extent);
	}

	// The stock and foundations have no maximum, but are laid out again the same way, to their new
	// places.
	table.stackWithIdentifier ('STOCK').setMaximumVExtent (0);
	for (i = 0; i < foundationStacks.length; i += 1) {
		foundationStacks[i].setMaximumVExtent (0);
	}
}

// ---------------------------------------------------------------------------- size_the_basement ()

function size_the_basement () {
	basement = document.getElementById ("basement");
	basement.style.top = steady_window_height () + 'px';
}

// ------------------------------------------------------------------------------- window_resized ()

function window_resized () {
	size_the_card_table ();
	size_the_basement ();
}

// ----------------------------------------------------------------------------------- begin_game ()

function begin_game () {
	playerHasNotYetMoved = true;
	gameWon = false;

	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the tableau and the stock.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		evaulateUndoState ();
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Lay out the Scorpion stacks, then size and arrange them for the window.
	layoutTable ();
	size_the_card_table ();
	size_the_basement ();

	// Handle window resize events.
	if (window.addEventListener) {
		window.addEventListener ('resize', window_resized, false);
	} else if (window.attachEvent) {
		window.attachEvent ('onresize', window_resized);
	} else {
		window['onresize'] = window_resized;
	}

	// Assign callback functions to enforce Scorpion logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
