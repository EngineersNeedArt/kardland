// =================================================================================================
// Baker's Dozen
// =================================================================================================
// One deck dealt face up to thirteen columns of four, every King tucked to the bottom of its column.
// Foundations build up by suit from the Ace; columns build down in rank whatever the suit, one card
// at a time, and an emptied column stays empty. Nothing is hidden, so nothing is final for Undo.
// Built on Cobweb's pattern (cards sized to fit the window, logo and buttons in the lower-left
// corner, columns squeezed to fit), with one addition: the columns are laid out in one row of
// thirteen or, where width is scarce (a phone held upright), two rows of seven and six.


// ------------------------------------------------ bakersdozen_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN). Every
// card is dealt face up and stays so, and the cards go on the table only once the images have
// loaded, so no back is ever seen: the table still preloads one, the small shared placeholder.

function bakersdozen_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'cards/placeholderBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (bakersdozen_card_image_path_for_rank_and_suit);
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// Foundation stack identifiers are the suit's name (indexed by card suit, cardSuit.DIAMONDS 1 ...
// SPADES 4).
var suitNameForSuit = ['', 'DIAMONDS', 'CLUBS', 'HEARTS', 'SPADES'];
var foundationPlaceholderForSuit = ['', 'images/diamondFoundationPlaceholder.svg',
		'images/clubFoundationPlaceholder.svg', 'images/heartFoundationPlaceholder.svg',
		'images/spadeFoundationPlaceholder.svg'];

// The smallest and largest card widths the table may use (see size_the_card_table ()), and the room
// kept clear right of the last column, matching the field's margin on the left. Across the full width
// of a phone held upright the cards may grow larger, until they reach from edge to edge.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var largestCardWidthFullWidth = 132;
var fieldRightMargin = 16;

// The layout in card widths and card heights. Columns are 1.08 card widths apart. The top row (the
// four foundations, centered over the columns) starts just a little way down: the engine draws a
// pile half a pixel taller for each card in it, and a full foundation of thirteen rises 6 pixels.
// (Cobweb starts lower, 0.22, for its stock of fifty.) At the smallest cards a full foundation
// still rises a couple of pixels into the header's empty space, which does no harm.
var horizontalSpacing = 1.08;
var topRowVPosition = 0.06;
var columnVSpread = 0.25;

// Where the rows of columns start: below the top row, and for the second row of two, below the
// room kept for the first. The gap between the rows is wider than the one under the foundations,
// so a squeezed column in the first row doesn't seem to run on into the second.
var firstColumnRowVPosition = topRowVPosition + 1.15;
var columnRowGap = 0.2;

// Room left below the longest column, in card heights, so a squeezed column doesn't touch the
// bottom of the window.
var columnBottomMargin = 0.1;

// The cards are sized so a column of this many cards fits when squeezed as tight as the engine
// allows (fiftytwo.SQUEEZED_SPREAD_FACE_UP_MINIMUM); every card is face up. Thirteen is a King
// with a whole suit's worth built down on it. Columns spread out whenever there's room (see
// set_column_maximum_extents ()), and a longer one runs on below.
var columnCardsToFit = 13;
var columnHeightInCards = 1.0 + ((columnCardsToFit - 1) * columnVSpread * fiftytwo.SQUEEZED_SPREAD_FACE_UP_MINIMUM);
var secondColumnRowVPosition = firstColumnRowVPosition + columnHeightInCards + columnRowGap;

// The two arrangements of the thirteen columns (see arrangeTable ()): their size in card widths and
// card heights, and how many columns the first row holds.
var oneRowArrangement = {
	name: 'ONE_ROW',
	columnsInFirstRow: 13,
	widthInCards: (12 * horizontalSpacing) + 1.0,
	heightInCards: firstColumnRowVPosition + columnHeightInCards + columnBottomMargin
};
var twoRowArrangement = {
	name: 'TWO_ROWS',
	columnsInFirstRow: 7,
	widthInCards: (6 * horizontalSpacing) + 1.0,
	heightInCards: secondColumnRowVPosition + columnHeightInCards + columnBottomMargin
};
var arrangement = oneRowArrangement;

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

	for (suit = 1; suit <= 4; suit += 1) {
		table.addNewStack (suitNameForSuit[suit], 'FOUNDATION', 0.0, topRowVPosition, 0.0, 0.0).setPlaceholderImage (foundationPlaceholderForSuit[suit]);
	}

	for (i = 0; i < 13; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', 0.0, firstColumnRowVPosition, 0.0, columnVSpread).setPlaceholderImage ('images/bakersDozenColumnPlaceholder.svg');
	}

	arrangeTable ();
}

