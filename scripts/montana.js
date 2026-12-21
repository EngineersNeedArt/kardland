// =================================================================================================
// Montana
// =================================================================================================
// The whole deck dealt face up in four rows of thirteen; then the Aces are taken out, leaving four
// gaps. A gap is filled with the card one rank higher, of the same suit, than the card to its left
// (a 7 of hearts after a 6 of hearts); a gap at the left edge takes any 2; a gap after a King, or
// after another gap, can't be filled. The goal is each row in order from 2 to King, one suit to a
// row. When the player asks for a redeal (two are allowed), every card not already in order from
// the left edge of its row is gathered up, shuffled and dealt back, leaving the gap just right of
// each row's run, so every redeal starts with moves to make. Won when all four rows run 2 to King.
// Built on Pyramid's pattern (one stack per position, cards sized to fit the window, logo and
// buttons in the lower-left corner).
//
// Each grid position is a stack of its own, holding one card or none (a gap). No position overlaps
// another, so the drop delegate simply refuses all but the gap the dragged card fits. Every card is
// face up from the start, so moving one reveals nothing and Undo takes back any move; only taking
// out the Aces after the deal (nothing to go back to) and a redeal (a shuffle) are final.


// ---------------------------------------------------- montana_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN). Every
// card is dealt face up and stays so, and the cards go on the table only once the images have
// loaded, so no back is ever seen: the table still preloads one, the small shared placeholder.

function montana_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'cards/placeholderBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (montana_card_image_path_for_rank_and_suit);
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// The grid's stacks by row (0 to 3, top to bottom) and column (0 to 12, left to right).
var gridStacks = [];
var numberOfRows = 4;
var numberOfColumns = 13;

// Times the player may gather up and redeal the cards out of order (two: three deals in all).
var redealsAllowed = 2;
var redealsLeft = redealsAllowed;

// The redeal stack's placeholder for each count of redeals left (see update_redeal_placeholder ()).
var redealPlaceholderForRedealsLeft = ['images/montanaRedealEndPlaceholder.svg',
		'images/montanaRedeal1Placeholder.svg', 'images/montanaRedeal2Placeholder.svg'];

// Whether the Aces have been taken out since the deal. Until they are there are no gaps, and a
// redeal must wait (it would gather up the Aces with the rest).
var acesRemoved = false;

// The timer that takes out the Aces a moment after the deal (see removeDealtAces ()), cancelled by
// a new game so it can't fire on the next deal.
var removeDealtAcesTimer = null;

// Whether cards may still be flying from the last move: set after each, cleared once they are in
// place (see cards_have_landed () and isGameStuck ()).
var cardsMayBeMoving = false;

// Suit glyph artwork indexed by card suit, for the gap markings.
var suitGlyphForSuit = [null, 'diamondGlyph', 'clubGlyph', 'heartGlyph', 'spadeGlyph'];

// The markings under the grid that show which card each gap takes, one for each grid position:
// {stack, element, rankElement, suitElement, shown}. See add_gap_markings ().
var gapMarkings = [];

// The smallest and largest card widths the table may use (see size_the_card_table ()), and the room
// kept clear right of the layout, matching the field's margin on the left.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var fieldRightMargin = 16;

// The layout in card widths (across) and card heights (down). Columns are 1.08 card widths apart
// (the spacing of Cobweb, Baker's Dozen and Yukon), rows a little more than a card height apart.
// Under the grid, at the right end, the redeal stack and the Aces taken out, fanned a little so
// all four show. Everything starts just a little way down: the engine draws a pile half a pixel
// taller for each card in it.
var horizontalSpacing = 1.08;
var rowVSpacing = 1.06;
var topRowVPosition = 0.06;
var acesHSpread = 0.18;
var layoutWidthInCards = ((numberOfColumns - 1) * horizontalSpacing) + 1.0;
var acesHPosition = layoutWidthInCards - 1.0 - (3 * acesHSpread);
var redealHPosition = acesHPosition - horizontalSpacing;
var extrasVPosition = topRowVPosition + (numberOfRows * rowVSpacing) + 0.06;
var layoutBottomMargin = 0.1;
var gridHeightInCards = topRowVPosition + ((numberOfRows - 1) * rowVSpacing) + 1.0 + layoutBottomMargin;
var layoutHeightInCards = extrasVPosition + 1.0 + layoutBottomMargin;

