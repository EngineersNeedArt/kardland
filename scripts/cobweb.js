// =================================================================================================
// Cobweb (Easy Spider)
// =================================================================================================
// Spider played with one suit: two decks' worth of cards, all spades. The rules are written for
// Spider in general (a card goes on any card one rank higher; only a run of one suit moves together
// or is cleared), so a four-suit Spider can share them; with one suit every run qualifies.


// ----------------------------------------------------- cobweb_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN):
// Cobweb has its own.

function cobweb_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/CobwebCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (cobweb_card_image_path_for_rank_and_suit);
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// The smallest and largest card widths the table may use (see size_the_card_table ()), and the room
// kept clear right of the last column, matching the field's margin on the left.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var fieldRightMargin = 16;

// The layout in card widths and card heights, for sizing: ten columns 1.08 card widths apart, and
// below the top row a column of six turned-down cards under thirteen face up (a full run, King to
// Ace) fits when squeezed as tight as the engine allows (fiftytwo.SQUEEZED_SPREAD_..._MINIMUM).
// Sizing for the squeezed column rather than the loose one makes for much bigger cards in a short
// window; columns spread out whenever there's room (see set_column_maximum_extents ()). The top row
// starts a little way down: the engine draws a pile half a pixel taller for each card in it, and a
// full stock of fifty would otherwise rise 25 pixels into the header.
var horizontalSpacing = 1.08;
var topRowVPosition = 0.22;
var columnVPosition = topRowVPosition + 1.15;
var columnVSpread = 0.25;
var columnVSpreadFaceDown = 0.12;
var layoutWidthInCards = (9 * horizontalSpacing) + 1.0;

// Room left below the longest column, in card heights, so a squeezed column doesn't touch the
// bottom of the window.
var columnBottomMargin = 0.1;

var layoutHeightInCards = columnVPosition + 1.0 +
		(5 * columnVSpreadFaceDown * fiftytwo.SQUEEZED_SPREAD_FACE_DOWN_MINIMUM) +
		(12 * columnVSpread * fiftytwo.SQUEEZED_SPREAD_FACE_UP_MINIMUM) + columnBottomMargin;

// Where the field may start: at the window's left edge, with the columns over the logo and buttons
// in the lower-left corner, or just right of that corner (see size_the_card_table ()).
var fieldLeftFullWidth = 16;
var fieldLeftBesideButtons = 160;

// ---------------------------------------------------------------------------------- layoutTable ()
// Top row: the stock on the left, a gap, then the eight foundations the finished runs are cleared
// to, so the row lines up with the ten tableau columns below it.

