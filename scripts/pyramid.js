// =================================================================================================
// Pyramid
// =================================================================================================
// Twenty-eight cards dealt face up in a pyramid of seven rows, each row overlapping the one above,
// the other twenty-four in the stock. Two free cards whose ranks add up to 13 are paired and
// discarded (a Jack counts 11, a Queen 12); a King, 13 on its own, is discarded alone (for the
// player, as soon as it is free: see discardFreeKings ()). A card is
// free when no card of the row below still overlaps it. The stock is turned one card at a time onto
// the waste, whose top card is free too, and the waste may be turned back over twice (three times
// through the stock in all). Won when the pyramid is cleared. Turning a card from the stock, or the
// waste back over, is final for Undo. Built on Yukon's pattern (cards sized to fit the window, logo
// and buttons in the lower-left corner).
//
// Each pyramid position is a stack of its own (one card at most, but for a moment while a pair is
// dropped on it). Rows are created from the apex down, so each row draws over the row above (see
// "Overlapping stacks" in the Table header of fiftytwo.js), and canDropStackFromStackOnStack ()
// refuses emptied and covered positions, so a drop falls through to the card the player sees.


// ---------------------------------------------------- pyramid_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN).

function pyramid_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/PyramidCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (pyramid_card_image_path_for_rank_and_suit);
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// The pyramid's stacks by row (0, the apex, to 6, the bottom) and place in the row (0 to row).
var pyramidStacks = [];
var numberOfRows = 7;

// Times the waste may still be turned back over to make a new stock (two: three times through).
var redealsAllowed = 2;
var redealsLeft = redealsAllowed;

// The stock's placeholder for each count of redeals left (see update_stock_placeholder ()).
var stockPlaceholderForRedealsLeft = ['images/pyramidStockEndPlaceholder.svg',
		'images/pyramidStock1DealPlaceholder.svg', 'images/pyramidStock2DealsPlaceholder.svg'];

// The card the player has picked by clicking, waiting for its partner (see cardClicked ()), or
// null.
var selectedCard = null;

// The card the player picked up to drag (see cardDragCompleted ()).
var cardPickedUp = null;

// The timer that discards the Kings the deal left free (see discardDealtKings ()), cancelled by a
// new game so it can't fire on the next deal, after the player's first move.
var discardDealtKingsTimer = null;

// Whether cards may still be flying from the last move or Undo: set after each, cleared when the
// engine reports its animations complete. The engine keeps its own count private, and canUndo ()
// reads false while cards move, so isGameStuck () must not trust it then. A move that animates
// nothing leaves this set, which only means New Game asks before starting over.
var cardsMayBeMoving = false;

// The smallest and largest card widths the table may use (see size_the_card_table ()), and the room
// kept clear right of the layout, matching the field's margin on the left. Across the full width of
// a phone held upright the cards may grow larger, until they reach from edge to edge.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var largestCardWidthFullWidth = 132;
var fieldRightMargin = 16;

// The layout in card widths and card heights. Cards in a row are 1.08 card widths apart (the column
// spacing of Cobweb, Baker's Dozen and Yukon), and each row is half a card height below the row
// above, half a card spacing further left, so every card overlaps the lower half of two cards above
// it and the upper half, with its corner index, stays in view. The stock and waste sit in the top
// left corner beside the apex, the discard pile in the top right. Everything starts just a little
// way down: the engine draws a pile half a pixel taller for each card in it.
var horizontalSpacing = 1.08;
var rowVSpacing = 0.5;
var topRowVPosition = 0.06;
var layoutWidthInCards = ((numberOfRows - 1) * horizontalSpacing) + 1.0;
var layoutBottomMargin = 0.1;
var layoutHeightInCards = topRowVPosition + ((numberOfRows - 1) * rowVSpacing) + 1.0 + layoutBottomMargin;

// Where the field may start: at the window's left edge, above the logo and buttons in the lower-
// left corner, or just right of that corner (see size_the_card_table ()). The corner is the
// sidebar's height (#leftsidebar in phone.css), times phoneScale on a phone held upright.
var fieldLeftFullWidth = 16;
var fieldLeftBesideButtons = 160;
var leftSidebarHeight = 224;