// Where the field may start: at the window's left edge, above the logo and buttons in the lower-
// left corner, or just right of that corner (see size_the_card_table ()). The corner is the
// sidebar's height (#leftsidebar in montana.css).
var fieldLeftFullWidth = 16;
var fieldLeftBesideButtons = 160;
var leftSidebarHeight = 224;

// ---------------------------------------------------------------------------------- layoutTable ()
// The grid, row by row, then the redeal stack and the Aces' pile under its right end.

function layoutTable () {
	"use strict";
	var row;
	var column;

	for (row = 0; row < numberOfRows; row += 1) {
		gridStacks[row] = [];
		for (column = 0; column < numberOfColumns; column += 1) {
			gridStacks[row][column] = table.addNewStack ('G' + row + '_' + column, 'GRID', column * horizontalSpacing, topRowVPosition + (row * rowVSpacing), 0.0, 0.0).setPlaceholderImage ('images/montanaGapPlaceholder.svg').setClickableWhenEmpty (true);
		}
	}

	table.addNewStack ('REDEAL', 'REDEAL', redealHPosition, extrasVPosition, 0.0, 0.0).setPlaceholderImage (redealPlaceholderForRedealsLeft[redealsAllowed]).setClickableWhenEmpty (true);
	table.addNewStack ('ACES', 'ACES', acesHPosition, extrasVPosition, acesHSpread, 0.0).setPlaceholderImage ('images/montanaAcesPlaceholder.svg');
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// All fifty-two cards face up to the grid, row by row. The Aces are taken out a moment later (see
// removeDealtAces ()), so the player sees where they were.

function dealInitialHand (cards) {
	"use strict";
	var card;
	var row;
	var column;

	for (row = 0; row < numberOfRows; row += 1) {
		for (column = 0; column < numberOfColumns; column += 1) {
			card = cards.shift ();
			card.setFaceUp (true);
			table.dealCardToStack (card, gridStacks[row][column]);
		}
	}
}

// -------------------------------------------------------------------------- gridPositionOfStack ()
// The row and column of a grid stack, read from its identifier ('G' + row + '_' + column).

function gridPositionOfStack (stack) {
	"use strict";
	var parts = stack.identifier.slice (1).split ('_');

	return {row: +parts[0], column: +parts[1]};
}

// ------------------------------------------------------------------------------- canGapTakeCard ()
// Whether the empty grid position may take this card: a 2 in the first column, otherwise the card
// one rank higher, of the same suit, than the card to the gap's left. 'emptiedStack', if given, is
// the stack the card is being dragged from, empty just now: it doesn't count as the card to the
// left (a card can't follow itself).

function canGapTakeCard (gapStack, card, emptiedStack) {
	"use strict";
	var position = gridPositionOfStack (gapStack);
	var leftStack;
	var leftCard;

	if (gapStack.numberOfCards > 0) {
		return false;
	}

	if (position.column === 0) {
		return (card.rank === 2);
	}

	leftStack = gridStacks[position.row][position.column - 1];
	if (leftStack === emptiedStack) {
		return false;
	}

	leftCard = leftStack.topCard ();
	return ((leftCard !== null) && (leftCard !== undefined) && (leftCard.suit === card.suit) && (leftCard.rank + 1 === card.rank));
}

// ----------------------------------------------------------------------------- stackHoldingCard ()
// The grid stack holding the card, or null.

function stackHoldingCard (card) {
	"use strict";
	var row;
	var column;

	for (row = 0; row < numberOfRows; row += 1) {
		for (column = 0; column < numberOfColumns; column += 1) {
			if (gridStacks[row][column].topCard () === card) {
				return gridStacks[row][column];
			}
		}
	}

	return null;
}

// ----------------------------------------------------------------------------------- gapForCard ()
// The gap a click on the card sends it to, or null. A card other than a 2 fits only the gap just
// right of the card one rank below it in its suit. A 2 fits any gap in the first column: it goes
// to the topmost (the rows are alike, so which one doesn't matter), unless it is in the first
// column already, where moving it would gain nothing.

function gapForCard (card, stack) {
	"use strict";
	var row;
	var lowerStack;
	var position;

	if (card.rank === 2) {
		if (gridPositionOfStack (stack).column === 0) {
			return null;
		}
		for (row = 0; row < numberOfRows; row += 1) {
			if (gridStacks[row][0].numberOfCards === 0) {
				return gridStacks[row][0];
			}
		}
		return null;
	}

	for (row = 0; row < numberOfRows; row += 1) {
		lowerStack = gridStacks[row].filter (function (s) {
			var top = s.topCard ();
			return ((top) && (top.suit === card.suit) && (top.rank === card.rank - 1));
		})[0];
		if (lowerStack) {
			position = gridPositionOfStack (lowerStack);
			if ((position.column < numberOfColumns - 1) && (gridStacks[position.row][position.column + 1].numberOfCards === 0)) {
				return gridStacks[position.row][position.column + 1];
			}
			return null;
		}
	}

	return null;
}

// ---------------------------------------------------------------------------------- cardsForGap ()
// The grid stacks whose cards the gap could take (see canGapTakeCard ()), leaving out a 2 already
// in the first column, which would gain nothing by moving to another row's first column.

function cardsForGap (gapStack) {
	"use strict";
	var stacks = [];
	var row;
	var column;
	var card;

	for (row = 0; row < numberOfRows; row += 1) {
		for (column = 0; column < numberOfColumns; column += 1) {
			card = gridStacks[row][column].topCard ();
			if ((card) && (!((card.rank === 2) && (column === 0))) && (canGapTakeCard (gapStack, card))) {
				stacks.push (gridStacks[row][column]);
			}
		}
	}

	return stacks;
}

// --------------------------------------------------------------------------- lengthOfRowInOrder ()
// How many cards of the row are in order from its left edge: a 2 in the first column, then the 3 of
// its suit, and so on. These are the cards a redeal leaves where they are, and a row is finished
// at twelve.

function lengthOfRowInOrder (row) {
	"use strict";
	var length = 0;
	var first = gridStacks[row][0].topCard ();
	var card;

	if ((!first) || (first.rank !== 2)) {
		return 0;
	}

	for (length = 1; length < numberOfColumns; length += 1) {
		card = gridStacks[row][length].topCard ();
		if ((!card) || (card.suit !== first.suit) || (card.rank !== length + 2)) {
			break;
		}
	}

	return length;
}

// ------------------------------------------------------------------------------- isGridFinished ()

function isGridFinished () {
	"use strict";
	var row;

	for (row = 0; row < numberOfRows; row += 1) {
		if (lengthOfRowInOrder (row) < numberOfColumns - 1) {
			return false;
		}
	}

	return true;
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// Any card of the grid (the Aces, once out, stay out).

function canDragCardFromStack (card, stack) {
	"use strict";
	return (stack.role === 'GRID');
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// Only on a gap the card fits (see canGapTakeCard ()).

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";

	if ((destStack === srcStack) || (destStack.role !== 'GRID')) {
		return false;
	}

	return canGapTakeCard (destStack, stack.cardAtIndex (0), srcStack);
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_montana ();
	}
}

// ---------------------------------------------------------------------------- cardDragCompleted ()

function cardDragCompleted (table, dragged) {
	"use strict";

	if (dragged) {
		playerMadeAMove ();
		evaluate_table ();

		// A dropped card is in place already: nothing flies, so the engine reports no animation.
		cards_have_landed ();
	}
}

// ---------------------------------------------------------------------------------- cardClicked ()
// A click on the redeal stack redeals. A click on a card moves it to the gap it fits, if there is
// one (see gapForCard ()). A click on a gap fills it with the card it takes, if there is just one:
// a gap after a card takes only one card, but a gap in the first column takes any 2, and which 2
// the player wants there is the player's choice (click the 2, or drag it).

function cardClicked (card, stackContaining) {
	"use strict";
	var destStack;
	var srcStacks;

	if (stackContaining.role === 'REDEAL') {
		redeal ();
		return;
	}

	if (stackContaining.role !== 'GRID') {
		return;
	}

	if (card) {
		destStack = gapForCard (card, stackContaining);
		if (destStack) {
			table.moveTopCardFromStackToStack (stackContaining, destStack, true, true);
			playerMadeAMove ();
			evaluate_table ();
		}
		return;
	}

	srcStacks = cardsForGap (stackContaining);
	if (srcStacks.length === 1) {
		table.moveTopCardFromStackToStack (srcStacks[0], stackContaining, true, true);
		playerMadeAMove ();
		evaluate_table ();
	}
}

// --------------------------------------------------------------------------------------- redeal ()
// Gathers up every card not in order from the left edge of its row (see lengthOfRowInOrder ()),
// shuffles them and deals them back into the places they left, but for the one just right of each
// row's run, which is left as the row's gap: so after a redeal every row can go on (unless its run
// ends in a King). The Aces stay out. The cards pass through the redeal stack on their way, too
// quickly to see, and in no particular order there: the shuffle is in the order the places are
// filled. Final: Undo can't take back a shuffle (nor is the count of redeals left kept by Undo).

function redeal () {
	"use strict";
	var redealStack = table.stackWithIdentifier ('REDEAL');
	var openStacks = [];
	var lengthInOrder;
	var row;
	var column;
	var i;
	var j;
	var swap;

	if ((redealsLeft === 0) || (!acesRemoved) || (gameWon)) {
		return;
	}

	for (row = 0; row < numberOfRows; row += 1) {
		lengthInOrder = lengthOfRowInOrder (row);
		for (column = lengthInOrder; column < numberOfColumns; column += 1) {
			if (gridStacks[row][column].numberOfCards > 0) {
				table.moveTopCardFromStackToStack (gridStacks[row][column], redealStack, false, false);
			}
			if (column > lengthInOrder) {
				openStacks.push (gridStacks[row][column]);
			}
		}
	}

	// Shuffle the places the cards go (Fisher-Yates).
	for (i = openStacks.length - 1; i > 0; i -= 1) {
		j = Math.floor (Math.random () * (i + 1));
		swap = openStacks[i];
		openStacks[i] = openStacks[j];
		openStacks[j] = swap;
	}

	for (i = 0; i < openStacks.length; i += 1) {
		table.moveTopCardFromStackToStack (redealStack, openStacks[i], false, false);
	}

	redealsLeft -= 1;
	update_redeal_placeholder ();
	playerMadeAMove ();
	evaluate_table ();

	// Nothing flew, so the engine won't report animations complete.
	cards_have_landed ();
}

// -------------------------------------------------------------------- update_redeal_placeholder ()
// The redeal stack says how many redeals are left: "2 deals remaining", then "1 deal remaining",
// then "End". Swapped on each redeal and set again on a new game.

function update_redeal_placeholder () {
	"use strict";
	table.stackWithIdentifier ('REDEAL').setPlaceholderImage (redealPlaceholderForRedealsLeft[redealsLeft]);
}

// -------------------------------------------------------------------------- rankAndSuitGapTakes ()
// The card the grid position is waiting for, as {rank, suit}, or null: it holds a card, or it is a
// gap nothing can fill (after a King or another gap). A gap in the first column takes any 2, so its
// suit is cardSuit.UNKNOWN.

function rankAndSuitGapTakes (stack) {
	"use strict";
	var position = gridPositionOfStack (stack);
	var leftCard;

	if (stack.numberOfCards > 0) {
		return null;
	}

	if (position.column === 0) {
		return {rank: 2, suit: cardSuit.UNKNOWN};
	}

	leftCard = gridStacks[position.row][position.column - 1].topCard ();
	if ((!leftCard) || (leftCard.rank === 13)) {
		return null;
	}

	return {rank: leftCard.rank + 1, suit: leftCard.suit};
}

// ----------------------------------------------------------------------------- add_gap_markings ()
// Each gap shows the card it takes, drawn on the field beneath the cards as Canfield draws its base
// rank (the engine's placeholder is a single image, here the gap's outline). A gap nothing can fill
// shows its outline alone. The glyphs are CSS masks, so their colors come from montana.css. Called
// for each new game (the field is emptied).

function add_gap_markings () {
	"use strict";
	var fieldNode = document.getElementById ('field');

	gapMarkings = table.stacksWithRole ('GRID').map (function (stack) {
		var element = document.createElement ('div');
		var rankElement = document.createElement ('div');
		var suitElement = document.createElement ('div');

		element.className = 'gap_marking';
		rankElement.className = 'marking_rank';
		suitElement.className = 'marking_suit';
		element.appendChild (rankElement);
		element.appendChild (suitElement);

		// First in the field, so the cards (later siblings) draw over it.
		fieldNode.insertBefore (element, fieldNode.firstChild);

		return {stack: stack, element: element, rankElement: rankElement, suitElement: suitElement, shown: null};
	});

	place_gap_markings ();
	update_gap_markings ();
}

// --------------------------------------------------------------------------- place_gap_markings ()
// Places each marking at its stack at the current card size.

function place_gap_markings () {
	"use strict";

	gapMarkings.forEach (function (marking) {
		var style = marking.element.style;

		style.left = Math.round (marking.stack.hPosition * table.cardWidth) + 'px';
		style.top = Math.round (marking.stack.vPosition * table.cardHeight) + 'px';
		style.width = table.cardWidth + 'px';
		style.height = table.cardHeight + 'px';
	});
}

// ----------------------------------------------------------------------------- show_gap_marking ()
// Shows the rank and suit (see rankAndSuitGapTakes ()) in the marking, or with null hides it.

function show_gap_marking (marking, rankAndSuit) {
	"use strict";
	var suit;

	marking.shown = rankAndSuit;
	marking.element.style.display = rankAndSuit ? '' : 'none';
	if (!rankAndSuit) {
		return;
	}

	suit = rankAndSuit.suit;
	set_mask_image (marking.rankElement, 'images/rankGlyph' + rankAndSuit.rank + '.svg');
	if (suit === cardSuit.UNKNOWN) {
		marking.suitElement.style.display = 'none';
	} else {
		marking.suitElement.style.display = '';
		set_mask_image (marking.suitElement, 'images/' + suitGlyphForSuit[suit] + '.svg');
	}

	if ((suit === cardSuit.DIAMONDS) || (suit === cardSuit.HEARTS)) {
		marking.element.className = 'gap_marking red_suit';
	} else {
		marking.element.className = 'gap_marking black_suit';
	}
}

// ------------------------------------------------------------------------------- set_mask_image ()

function set_mask_image (element, src) {
	"use strict";
	element.style.webkitMaskImage = 'url(' + src + ')';
	element.style.maskImage = 'url(' + src + ')';
}

// -------------------------------------------------------------------------- update_gap_markings ()
// Marks every gap with the card it takes now. Only once the cards have landed: a marking appearing
// while its card is still on its way to its new place would draw the eye from the move.

function update_gap_markings () {
	"use strict";

	gapMarkings.forEach (function (marking) {
		show_gap_marking (marking, rankAndSuitGapTakes (marking.stack));
	});
}

// ------------------------------------------------------------------ clear_outdated_gap_markings ()
// As a move starts, hides the marking of any gap that no longer takes the card shown (the card to
// its left is leaving). The gap being filled keeps its marking until its card covers it.

function clear_outdated_gap_markings () {
	"use strict";

	gapMarkings.forEach (function (marking) {
		var takes = rankAndSuitGapTakes (marking.stack);

		if ((marking.shown) && (marking.stack.numberOfCards === 0) &&
				((!takes) || (takes.rank !== marking.shown.rank) || (takes.suit !== marking.shown.suit))) {
			show_gap_marking (marking, null);
		}
	});
}

// ------------------------------------------------------------------------------ removeDealtAces ()
// Takes the four Aces out of the grid to their pile, a moment after the deal so the player sees
// them go. Not a player move, and final: there is no earlier choice for Undo to return to.

function removeDealtAces () {
	"use strict";
	var acesStack = table.stackWithIdentifier ('ACES');
	var row;
	var column;
	var card;

	cardsMayBeMoving = true;
	table.beginMove ();
	for (row = 0; row < numberOfRows; row += 1) {
		for (column = 0; column < numberOfColumns; column += 1) {
			card = gridStacks[row][column].topCard ();
			if ((card) && (card.rank === 1)) {
				table.moveTopCardFromStackToStack (gridStacks[row][column], acesStack, true, false);
			}
		}
	}
	acesRemoved = true;
	evaulateUndoState ();
}

// ---------------------------------------------------------------------------- evaulateUndoState ()
// Undo is honest: it is disabled after a redeal (undoing it would let you shuffle again), as well
// as when there is nothing to undo.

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

// ---------------------------------------------------------------------- indicate_played_montana ()

function indicate_played_montana () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_MONTANA_PLAYED"));
	gamesPlayed += 1;
	localStorage.setItem ("KARDLAND0_MONTANA_PLAYED", gamesPlayed);
}

