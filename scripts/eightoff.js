// =================================================================================================
// Eight Off
// =================================================================================================
// FreeCell's older, easier cousin: one deck face up in eight columns of six, the other four cards
// in the first four of eight cells. Foundations build up by suit from the Ace; columns build down by
// suit (FreeCell's alternate colors), and only a King may go to an empty column. Every card is face
// up, so no move is final for Undo. Built on Yukon's pattern (from Cobweb: cards sized to fit the
// window, logo and buttons in the lower-left corner, columns squeezed to fit), with the foundations
// down the right side as in Scorpion's side arrangement.


// --------------------------------------------------- eightoff_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN). Every
// card is face up, so no back is ever seen: the table still preloads one, the small shared
// placeholder.

function eightoff_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'cards/placeholderBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (eightoff_card_image_path_for_rank_and_suit);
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
// kept clear right of the foundations, matching the field's margin on the left.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var fieldRightMargin = 16;

// The layout in card widths and card heights. Columns are 1.08 card widths apart, with a cell over
// each. The top row starts just a little way down: the engine draws a pile half a pixel taller for
// each card in it, and a full foundation of thirteen rises 6 pixels.
var horizontalSpacing = 1.08;
var topRowVPosition = 0.06;
var columnVPosition = topRowVPosition + 1.15;
var columnVSpread = 0.25;

// The foundations go one under another down the right side, set off from the last column by a wider
// gap than the one between columns, so they don't read as one more. A row of their own over the
// cells would cost every column more than a card's height.
var foundationGap = 0.2;
var foundationVSpacing = 1.1;
var foundationHPosition = (7 * horizontalSpacing) + 1.0 + foundationGap;
var layoutWidthInCards = foundationHPosition + 1.0;

// The closest a squeezed column may bring its cards, in card heights: enough to show the corner rank
// and the small suit pip under it (see Scorpion, which builds by suit too). A column too long even
// so runs on below the window.
var columnMinimumSqueezedVSpreadFaceUp = 0.23;

// Room left below the longest column, in card heights, so a squeezed column doesn't touch the
// bottom of the window.
var columnBottomMargin = 0.1;

// The cards are sized so a column of this many cards fits when squeezed. Twelve is the longest run
// that can be built in an empty column: King down to 2 (Aces go up at once).
var columnCardsToFit = 12;
var layoutHeightInCards = Math.max (
		columnVPosition + 1.0 + ((columnCardsToFit - 1) * columnMinimumSqueezedVSpreadFaceUp),
		topRowVPosition + (3 * foundationVSpacing) + 1.0) + columnBottomMargin;

// Where the field may start: at the window's left edge, with the columns over the logo and buttons
// in the lower-left corner, or just right of that corner (see size_the_card_table ()).
var fieldLeftFullWidth = 16;
var fieldLeftBesideButtons = 160;

// ---------------------------------------------------------------------------------- layoutTable ()
// Top row: the eight cells, one over each column. The four foundations down the right side.