// --------------------------------------------------------------------------------- arrangeTable ()
// Places the stacks for the current arrangement. In one row the thirteen columns run left to right
// and the foundations are centered over them (half a column off the columns' grid, since thirteen
// less four is odd). In two rows the first seven columns run across the top and the
// last six below them, set in by half a column so each sits between two above (as bricks are
// laid); the foundations are centered over the first row, likewise half a column off its grid.
//
// A stack's position is a public property the engine reads whenever it lays the stack out; the
// stacks are laid out again by set_column_maximum_extents (), which follows this on every resize.

function arrangeTable () {
	"use strict";
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var firstRowCount = arrangement.columnsInFirstRow;
	var i;

	for (i = 0; i < foundationStacks.length; i += 1) {
		foundationStacks[i].hPosition = (((firstRowCount - 4) / 2) + i) * horizontalSpacing;
		foundationStacks[i].vPosition = topRowVPosition;
	}

	for (i = 0; i < columnStacks.length; i += 1) {
		if (i < firstRowCount) {
			columnStacks[i].hPosition = i * horizontalSpacing;
			columnStacks[i].vPosition = firstColumnRowVPosition;
		} else {
			columnStacks[i].hPosition = (i - firstRowCount + 0.5) * horizontalSpacing;
			columnStacks[i].vPosition = secondColumnRowVPosition;
		}
	}
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// Four cards face up to each of the thirteen columns, a row at a time. Then each column's Kings go
// to the bottom of it, in the order they were dealt, the other cards keeping theirs: a King can
// never move (nothing ranks above it, and no card may go to an empty column), so left on top of
// other cards it would bury them for good.

function dealInitialHand (cards) {
	"use strict";
	var columns = [[], [], [], [], [], [], [], [], [], [], [], [], []];
	var column;
	var kings;
	var others;
	var card;
	var row;
	var i;

	for (row = 0; row < 4; row += 1) {
		for (column = 0; column < 13; column += 1) {
			columns[column].push (cards.shift ());
		}
	}

	for (column = 0; column < 13; column += 1) {
		kings = [];
		others = [];
		for (i = 0; i < columns[column].length; i += 1) {
			card = columns[column][i];
			if (card.rank === 13) {
				kings.push (card);
			} else {
				others.push (card);
			}
		}

		columns[column] = kings.concat (others);
		for (i = 0; i < columns[column].length; i += 1) {
			card = columns[column][i];
			card.setFaceUp (true);
			table.dealCardToStack (card, table.stackWithIdentifier ('COL' + (column + 1)));
		}
	}
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// In the tableau any card may go on a card one rank higher, whatever its suit.

function canBuildOnCard (card, onCard) {
	"use strict";
	return (onCard.rank === card.rank + 1);
}

// ------------------------------------------------------------------------ foundationCanTakeCard ()
// The card's foundation if the card is the next one up on it, otherwise null.

function foundationCanTakeCard (card) {
	"use strict";
	var foundation = table.stackWithIdentifier (suitNameForSuit[card.suit]);

	if (foundation.numberOfCards === card.rank - 1) {
		return foundation;
	}

	return null;
}

// ---------------------------------------------------------------- foundationShouldTakeCardSmart ()
// The card's foundation, if it may go up there and it is safe to put it up for the player: no card
// left in the tableau could still need it to build on. A card is a place for any card one rank
// lower, whatever its suit, so it is safe once every foundation holds the card one rank below it.
// Aces and 2s are always safe: an Ace goes up as soon as it can, so it never needs a 2 to rest on.

function foundationShouldTakeCardSmart (card) {
	"use strict";
	var stack = foundationCanTakeCard (card);
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var i;

	if ((!stack) || (card.rank <= 2)) {
		return stack;
	}

	for (i = 0; i < foundationStacks.length; i += 1) {
		if (foundationStacks[i].numberOfCards < card.rank - 1) {
			return null;
		}
	}

	return stack;
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// Only a column's top card is picked up: the cards move one at a time. A card on a foundation stays
// there (no worrying back).

function canDragCardFromStack (card, stack) {
	"use strict";
	return ((stack.role === 'TABLEAU') && (stack.topCard () === card));
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// Onto its foundation, or onto a column whose top card is one rank higher. Never onto an empty
// column.

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var card = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();

	if (destStack.role === 'FOUNDATION') {
		return (foundationCanTakeCard (card) === destStack);
	}

	if (destStack.role === 'TABLEAU') {
		return ((topDestCard !== null) && (topDestCard !== undefined) && (canBuildOnCard (card, topDestCard)));
	}

	return false;
}

// ----------------------------------------------------------------- determineIfCardsCanBePutAway ()
// Puts up every column top card that is safe to put up (see foundationShouldTakeCardSmart ()),
// looking again after each, since one card put up can make another safe.

function determineIfCardsCanBePutAway () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var putAwayCard;
	var destinationStack;
	var topCard;
	var i;

	do {
		putAwayCard = false;
		for (i = 0; (i < columnStacks.length) && (!putAwayCard); i += 1) {
			topCard = columnStacks[i].topCard ();
			if (topCard) {
				destinationStack = foundationShouldTakeCardSmart (topCard);
				if (destinationStack) {
					table.moveTopCardFromStackToStack (columnStacks[i], destinationStack, true);
					putAwayCard = true;
				}
			}
		}
	} while (putAwayCard);
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_bakersdozen ();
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
// Sends a column's top card somewhere good: up to its foundation when that is safe, else onto
// another column's card one rank higher (one of its own suit if there is one, which keeps the suit
// together for its trip up), else up to its foundation anyway.

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var destinationStack = null;
	var topCard;
	var i;

	if ((stackContaining.role !== 'TABLEAU') || (stackContaining.topCard () !== card)) {
		return;
	}

	destinationStack = foundationShouldTakeCardSmart (card);

	if (!destinationStack) {
		for (i = 0; i < columnStacks.length; i += 1) {
			topCard = columnStacks[i].topCard ();
			if ((columnStacks[i] !== stackContaining) && (topCard) && (canBuildOnCard (card, topCard))) {
				if (topCard.suit === card.suit) {
					destinationStack = columnStacks[i];
					break;
				}
				if (!destinationStack) {
					destinationStack = columnStacks[i];
				}
			}
		}
	}

	if (!destinationStack) {
		destinationStack = foundationCanTakeCard (card);
	}

	if (destinationStack) {
		table.moveTopCardFromStackToStack (stackContaining, destinationStack, true);
		playerMadeAMove ();
		evaluate_table ();
	}
}

// ---------------------------------------------------------------------------- evaulateUndoState ()
// Every card is face up, so no move reveals anything and none is final: the button is disabled only
// when there is nothing to undo (or while cards are moving).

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

// ------------------------------------------------------------------ indicate_played_bakersdozen ()

function indicate_played_bakersdozen () {
	count_game_begun ('BAKERSDOZEN');
}

// --------------------------------------------------------------------- indicate_won_bakersdozen ()

function indicate_won_bakersdozen () {
	return count_game_won ('BAKERSDOZEN');
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_BAKERSDOZEN_PLAYED"));
	var gamesWon = indicate_won_bakersdozen ();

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
// Won when all four foundations hold their thirteen cards.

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

function evaluate_table () {
	determineIfCardsCanBePutAway ();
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
	if (table.canUndo ()) {
		table.undo ();
	}
	evaulateUndoState ();
}

// ----------------------------------------------------------------------- cardWidthForFieldSize ()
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
// table would change size, and even arrangement, as the player scrolls down to the help. The CSS
// unit svh (small viewport height) is the height with the bars showing, and stays put; on a desktop
// it's simply the window's height. Measured with a hidden element; a browser without svh falls back
// to the window's current height.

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
// pixels down (the field's top in bakersdozen.css) while the line fits on one line, but in a narrow
// window it wraps onto two or more and runs down past the header, where it overlapped the
// foundations. The header is at the top of the page, so the line's bottom within it is its
// distance from the top; its own padding keeps it a few pixels clear of the cards.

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

// -------------------------------------------------------------------------- size_the_card_table ()
// Four choices, and the one giving the biggest cards wins: one row of columns or two, each with the
// field at the window's left edge (the left columns sharing the lower-left corner with the logo and
// buttons) or just right of that corner. One row is wide and short: it suits a wide window (a
// desktop, a phone on its side). Two rows are narrow and tall: they suit a phone held upright. On a
// tie one row wins over two (no column is hemmed in by a row below it), and beside the buttons over
// full width (no column runs behind the buttons), as in Cobweb.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldHeight;
	var choices = [
		{layout: oneRowArrangement, fieldLeft: fieldLeftBesideButtons},
		{layout: oneRowArrangement, fieldLeft: fieldLeftFullWidth},
		{layout: twoRowArrangement, fieldLeft: fieldLeftBesideButtons},
		{layout: twoRowArrangement, fieldLeft: fieldLeftFullWidth}
	];
	var best = null;
	var bestCardWidth = 0;
	var cardWidth;
	var i;

	set_phone_scale_for_page_size (pageWidth, steady_window_height ());
	place_field_below_header ();
	fieldHeight = steady_window_height () - fieldNode.offsetTop;

	for (i = 0; i < choices.length; i += 1) {
		cardWidth = cardWidthForFieldSize (choices[i].layout, pageWidth - choices[i].fieldLeft, fieldHeight, largestCardWidth);
		if ((best === null) || (cardWidth > bestCardWidth)) {
			best = choices[i];
			bestCardWidth = cardWidth;
		}
	}

	if (best.fieldLeft === fieldLeftFullWidth) {
		// Only now may the cards pass the usual limit: allowed to when choosing, they would pull the
		// field over the corner in a desktop window too.
		bestCardWidth = cardWidthForFieldSize (best.layout, pageWidth - fieldLeftFullWidth, fieldHeight, largestCardWidthFullWidth);
	}

	fieldNode.style.left = best.fieldLeft + 'px';
	fieldWidth = fieldNode.offsetWidth;
	scale_the_corner (best.fieldLeft === fieldLeftFullWidth);

	arrangement = best.layout;
	arrangeTable ();
	table.setCardWidth (Math.max (smallestCardWidth, bestCardWidth));
	set_column_maximum_extents ();
}

// ------------------------------------------------------------------- set_column_maximum_extents ()
// A column in the first of two rows may reach down to the second row (less the gap between them).
// A column in the last row may reach the bottom of the window (less a margin); over the New Game
// and Undo buttons in the lower-left corner it may cover the logo and run on behind the buttons
// (which draw over the cards), but only until half of its top card is hidden. Past its maximum the
// engine squeezes a column's cards closer together. Setting the maximum lays the stack out again,
// which also moves it to the place arrangeTable () gave it.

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
	var lastRowVPosition = (arrangement === twoRowArrangement) ? secondColumnRowVPosition : firstColumnRowVPosition;
	var vPosition;
	var extent;
	var columnLeft;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		vPosition = columnStacks[i].vPosition;
		if (vPosition < lastRowVPosition) {
			extent = lastRowVPosition - vPosition - columnRowGap;
		} else {
			extent = (fieldHeight / cardHeight) - vPosition - columnBottomMargin;
			columnLeft = fieldBounds.left + (columnStacks[i].hPosition * cardWidth);
			if (columnLeft < buttonsRight) {
				extent = ((newButtonBounds.top - fieldBounds.top) / cardHeight) + 0.5 - vPosition;
			}
		}
		columnStacks[i].setMaximumVExtent (extent);
	}

	// The foundations have no maximum, but are laid out again the same way, to their new places.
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

	// Deal the tableau.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		evaulateUndoState ();

		// Put up any Aces (and what follows them) the deal left on top, after a moment to see them.
		setTimeout (evaluate_table, 1000);
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Layout the Baker's Dozen stacks, then size and arrange them for the window.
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

	// Assign callback functions to enforce Baker's Dozen logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