// ------------------------------------------------------------------------- indicate_won_montana ()

function indicate_won_montana () {
	var gamesWon = +(localStorage.getItem ("KARDLAND0_MONTANA_WON"));
	gamesWon += 1;
	localStorage.setItem ("KARDLAND0_MONTANA_WON", gamesWon);

	return gamesWon;
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_MONTANA_PLAYED"));
	var gamesWon = indicate_won_montana ();

	document.getElementById ('gameover_played').innerHTML = gamesPlayed;
	document.getElementById ('gameover_won').innerHTML = gamesWon;
	gameover_modal.open ();
}

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	cards_have_landed ();
}

// ---------------------------------------------------------------------------- cards_have_landed ()
// Whatever waits for the cards to be in place: called when the engine's animations are complete,
// and directly after a drop, a redeal or an Undo, which animate nothing.

function cards_have_landed () {
	cardsMayBeMoving = false;
	update_gap_markings ();

	// Undo is not available while cards are moving; now that they've stopped, it may be.
	evaulateUndoState ();

	if (gameOver) {
		// Only once: later animations (an Undo, say) must not count the win again.
		gameOver = false;
		setTimeout (displayGameOver, 750);
	}
}

// ------------------------------------------------------------------------------- evaluate_table ()
// After each of the player's moves: the game is won when every row runs 2 to King. (Only a card
// moved into place can finish a row, never a redeal, which leaves a gap after each row's run; so
// the win always waits for a card to land, in cards_have_landed ().)