function layoutTable () {
	"use strict";
	var i;

	table.addNewStack ('STOCK', 'STOCK', 0.0, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/cobwebStockPlaceholder.svg');

	for (i = 0; i < 8; i += 1) {
		table.addNewStack ('FOUNDATION' + (i + 1), 'FOUNDATION', (i + 2) * horizontalSpacing, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/spadeFoundationPlaceholder.svg');
	}

	for (i = 0; i < 10; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', i * horizontalSpacing, columnVPosition, 0.0, columnVSpread).setPlaceholderImage ('images/cobwebColumnPlaceholder.svg').setVSpreadFaceDown (columnVSpreadFaceDown);
	}
}

// -------------------------------------------------------------------------------- newCobwebDeck ()
// Two decks with every card made a spade: eight of each rank. The engine numbers a deck's cards 1
// to 52 by suit (diamonds, clubs, hearts, spades), so a card's spade is index 39 + its rank.

function newCobwebDeck () {
	"use strict";
	var deck = table.newDeck (false).concat (table.newDeck (false));
	var i;

	for (i = 0; i < deck.length; i += 1) {
		deck[i].setIndex (39 + deck[i].rank);
	}

	return deck;
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// Fifty-four cards dealt across the ten columns, a row at a time: six in each of the first four
// columns, five in the rest. Only the last card of each column is face up. The other fifty go to
// the stock, five deals of ten.

function dealInitialHand (cards) {
	"use strict";
	var row;
	var column;
	var cardsInColumn;
	var card;

	for (row = 0; row < 6; row += 1) {
		for (column = 1; column <= 10; column += 1) {
			cardsInColumn = (column <= 4) ? 6 : 5;
			if (row < cardsInColumn) {
				card = cards.shift ();
				card.setFaceUp (row === cardsInColumn - 1);
				table.dealCardToStack (card, table.stackWithIdentifier ('COL' + column));
			}
		}
	}

	while (cards.length > 0) {
		card = cards.shift ();
		card.setFaceUp (false);
		table.dealCardToStack (card, table.stackWithIdentifier ('STOCK'));
	}
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// In the tableau any card may go on a card one rank higher, whatever its suit.

function canBuildOnCard (card, onCard) {
	"use strict";
	return (onCard.rank === card.rank + 1);
}

// --------------------------------------------------------------------------------- cardsFormRun ()
// True if the cards from 'startingAtIndex' to the top of the stack are face up, of one suit and
// down in rank one at a time: a run, which moves together and, from King to Ace, is cleared.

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
// A face-up card in a column may be picked up with the cards on it, if they form a run. There is no
// limit on the run's length. The stock is clicked, not dragged, and cleared runs stay cleared.

function canDragCardFromStack (card, stack) {
	"use strict";

	if ((!card.faceUp) || (stack.role !== 'TABLEAU')) {
		return false;
	}

	return cardsFormRun (stack, stack.indexOfCard (card));
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// Onto a column only: an empty one takes anything, otherwise the run's first card must be one rank
// lower than the column's top card.

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var topDestCard = destStack.topCard ();

	if (destStack.role !== 'TABLEAU') {
		return false;
	}

	return ((!topDestCard) || (canBuildOnCard (stack.cardAtIndex (0), topDestCard)));
}

// ---------------------------------------------------------------------- columnHoldsCompletedRun ()
// True if the column's top thirteen cards are a run from King down to Ace.

function columnHoldsCompletedRun (stack) {
	"use strict";
	var count = stack.numberOfCards;

	return ((count >= 13) && (stack.cardAtIndex (count - 13).rank === 13) && (cardsFormRun (stack, count - 13)));
}

// ------------------------------------------------------------------------------ emptyFoundation ()

function emptyFoundation () {
	"use strict";
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var i;

	for (i = 0; i < foundationStacks.length; i += 1) {
		if (foundationStacks[i].numberOfCards === 0) {
			return foundationStacks[i];
		}
	}

	return null;
}

// --------------------------------------------------------------------------- clearCompletedRuns ()
// Each King-to-Ace run is cleared to an empty foundation, a card at a time from the top (Ace first,
// so the King ends up showing). Clearing is part of the player's move that finished the run: if it
// turns up no card, Undo takes back the move and the clearing together.

function clearCompletedRuns () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var foundationStack;
	var i;
	var j;

	for (i = 0; i < columnStacks.length; i += 1) {
		if (columnHoldsCompletedRun (columnStacks[i])) {
			foundationStack = emptyFoundation ();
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
		indicate_played_cobweb ();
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
// Moves a column's top card onto another column's card one rank higher, one of its own suit if
// there is one (in Cobweb every card is a spade, but in Spider that keeps a run together). It is
// never sent to an empty column: an empty column is too valuable to fill without the player
// choosing to. (Only the top card: the engine moves several cards at once only by a drag.)

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var destinationStack = null;
	var topCard;
	var i;

	if ((stackContaining.role !== 'TABLEAU') || (stackContaining.topCard () !== card) || (!card.faceUp)) {
		return;
	}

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
// One card face up to every column, as long as no column is empty (the traditional rule: an empty
// column must be filled first). Final: no taking back a deal once you've seen the cards.

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var i;

	if (stockStack.numberOfCards === 0) {
		return;
	}

	for (i = 0; i < columnStacks.length; i += 1) {
		if (columnStacks[i].numberOfCards === 0) {
			return;
		}
	}

	for (i = 0; i < columnStacks.length; i += 1) {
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

// ----------------------------------------------------------------------- indicate_played_cobweb ()

function indicate_played_cobweb () {
	count_game_begun ('COBWEB');
}

// -------------------------------------------------------------------------- indicate_won_cobweb ()

function indicate_won_cobweb () {
	return count_game_won ('COBWEB');
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_COBWEB_PLAYED"));
	var gamesWon = indicate_won_cobweb ();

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
// Won when all eight runs have been cleared.

function evaluate_if_game_over () {
	return (emptyFoundation () === null);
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

// ----------------------------------------------------------------------- cardWidthForFieldSize ()
// The largest card width at which the layout fits a field of this size, within the smallest and
// largest allowed.

function cardWidthForFieldSize (width, height) {
	var widthToFitWidth = (width - fieldRightMargin) / layoutWidthInCards;
	var widthToFitHeight = (height / layoutHeightInCards) * 2.5 / 3.5;
	var cardWidth = Math.floor (Math.min (widthToFitWidth, widthToFitHeight));

	return Math.max (smallestCardWidth, Math.min (largestCardWidth, cardWidth));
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
// pixels down (the field's top in cobweb.css) while the line fits on one line, but in a narrow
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

// -------------------------------------------------------------------------- size_the_card_table ()
// Ten columns make the widest table in Kardland, and the columns grow long, so the cards are sized
// to fit both the field's width and the window's height. (An experiment: the other games choose
// from a few fixed widths, so their cards change size only in steps as the window is resized.)
//
// The field is placed by whichever room is scarce. In a tall window (a phone held upright) width is
// short, so the field takes the full width and the left columns share the lower-left corner with
// the logo and buttons. In a wide window (a phone on its side, most desktops) height is short: the
// cards are as big as the height allows either way, so the field moves right of the corner and
// every column gets the full height. It moves right whenever that costs the cards nothing.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldHeight;
	var cardWidthFullWidth;
	var cardWidthBesideButtons;
	var fieldLeft = fieldLeftFullWidth;
	var cardWidth;

	set_phone_scale_for_page_size (pageWidth, steady_window_height ());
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

	scale_the_corner (fieldLeft === fieldLeftFullWidth);
	table.setCardWidth (cardWidth);
	set_column_maximum_extents ();
}

// ------------------------------------------------------------------- set_column_maximum_extents ()
// A column may reach the bottom of the window (less a margin); past that the engine squeezes its
// cards closer together. A column over the New Game and Undo buttons in the lower-left corner may
// cover the logo and run on behind the buttons (which draw over the cards), but only until half of
// its top card is hidden: the rank and suit in its corner still show, and there's still room to
// pick it up. Set again on every resize: a player who makes the window taller to give a long column
// more room gets it.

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

	var deck = newCobwebDeck ();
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
	// Get the width of our play field. Size the 'basement'.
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

	// Prepare 'Game Over' modal window.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Layout the Cobweb stacks.
	layoutTable ();
	set_column_maximum_extents ();

	// Assign callback functions to enforce Cobweb logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