// ---------------------------------------------------------------------------------- layoutTable ()
// The pyramid first, row by row from the apex down (each row draws over the one above), then the
// stock and waste on the left and the discard pile on the right.

function layoutTable () {
	"use strict";
	var row;
	var place;
	var rowLeft;

	for (row = 0; row < numberOfRows; row += 1) {
		pyramidStacks[row] = [];
		rowLeft = (numberOfRows - 1 - row) * horizontalSpacing / 2;
		for (place = 0; place <= row; place += 1) {
			pyramidStacks[row][place] = table.addNewStack ('P' + row + '_' + place, 'PYRAMID', rowLeft + (place * horizontalSpacing), topRowVPosition + (row * rowVSpacing), 0.0, 0.0);
		}
	}

	table.addNewStack ('STOCK', 'STOCK', 0.0, topRowVPosition, 0.0, 0.0).setPlaceholderImage (stockPlaceholderForRedealsLeft[redealsAllowed]).setClickableWhenEmpty (true);
	table.addNewStack ('WASTE', 'WASTE', horizontalSpacing, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/pyramidWastePlaceholder.svg');
	table.addNewStack ('DISCARD', 'DISCARD', (numberOfRows - 1) * horizontalSpacing, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/pyramidDiscardPlaceholder.svg');
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// Twenty-eight cards face up to the pyramid, the other twenty-four face down to the stock.

function dealInitialHand (cards) {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var card;
	var row;
	var place;

	for (row = 0; row < numberOfRows; row += 1) {
		for (place = 0; place <= row; place += 1) {
			card = cards.shift ();
			card.setFaceUp (true);
			table.dealCardToStack (card, pyramidStacks[row][place]);
		}
	}

	while (cards.length > 0) {
		table.dealCardToStack (cards.shift (), stockStack);
	}
}

// ----------------------------------------------------------------------- pyramidPositionOfStack ()
// The row and place of a pyramid stack, read from its identifier ('P' + row + '_' + place).

function pyramidPositionOfStack (stack) {
	"use strict";
	var parts = stack.identifier.slice (1).split ('_');

	return {row: +parts[0], place: +parts[1]};
}

// ----------------------------------------------------------------------------- isStackUncovered ()
// Whether no card of the row below overlaps this pyramid position: the two positions below it are
// empty (the bottom row is never covered). 'occupiedStack', if given, counts as holding a card even
// if it is empty just now: the stack a card is being dragged from, whose card still covers what it
// covered (a card can't be paired with a card it covers).

function isStackUncovered (stack, occupiedStack) {
	"use strict";
	var position = pyramidPositionOfStack (stack);
	var row = position.row;
	var place = position.place;
	var belowLeft;
	var belowRight;

	if (row === numberOfRows - 1) {
		return true;
	}

	belowLeft = pyramidStacks[row + 1][place];
	belowRight = pyramidStacks[row + 1][place + 1];

	return ((belowLeft.numberOfCards === 0) && (belowLeft !== occupiedStack) &&
			(belowRight.numberOfCards === 0) && (belowRight !== occupiedStack));
}

// ----------------------------------------------------------------------------------- isCardFree ()
// Whether the card may be played: the card of an uncovered pyramid position, or the top card of the
// waste.

function isCardFree (card, stack, occupiedStack) {
	"use strict";

	if (stack.topCard () !== card) {
		return false;
	}

	if (stack.role === 'PYRAMID') {
		return isStackUncovered (stack, occupiedStack);
	}

	return (stack.role === 'WASTE');
}

// ----------------------------------------------------------------------------- isPyramidCleared ()

function isPyramidCleared () {
	"use strict";
	var row;
	var place;

	for (row = 0; row < numberOfRows; row += 1) {
		for (place = 0; place <= row; place += 1) {
			if (pyramidStacks[row][place].numberOfCards > 0) {
				return false;
			}
		}
	}

	return true;
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// Any free card: an uncovered card of the pyramid, or the top card of the waste.

function canDragCardFromStack (card, stack) {
	"use strict";

	cardPickedUp = null;
	if (isCardFree (card, stack)) {
		cardPickedUp = card;
		return true;
	}

	return false;
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// A card may be dropped on a free card whose rank adds up to 13 with its own (the pair is then
// discarded, see cardDragCompleted ()), and a King on the discard pile. The card it was picked up
// from still counts as covering what it covered. An emptied or covered pyramid position refuses
// the drop, so it falls through to the card the player sees.

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var card = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();

	if (destStack === srcStack) {
		return false;
	}

	if (destStack.role === 'DISCARD') {
		return (card.rank === 13);
	}

	if ((destStack.role === 'PYRAMID') || (destStack.role === 'WASTE')) {
		return ((topDestCard !== null) && (topDestCard !== undefined) &&
				(isCardFree (topDestCard, destStack, srcStack)) && (card.rank + topDestCard.rank === 13));
	}

	return false;
}

// ---------------------------------------------------------------------------------- discardCard ()
// Moves the top card of the stack to the discard pile. 'undoable' false makes the move final (see
// discardFreeKings ()); omitted, the discard may be undone with the rest of the player's move.

function discardCard (stack, undoable) {
	"use strict";
	table.moveTopCardFromStackToStack (stack, table.stackWithIdentifier ('DISCARD'), true, (undoable !== false));
}

// ----------------------------------------------------------------------------- discardFreeKings ()
// Discards every free King: a King pairs with nothing, so taking it away only frees the cards it
// covered (all face up, so nothing is revealed) and never uses up a card a pairing needed. Safe to
// do for the player, like the other games' auto put-away. Looks again after each King, since one
// may free another. After a player's move the discards join that move, so Undo takes them back
// with it, and the King comes back covered. No card is marked against being discarded again (as
// FreeCell marks a card it put up): a King can't come back free, so none needs protecting, and a
// mark would leave a King covered again by an Undo on the table for good once freed.
// 'undoable' false for the Kings the deal leaves free: nothing came before them to go back to.

function discardFreeKings (undoable) {
	"use strict";
	var stacks = table.stacksWithRole ('PYRAMID').concat (table.stacksWithRole ('WASTE'));
	var discarded;
	var topCard;
	var i;

	do {
		discarded = false;
		for (i = 0; (i < stacks.length) && (!discarded); i += 1) {
			topCard = stacks[i].topCard ();
			if ((topCard) && (topCard.rank === 13) && (isCardFree (topCard, stacks[i]))) {
				discardCard (stacks[i], undoable);
				discarded = true;
			}
		}
	} while (discarded);
}

// ---------------------------------------------------------------------------- discardDealtKings ()
// The Kings the deal leaves free, discarded a moment after the deal so the player sees them go. Not
// a player move, and final: there is no earlier choice for Undo to return to.

function discardDealtKings () {
	"use strict";
	cardsMayBeMoving = true;
	table.beginMove ();
	discardFreeKings (false);
	evaulateUndoState ();
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_pyramid ();
	}
}

// ---------------------------------------------------------------------------- cardDragCompleted ()
// A card dropped on its partner lies on top of it: the two are discarded together. (A King dropped
// on the discard pile is there already.)

function cardDragCompleted (table, dragged) {
	"use strict";
	var stacks;
	var i;

	if ((dragged) && (cardPickedUp)) {
		select_card (null);
		stacks = table.stacksWithRole ('PYRAMID').concat (table.stacksWithRole ('WASTE'));
		for (i = 0; i < stacks.length; i += 1) {
			if ((stacks[i].topCard () === cardPickedUp) && (stacks[i].numberOfCards > 1)) {
				discardCard (stacks[i]);
				discardCard (stacks[i]);
				break;
			}
		}

		playerMadeAMove ();
		evaluate_table ();
	}

	cardPickedUp = null;
}

// ---------------------------------------------------------------------------------- cardClicked ()
// Clicking the stock turns a card onto the waste (or, when it is empty, the waste back over). A
// free King is discarded with a click (though free Kings are discarded for the player anyway). Any
// other free card is picked (marked, see select_card ()); a click on a second free card that adds
// up to 13 with it discards the pair, a click on the picked card again drops the pick, and a click
// anywhere else picks the new card instead, or nothing.

function cardClicked (card, stackContaining) {
	"use strict";
	var selectedStack;

	if (stackContaining.role === 'STOCK') {
		select_card (null);
		deal_from_stock ();
		return;
	}

	if ((!card) || (!isCardFree (card, stackContaining))) {
		select_card (null);
		return;
	}

	if (card.rank === 13) {
		select_card (null);
		discardCard (stackContaining);
		playerMadeAMove ();
		evaluate_table ();
		return;
	}

	if (card === selectedCard) {
		select_card (null);
		return;
	}

	selectedStack = stackHoldingSelectedCard ();
	if ((selectedStack) && (selectedCard.rank + card.rank === 13)) {
		select_card (null);
		discardCard (selectedStack);
		discardCard (stackContaining);
		playerMadeAMove ();
		evaluate_table ();
		return;
	}

	select_card (card);
}

// --------------------------------------------------------------------- stackHoldingSelectedCard ()
// The stack whose free card is the selected card, or null (no card is selected, or it is no longer
// free: moved by a drag or an Undo since).

function stackHoldingSelectedCard () {
	"use strict";
	var stacks;
	var i;

	if (!selectedCard) {
		return null;
	}

	stacks = table.stacksWithRole ('PYRAMID').concat (table.stacksWithRole ('WASTE'));
	for (i = 0; i < stacks.length; i += 1) {
		if (isCardFree (selectedCard, stacks[i])) {
			return stacks[i];
		}
	}

	return null;
}

// ---------------------------------------------------------------------------------- select_card ()
// Picks the card (or, with null, drops the pick) and marks it on the table.

function select_card (card) {
	"use strict";
	selectedCard = card;
	update_selection_marking ();
}

// --------------------------------------------------------------------- update_selection_marking ()
// The marking is a card-sized element of the game's own in #field (styled in pyramid.css), over the
// picked card: drawn above the cards (a picked card is free, so nothing covers it), below cards in
// flight. Placed from the stack's position and the card size, as the engine places a card, with the
// half pixel it raises each card of a pile (the waste). Hidden when nothing is picked.

function update_selection_marking () {
	"use strict";
	var marking = document.getElementById ('selection_marking');
	var stack = stackHoldingSelectedCard ();
	var cardWidth = table.cardWidth;
	var cardHeight = table.cardHeight;

	if (!marking) {
		return;
	}

	if (!stack) {
		selectedCard = null;
		marking.style.visibility = 'hidden';
		return;
	}

	marking.style.left = Math.round (stack.hPosition * cardWidth) + 'px';
	marking.style.top = (Math.round (stack.vPosition * cardHeight) - ((stack.numberOfCards - 1) * 0.5)) + 'px';
	marking.style.width = cardWidth + 'px';
	marking.style.height = cardHeight + 'px';
	marking.style.borderRadius = (cardHeight / 25) + 'px';
	marking.style.visibility = 'visible';
}

// ------------------------------------------------------------------------ add_selection_marking ()
// The field is emptied on each new game, so the marking is added again with the cards.

function add_selection_marking () {
	"use strict";
	var marking = document.createElement ('div');

	marking.id = 'selection_marking';
	marking.style.visibility = 'hidden';
	document.getElementById ('field').appendChild (marking);
}

// ------------------------------------------------------------------------------ deal_from_stock ()
// Turns the stock's top card onto the waste. Final: no taking back a card once it has been seen.
// With the stock empty, turns the waste back over to make a new stock, if a redeal is left; also
// final, since the count of redeals left isn't kept by Undo.

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');

	if (stockStack.numberOfCards > 0) {
		table.moveTopCardFromStackToStackAndFlip (stockStack, wasteStack, true, false);
	} else if ((redealsLeft > 0) && (wasteStack.numberOfCards > 0)) {
		while (wasteStack.numberOfCards > 0) {
			table.moveTopCardFromStackToStackAndFlip (wasteStack, stockStack, false, false);
		}
		redealsLeft -= 1;
		update_stock_placeholder ();
	} else {
		return;
	}

	playerMadeAMove ();
	evaluate_table ();
}

// --------------------------------------------------------------------- update_stock_placeholder ()
// The empty stock says how many times the waste may still be turned back over: "2 deals
// remaining", then "1 deal remaining" after the first redeal, then "End" after the second.
// Swapped on each redeal and set again on a new game.

function update_stock_placeholder () {
	"use strict";
	table.stackWithIdentifier ('STOCK').setPlaceholderImage (stockPlaceholderForRedealsLeft[redealsLeft]);
}

// ---------------------------------------------------------------------------- evaulateUndoState ()
// Undo is honest: it is disabled after a move that turned a card from the stock (undoing it would
// let you peek), as well as when there is nothing to undo.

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

// ---------------------------------------------------------------------- indicate_played_pyramid ()

function indicate_played_pyramid () {
	count_game_begun ('PYRAMID');
}

// ------------------------------------------------------------------------- indicate_won_pyramid ()

function indicate_won_pyramid () {
	return count_game_won ('PYRAMID');
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_PYRAMID_PLAYED"));
	var gamesWon = indicate_won_pyramid ();

	document.getElementById ('gameover_played').innerHTML = gamesPlayed;
	document.getElementById ('gameover_won').innerHTML = gamesWon;
	gameover_modal.open ();
}

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	cardsMayBeMoving = false;

	// Undo is not available while cards are moving; now that they've stopped, it may be.
	evaulateUndoState ();

	// The picked card may have been moved meanwhile (dragged away, or by an Undo).
	update_selection_marking ();

	if (gameOver) {
		// Only once: later animations (an Undo, say) must not count the win again.
		gameOver = false;
		setTimeout (displayGameOver, 750);
	}
}

// ------------------------------------------------------------------------------- evaluate_table ()
// After each of the player's moves: free Kings are discarded (see discardFreeKings ()), and the
// game is won when the pyramid is cleared (whatever is left in the stock and waste).

function evaluate_table () {
	cardsMayBeMoving = true;
	discardFreeKings ();
	evaulateUndoState ();
	if ((!gameWon) && (isPyramidCleared ())) {
		gameOver = true;
		gameWon = true;
	}
}

// ------------------------------------------------------------------------------- start_new_game ()

function start_new_game () {
	gameOver = false;
	clearTimeout (discardDealtKingsTimer);
	table.reset ();

	// Clear the cards from the DOM.
	var fieldNode = document.getElementById ('field');
	while (fieldNode.firstChild) {
		fieldNode.removeChild (fieldNode.firstChild);
	}

	begin_game ();
}

// ---------------------------------------------------------------------------------- noMovesLeft ()
// Whether the player has nothing left to do from here: no card can be dealt (the stock is empty,
// and no redeal is left or the waste is empty too) and no two free cards add up to 13. Every card
// in play is face up and only the free ones can move, so this is the whole story. (Free Kings are
// discarded at once, but are counted as a move here in case one is caught mid-flight.) Undo may
// still take moves back to try another way: see isGameStuck ().

function noMovesLeft () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var stacks = table.stacksWithRole ('PYRAMID').concat (table.stacksWithRole ('WASTE'));
	var freeRanks = [];
	var topCard;
	var i;
	var j;

	if ((stockStack.numberOfCards > 0) || ((redealsLeft > 0) && (wasteStack.numberOfCards > 0))) {
		return false;
	}

	for (i = 0; i < stacks.length; i += 1) {
		topCard = stacks[i].topCard ();
		if ((topCard) && (isCardFree (topCard, stacks[i]))) {
			if (topCard.rank === 13) {
				return false;
			}
			freeRanks.push (topCard.rank);
		}
	}

	for (i = 0; i < freeRanks.length; i += 1) {
		for (j = i + 1; j < freeRanks.length; j += 1) {
			if (freeRanks[i] + freeRanks[j] === 13) {
				return false;
			}
		}
	}

	return true;
}