function evaluate_table () {
	cardsMayBeMoving = true;
	clear_outdated_gap_markings ();
	evaulateUndoState ();
	if ((!gameWon) && (isGridFinished ())) {
		gameWon = true;
		gameOver = true;
	}
}

// ------------------------------------------------------------------------------- start_new_game ()

function start_new_game () {
	gameOver = false;
	clearTimeout (removeDealtAcesTimer);
	table.reset ();

	// Clear the cards from the DOM.
	var fieldNode = document.getElementById ('field');
	while (fieldNode.firstChild) {
		fieldNode.removeChild (fieldNode.firstChild);
	}

	begin_game ();
}

// ---------------------------------------------------------------------------- canAnyGapBeFilled ()
// Whether some gap can take some card (a 2 already in the first column not counting: see
// cardsForGap ()).

function canAnyGapBeFilled () {
	"use strict";
	var row;
	var column;

	for (row = 0; row < numberOfRows; row += 1) {
		for (column = 0; column < numberOfColumns; column += 1) {
			if ((gridStacks[row][column].numberOfCards === 0) && (cardsForGap (gridStacks[row][column]).length > 0)) {
				return true;
			}
		}
	}

	return false;
}

// ---------------------------------------------------------------------------------- noMovesLeft ()
// Whether the player has nothing left to do from here: the Aces are out, no redeal is left and no
// gap can be filled. Undo may still take moves back to try another way: see isGameStuck ().