function layoutTable () {
	"use strict";
	var suit;
	var i;

	for (i = 0; i < 8; i += 1) {
		table.addNewStack ('CELL' + (i + 1), 'CELL', i * horizontalSpacing, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/eightOffCellPlaceholder.svg');
	}

	for (suit = 1; suit <= 4; suit += 1) {
		table.addNewStack (suitNameForSuit[suit], 'FOUNDATION', foundationHPosition, topRowVPosition + ((suit - 1) * foundationVSpacing), 0.0, 0.0).setPlaceholderImage (foundationPlaceholderForSuit[suit]);
	}

	for (i = 0; i < 8; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', i * horizontalSpacing, columnVPosition, 0.0, columnVSpread).setPlaceholderImage ('images/eightOffColumnPlaceholder.svg').setMinimumSqueezedVSpreadFaceUp (columnMinimumSqueezedVSpreadFaceUp);
	}
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// Six cards face up to each of the eight columns, a row at a time (48), and the last four to the
// first four cells.

function dealInitialHand (cards) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var cellStacks = table.stacksWithRole ('CELL');
	var row;
	var i;

	for (row = 0; row < 6; row += 1) {
		for (i = 0; i < 8; i += 1) {
			table.dealCardToStack (cards.shift (), columnStacks[i]);
		}
	}

	for (i = 0; i < 4; i += 1) {
		table.dealCardToStack (cards.shift (), cellStacks[i]);
	}
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// In the tableau a card may go on the card one rank higher of its own suit.

function canBuildOnCard (card, onCard) {
	"use strict";
	return ((onCard.rank === card.rank + 1) && (onCard.suit === card.suit));
}

// --------------------------------------------------------------------------------- cardsFormRun ()
// True if the cards from 'startingAtIndex' to the top of the stack are of one suit and down in rank
// one at a time.

function cardsFormRun (stack, startingAtIndex) {
	"use strict";
	var i;

	for (i = startingAtIndex + 1; i < stack.numberOfCards; i += 1) {
		if (!canBuildOnCard (stack.cardAtIndex (i), stack.cardAtIndex (i - 1))) {
			return false;
		}
	}

	return true;
}

// --------------------------------------------------------------------------- numberOfEmptyCells ()

function numberOfEmptyCells () {
	"use strict";
	var cellStacks = table.stacksWithRole ('CELL');
	var emptyCells = 0;
	var i;

	for (i = 0; i < cellStacks.length; i += 1) {
		if (cellStacks[i].numberOfCards === 0) {
			emptyCells += 1;
		}
	}

	return emptyCells;
}

// ------------------------------------------------------------------------ foundationCanTakeCard ()
// The card's foundation if the card is the next one up on it, otherwise null.
//
// Unlike in the other games, a card that can go up is always safe to put up for the player, with no
// need to look at the other foundations: columns build by suit, so the only card that could ever
// need this one to rest on is the one below it in its own suit, and that one is up already.

function foundationCanTakeCard (card) {
	"use strict";
	var foundation = table.stackWithIdentifier (suitNameForSuit[card.suit]);

	if (foundation.numberOfCards === card.rank - 1) {
		return foundation;
	}

	return null;
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// The card in a cell, or a column's top card. The rules move one card at a time; a run may be
// dragged as a short cut when the empty cells could carry it: one card in each, and one more moved
// directly. Empty columns don't add to that as they do in FreeCell, since only a King may rest in
// one. A card on a foundation stays there: no worrying back, as nothing could need it (see
// foundationCanTakeCard ()).

function canDragCardFromStack (card, stack) {
	"use strict";
	var cardIndex;

	if (stack.role === 'CELL') {
		return true;
	}

	if (stack.role === 'TABLEAU') {
		cardIndex = stack.indexOfCard (card);
		return ((cardsFormRun (stack, cardIndex)) &&
				(stack.numberOfCards - cardIndex <= numberOfEmptyCells () + 1));
	}

	return false;
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// A single card onto its foundation or into an empty cell. Onto a column, the card picked up (the
// bottom of those dragged) must fit the column's top card; an empty column takes only a King.

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var card = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();

	if (destStack.role === 'FOUNDATION') {
		return ((stack.numberOfCards === 1) && (foundationCanTakeCard (card) === destStack));
	}

	if (destStack.role === 'CELL') {
		return ((stack.numberOfCards === 1) && (!topDestCard));
	}

	if (destStack.role === 'TABLEAU') {
		if (topDestCard) {
			return canBuildOnCard (card, topDestCard);
		}
		return (card.rank === 13);
	}

	return false;
}

// ----------------------------------------------------------------- determineIfCardsCanBePutAway ()
// Puts up every card that can go up (always safe: see foundationCanTakeCard ()), from the columns
// and the cells, looking again after each, since one card put up makes way for the next. After Undo
// brings cards back down, the player's next move puts them up again.

function determineIfCardsCanBePutAway () {
	"use strict";
	var stacks = table.stacksWithRole ('TABLEAU').concat (table.stacksWithRole ('CELL'));
	var putAwayCard;
	var destinationStack;
	var topCard;
	var i;

	do {
		putAwayCard = false;
		for (i = 0; (i < stacks.length) && (!putAwayCard); i += 1) {
			topCard = stacks[i].topCard ();
			if (topCard) {
				destinationStack = foundationCanTakeCard (topCard);
				if (destinationStack) {
					table.moveTopCardFromStackToStack (stacks[i], destinationStack, true);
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
		indicate_played_eightoff ();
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

// --------------------------------------------------------------- columnThatCanTakeCardFromStack ()
// The column the card (on top of 'stackContaining') could move to: one whose top card it fits, or,
// for a King, an empty one. Null if there is none. A King already alone in a column stays there.

function columnThatCanTakeCardFromStack (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var topCard;
	var i;

	if ((card.rank === 13) && (stackContaining.role === 'TABLEAU') && (stackContaining.numberOfCards === 1)) {
		return null;
	}

	for (i = 0; i < columnStacks.length; i += 1) {
		topCard = columnStacks[i].topCard ();
		if ((topCard) ? (canBuildOnCard (card, topCard)) : (card.rank === 13)) {
			return columnStacks[i];
		}
	}

	return null;
}

// ---------------------------------------------------------------------------- cardDoubleClicked ()
// Sends a cell's card or a column's top card somewhere good: up to its foundation, else onto a
// column it fits (a King to an empty one), else from a column to the first empty cell. Only the top
// card: the engine moves several cards at once only for a drag.

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var cellStacks = table.stacksWithRole ('CELL');
	var destinationStack;
	var i;

	if ((stackContaining.role === 'FOUNDATION') || (stackContaining.topCard () !== card)) {
		return;
	}

	destinationStack = foundationCanTakeCard (card) || columnThatCanTakeCardFromStack (card, stackContaining);

	// A King alone in its column is where it belongs, not in a cell.
	if ((stackContaining.role === 'TABLEAU') && ((card.rank !== 13) || (stackContaining.numberOfCards > 1))) {
		for (i = 0; (i < cellStacks.length) && (!destinationStack); i += 1) {
			if (cellStacks[i].numberOfCards === 0) {
				destinationStack = cellStacks[i];
			}
		}
	}

	if (destinationStack) {
		table.moveTopCardFromStackToStack (stackContaining, destinationStack, true);
		playerMadeAMove ();
		evaluate_table ();
	}
}

// ---------------------------------------------------------------------------- evaulateUndoState ()
// Every card is face up, so no move reveals anything and Undo can take any of them back. The button
// is disabled only when there is nothing to undo.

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

// --------------------------------------------------------------------- indicate_played_eightoff ()

function indicate_played_eightoff () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_EIGHTOFF_PLAYED"));
	gamesPlayed += 1;
	localStorage.setItem ("KARDLAND0_EIGHTOFF_PLAYED", gamesPlayed);
}

// ------------------------------------------------------------------------ indicate_won_eightoff ()

function indicate_won_eightoff () {
	var gamesWon = +(localStorage.getItem ("KARDLAND0_EIGHTOFF_WON"));
	gamesWon += 1;
	localStorage.setItem ("KARDLAND0_EIGHTOFF_WON", gamesWon);

	return gamesWon;
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_EIGHTOFF_PLAYED"));
	var gamesWon = indicate_won_eightoff ();

	document.getElementById ('gameover_played').innerHTML = gamesPlayed;
	document.getElementById ('gameover_won').innerHTML = gamesWon;
	gameover_modal.open ();
}

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	// Undo is not available while cards are moving; now that they've stopped, it may be.
	evaulateUndoState ();

	show_win_if_game_over ();
}

// ------------------------------------------------------------------------ show_win_if_game_over ()
// Called when the engine's animations are complete. The last card always flies up, so there's no
// need to check after a drop too (which animates nothing): any card that can go up is put up for the
// player after every move, so none is left for them to finish the game with by hand.

function show_win_if_game_over () {
	if (gameOver) {
		// Only once: later animations must not count the win again.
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

// ---------------------------------------------------------------------------------- noMovesLeft ()
// Whether the player has nothing left to do but Undo: every cell is full, and no cell's card or
// column's top card can go up or onto a column. (With the cells full, cards move one at a time.)

function noMovesLeft () {
	"use strict";
	var stacks = table.stacksWithRole ('TABLEAU').concat (table.stacksWithRole ('CELL'));
	var topCard;
	var i;

	if (numberOfEmptyCells () > 0) {
		return false;
	}

	for (i = 0; i < stacks.length; i += 1) {
		topCard = stacks[i].topCard ();
		if ((topCard) && ((foundationCanTakeCard (topCard)) || (columnThatCanTakeCardFromStack (topCard, stacks[i])))) {
			return false;
		}
	}

	return true;
}

// ----------------------------------------------------------------------------- new_button_click ()
// Starting over loses the game in progress, so ask first, unless there's nothing to lose: no move
// made yet, or the game won. At a dead end the question says so, rather than suggesting there is
// still a move to find. (Undo can always back out of one: no move is final.)

function new_button_click () {
	if ((playerHasNotYetMoved) || (gameWon)) {
		start_new_game ();
	} else {
		word_newgame_question (noMovesLeft ());
		newgame_modal.open ();
	}
}

// ------------------------------------------------------------------------ word_newgame_question ()
// The New Game question's wording: the usual warning, or, with no moves left, a note that Undo is
// the only way on.

function word_newgame_question (atDeadEnd) {
	if (atDeadEnd) {
		document.getElementById ('newgame_header').innerHTML = 'No moves left';
		document.getElementById ('newgame_text').innerHTML = 'Undo can take back your moves so you can try another way. Or start a new game.';
	} else {
		document.getElementById ('newgame_header').innerHTML = 'Start a new game?';
		document.getElementById ('newgame_text').innerHTML = 'The game in progress will be lost.';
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
// The largest card width at which the layout fits a field of this size, within the allowed range.

function cardWidthForFieldSize (width, height) {
	var widthToFitWidth = (width - fieldRightMargin) / layoutWidthInCards;
	var widthToFitHeight = (height / layoutHeightInCards) * 2.5 / 3.5;
	var cardWidth = Math.floor (Math.min (widthToFitWidth, widthToFitHeight));

	return Math.max (smallestCardWidth, Math.min (largestCardWidth, cardWidth));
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
// pixels down (the field's top in eightoff.css) while the line fits on one line, but in a narrow
// window it wraps onto two or more and runs down past the header, where it would overlap the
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
// The cards are sized to fit both the field's width and the window's height. In a tall window (a
// phone held upright) width is short, so the field takes the full width and the left columns share
// the lower-left corner with the logo and buttons. Otherwise the field moves right of the corner,
// whenever that costs the cards nothing, and every column gets the full height (as in Cobweb).

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldHeight;
	var cardWidthFullWidth;
	var cardWidthBesideButtons;
	var fieldLeft = fieldLeftFullWidth;
	var cardWidth;

	place_field_below_header ();
	fieldHeight = steady_window_height () - fieldNode.offsetTop;
	cardWidthFullWidth = cardWidthForFieldSize (pageWidth - fieldLeftFullWidth, fieldHeight);
	cardWidthBesideButtons = cardWidthForFieldSize (pageWidth - fieldLeftBesideButtons, fieldHeight);
	cardWidth = cardWidthFullWidth;

	if (cardWidthBesideButtons >= cardWidthFullWidth) {
		fieldLeft = fieldLeftBesideButtons;
		cardWidth = cardWidthBesideButtons;
	}

	fieldNode.style.left = fieldLeft + 'px';
	fieldWidth = fieldNode.offsetWidth;

	table.setCardWidth (cardWidth);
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
	var extent;
	var columnLeft;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		extent = (fieldHeight / cardHeight) - columnVPosition - columnBottomMargin;
		columnLeft = fieldBounds.left + (columnStacks[i].hPosition * cardWidth);
		if (columnLeft < buttonsRight) {
			extent = ((newButtonBounds.top - fieldBounds.top) / cardHeight) + 0.5 - columnVPosition;
		}
		columnStacks[i].setMaximumVExtent (extent);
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
	table.flipCards (deck, true);

	// Deal the tableau and the cells.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		evaulateUndoState ();

		// Put up any Aces the deal left free, after a moment to see them.
		setTimeout (evaluate_table, 1000);
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Layout the Eight Off stacks, then size them for the window.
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

	// Assign callback functions to enforce Eight Off logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