// ---------------------------------------------------------------------------------- isGameStuck ()
// Whether nothing the player could do would change the game: no moves left (see noMovesLeft ()),
// and Undo can't take a move back to try another way. Never stuck while cards may still be moving,
// since Undo is off then only until they land.

function isGameStuck () {
	"use strict";

	if ((cardsMayBeMoving) || (table.canUndo ())) {
		return false;
	}

	return noMovesLeft ();
}

// ----------------------------------------------------------------------------- new_button_click ()
// Starting over loses the game in progress, so ask first, unless there's nothing to lose: no move
// made yet, the game won, or the game stuck (see isGameStuck ()). At a dead end that Undo could
// back out of, the question says so, rather than suggesting there is still a move to find.

function new_button_click () {
	if ((playerHasNotYetMoved) || (gameWon) || (isGameStuck ())) {
		start_new_game ();
	} else {
		word_newgame_question ((!cardsMayBeMoving) && (noMovesLeft ()));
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
		select_card (null);
		cardsMayBeMoving = true;
		table.undo ();
	}
	evaulateUndoState ();
}

// ------------------------------------------------------------------------ cardWidthForFieldSize ()
// The largest card width at which the layout fits a field of this size, from smallestCardWidth to
// 'largestWidth'.

function cardWidthForFieldSize (width, height, largestWidth) {
	var widthToFitWidth = (width - fieldRightMargin) / layoutWidthInCards;
	var widthToFitHeight = (height / layoutHeightInCards) * 2.5 / 3.5;
	var cardWidth = Math.floor (Math.min (widthToFitWidth, widthToFitHeight));

	return Math.max (smallestCardWidth, Math.min (largestWidth, cardWidth));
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
// pixels down (the field's top in pyramid.css) while the line fits on one line, but in a narrow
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
// The cards are sized to fit both the field's width and the window's height. In a tall window (a
// phone held upright) width is short, so the field takes the full width, but then the pyramid must
// end above the logo and buttons in the lower-left corner: its bottom row reaches the field's left
// edge, and a card under the buttons couldn't be clicked. Otherwise the field moves right of the
// corner, whenever that costs the cards nothing, and gets the full height.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldHeight;
	var cornerHeight;
	var cardWidthFullWidth;
	var cardWidthBesideButtons;
	var fieldLeft = fieldLeftFullWidth;
	var cardWidth;

	set_phone_scale_for_page_size (pageWidth, steady_window_height ());
	place_field_below_header ();
	cornerHeight = leftSidebarHeight * phoneScale;
	fieldHeight = steady_window_height () - fieldNode.offsetTop;
	cardWidthFullWidth = cardWidthForFieldSize (pageWidth - fieldLeftFullWidth, fieldHeight - cornerHeight, largestCardWidth);
	cardWidthBesideButtons = cardWidthForFieldSize (pageWidth - fieldLeftBesideButtons, fieldHeight, largestCardWidth);

	if (cardWidthBesideButtons >= cardWidthFullWidth) {
		fieldLeft = fieldLeftBesideButtons;
		cardWidth = cardWidthBesideButtons;
	} else {
		// Only now may the cards pass the usual limit: allowed to when choosing, they would pull the
		// field over the corner in a desktop window too.
		cardWidth = cardWidthForFieldSize (pageWidth - fieldLeftFullWidth, fieldHeight - cornerHeight, largestCardWidthFullWidth);
	}

	fieldNode.style.left = fieldLeft + 'px';
	fieldWidth = fieldNode.offsetWidth;

	scale_the_corner (fieldLeft === fieldLeftFullWidth);
	table.setCardWidth (cardWidth);
	update_selection_marking ();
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
	cardsMayBeMoving = false;
	gameWon = false;
	redealsLeft = redealsAllowed;
	selectedCard = null;
	cardPickedUp = null;
	update_stock_placeholder ();

	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the pyramid and the stock.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table). The cards are in their stacks
		// already, so the rows draw in the order they were created, apex first.
		table.appendCardElementsToElement (document.getElementById ('field'));
		add_selection_marking ();
		evaulateUndoState ();

		// Discard any Kings the deal left free, after a moment to see them.
		discardDealtKingsTimer = setTimeout (discardDealtKings, 1000);
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Layout the Pyramid stacks, then size them for the window.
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

	// Assign callback functions to enforce Pyramid logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