function noMovesLeft () {
	"use strict";
	return ((acesRemoved) && (redealsLeft === 0) && (!canAnyGapBeFilled ()));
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
// back out of, the question says so, rather than suggesting there is still a move to find. (With
// a redeal left it isn't a dead end: the help says to redeal when the moves run out.)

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
		table.undo ();

		// Undo puts cards back without animating them.
		cards_have_landed ();
	}
	evaulateUndoState ();
}

// ------------------------------------------------------------------------ cardWidthForFieldSize ()
// The largest card width at which a layout this many card heights tall fits a field of this size,
// within the allowed range.

function cardWidthForFieldSize (width, height, heightInCards) {
	var widthToFitWidth = (width - fieldRightMargin) / layoutWidthInCards;
	var widthToFitHeight = (height / heightInCards) * 2.5 / 3.5;
	var cardWidth = Math.floor (Math.min (widthToFitWidth, widthToFitHeight));

	return Math.max (smallestCardWidth, Math.min (largestCardWidth, cardWidth));
}

// ------------------------------------------------------------------------- steady_window_height ()
// The window's height with the browser's own bars showing (see the same function in pyramid.js):
// the CSS unit svh, measured with a hidden element, or the window's current height without it.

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
// The field starts below the header's line of text, which wraps onto two or more lines in a
// narrow window (see the same function in pyramid.js).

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
// The cards are sized to fit both the field's width and the window's height. Thirteen columns make
// width the scarce thing in most windows. In a tall window the field takes the full width, but
// then the grid must end above the logo and buttons in the lower-left corner (a card under the
// buttons couldn't be clicked); the redeal stack and Aces, under the grid's right end, may go on
// down beside the corner. Otherwise the field moves right of the corner, whenever that costs the
// cards nothing, and gets the full height. In a window too narrow for the smallest cards the grid
// spills off the right edge either way: then the full width shows more of it, as long as the grid
// still ends above the corner.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldHeight;
	var cardWidthFullWidth;
	var cardWidthBesideButtons;
	var fieldLeft = fieldLeftFullWidth;
	var cardWidth;
	var spillsBesideButtons;
	var clearsCornerInFullWidth;

	place_field_below_header ();
	fieldHeight = steady_window_height () - fieldNode.offsetTop;
	cardWidthFullWidth = Math.min (cardWidthForFieldSize (pageWidth - fieldLeftFullWidth, fieldHeight - leftSidebarHeight, gridHeightInCards),
			cardWidthForFieldSize (pageWidth - fieldLeftFullWidth, fieldHeight, layoutHeightInCards));
	cardWidthBesideButtons = cardWidthForFieldSize (pageWidth - fieldLeftBesideButtons, fieldHeight, layoutHeightInCards);
	cardWidth = cardWidthFullWidth;

	spillsBesideButtons = (layoutWidthInCards * cardWidthBesideButtons > pageWidth - fieldLeftBesideButtons);
	clearsCornerInFullWidth = (gridHeightInCards * cardWidthFullWidth * 3.5 / 2.5 <= fieldHeight - leftSidebarHeight);

	if ((cardWidthBesideButtons >= cardWidthFullWidth) && (!((spillsBesideButtons) && (clearsCornerInFullWidth)))) {
		fieldLeft = fieldLeftBesideButtons;
		cardWidth = cardWidthBesideButtons;
	}

	fieldNode.style.left = fieldLeft + 'px';
	fieldWidth = fieldNode.offsetWidth;

	table.setCardWidth (cardWidth);
	place_gap_markings ();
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
	acesRemoved = false;
	redealsLeft = redealsAllowed;
	update_redeal_placeholder ();

	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the grid.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		add_gap_markings ();
		evaulateUndoState ();

		// Take out the Aces, after a moment to see where they were.
		removeDealtAcesTimer = setTimeout (removeDealtAces, 1000);
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Layout the Montana stacks, then size them for the window.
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

	// Assign callback functions to enforce Montana logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
