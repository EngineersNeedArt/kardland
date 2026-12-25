// =================================================================================================
// Yukon
// =================================================================================================
// Klondike's cousin with no stock: one deck dealt to seven columns, turned-down cards under all but
// the first, five face-up cards over each (one in the first column). Foundations build up by suit
// from the Ace; columns build down in alternating colors, and any face-up card may be moved with
// every card on it, in order or not. Only a King (with its cards) may go to an empty column.
// Turning up a card is final for Undo. Built on Baker's Dozen's pattern (from Cobweb: cards sized
// to fit the window, logo and buttons in the lower-left corner, columns squeezed to fit).


// ------------------------------------------------------ yukon_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN).

function yukon_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/YukonCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (yukon_card_image_path_for_rank_and_suit);
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// Cards put up for the player (by auto put-away), or brought down by the player (worried back):
// either way not put up again for them. A card taken back down by Undo stays down too.
autoPutAwayCards = [];

// The card the player picked up from a foundation, if any (see cardDragCompleted ()).
var cardPickedUpFromFoundation = null;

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
var horizontalSpacing = 1.08;
var topRowVPosition = 0.06;
var columnVSpread = 0.25;
var columnVSpreadFaceDown = 0.12;

// Room left below the longest column, in card heights, so a squeezed column doesn't touch the
// bottom of the window.
var columnBottomMargin = 0.1;

// The longest column the cards are sized for, in card heights: the seventh, with its six turned-down
// cards, and a whole suit's worth (King to Ace) over them when squeezed as tight as the engine allows
// (fiftytwo.SQUEEZED_SPREAD_..._MINIMUM). Columns spread out whenever there's room (see
// set_column_maximum_extents ()), and a longer one runs on below.
var columnHeightInCards = 1.0 +
		(6 * columnVSpreadFaceDown * fiftytwo.SQUEEZED_SPREAD_FACE_DOWN_MINIMUM) +
		(12 * columnVSpread * fiftytwo.SQUEEZED_SPREAD_FACE_UP_MINIMUM);

// In the side arrangement, the room between the last column and the foundations, in card widths
// (wider than the gap between columns, so they don't read as more columns), and the spacing of the
// foundations' two rows, in card heights.
var sidePilesGap = 0.2;
var sidePilesVSpacing = 1.05;

// The two arrangements (see arrangeTable ()): their size in card widths and card heights, and where
// the columns start. In the top row, the foundations are over the columns. In the side arrangement
// they are to the right of the columns, two by two, and the columns start at the top: for a short,
// wide window (a phone on its side), where height is scarce.
var topRowArrangement = {
	widthInCards: (6 * horizontalSpacing) + 1.0,
	heightInCards: topRowVPosition + 1.15 + columnHeightInCards + columnBottomMargin,
	columnVPosition: topRowVPosition + 1.15
};
var sideArrangement = {
	widthInCards: (6 * horizontalSpacing) + 1.0 + sidePilesGap + horizontalSpacing + 1.0,
	heightInCards: topRowVPosition + columnHeightInCards + columnBottomMargin,
	columnVPosition: topRowVPosition
};
var arrangement = topRowArrangement;

// The side arrangement is used only when its cards come out this many times larger than the top
// row's, so a desktop window keeps the familiar top row unless it is very short.
var sideArrangementCardWidthGain = 1.15;

// Where the field may start: at the window's left edge, with the columns over the logo and buttons
// in the lower-left corner, or just right of that corner (see size_the_card_table ()).
var fieldLeftFullWidth = 16;
var fieldLeftBesideButtons = 160;

// ---------------------------------------------------------------------------------- layoutTable ()
// The stacks are created once; arrangeTable () places them for the arrangement in use. There is no
// stock.

function layoutTable () {
	"use strict";
	var suit;
	var i;

	for (suit = 1; suit <= 4; suit += 1) {
		table.addNewStack (suitNameForSuit[suit], 'FOUNDATION', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage (foundationPlaceholderForSuit[suit]);
	}

	for (i = 0; i < 7; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', 0.0, 0.0, 0.0, columnVSpread).setPlaceholderImage ('images/yukonColumnPlaceholder.svg').setVSpreadFaceDown (columnVSpreadFaceDown);
	}

	arrangeTable ();
}

// --------------------------------------------------------------------------------- arrangeTable ()
// Places the stacks for the current arrangement. In the top row: the four foundations, centered over
// the seven columns (half a column off the columns' grid, since seven less four is odd, as Baker's
// Dozen does it). In the side arrangement: the foundations two by two, right of the last column.
//
// A stack's position is a public property the engine reads whenever it lays the stack out; the
// stacks are laid out again by set_column_maximum_extents (), which follows this on every resize.

function arrangeTable () {
	"use strict";
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var i;

	for (i = 0; i < foundationStacks.length; i += 1) {
		if (arrangement === sideArrangement) {
			foundationStacks[i].hPosition = (6 * horizontalSpacing) + 1.0 + sidePilesGap + ((i % 2) * horizontalSpacing);
			foundationStacks[i].vPosition = topRowVPosition + (Math.floor (i / 2) * sidePilesVSpacing);
		} else {
			foundationStacks[i].hPosition = (1.5 + i) * horizontalSpacing;
			foundationStacks[i].vPosition = topRowVPosition;
		}
	}

	for (i = 0; i < columnStacks.length; i += 1) {
		columnStacks[i].hPosition = i * horizontalSpacing;
		columnStacks[i].vPosition = arrangement.columnVPosition;
	}
}

// ------------------------------------------------------------------------------ dealInitialHand ()
// The first column gets a single card, face up. Each column after it gets one more turned-down
// card than the one before (one to six), then five cards face up: 1 + 21 + 30 = 52.

function dealInitialHand (cards) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var column;
	var card;
	var i;

	for (column = 0; column < 7; column += 1) {
		for (i = 0; i < column; i += 1) {
			table.dealCardToStack (cards.shift (), columnStacks[column]);
		}
		for (i = 0; i < ((column === 0) ? 1 : 5); i += 1) {
			card = cards.shift ();
			card.setFaceUp (true);
			table.dealCardToStack (card, columnStacks[column]);
		}
	}
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// In the tableau a card may go on a card one rank higher of the other color.

function canBuildOnCard (card, onCard) {
	"use strict";
	return ((onCard.faceUp) && (onCard.rank === card.rank + 1) &&
			(card.compareColorWithCard (onCard) === cardColorComparison.OPPOSITE));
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
// left in the tableau could still need it to build on. Only a card of the other color one rank
// lower can go on it, so it is safe once both foundations of the other color hold that rank. Aces
// are always safe (nothing goes on an Ace). Klondike also puts every 2 up at once, but in Yukon an
// Ace may have cards on it, and the player may want to move it, with them, onto a 2.

function foundationShouldTakeCardSmart (card) {
	"use strict";
	var stack = foundationCanTakeCard (card);
	var isRed = ((card.suit === cardSuit.DIAMONDS) || (card.suit === cardSuit.HEARTS));
	var otherColorSuits = isRed ? [cardSuit.CLUBS, cardSuit.SPADES] : [cardSuit.DIAMONDS, cardSuit.HEARTS];
	var i;

	if ((!stack) || (card.rank === 1)) {
		return stack;
	}

	for (i = 0; i < otherColorSuits.length; i += 1) {
		if (table.stackWithIdentifier (suitNameForSuit[otherColorSuits[i]]).numberOfCards < card.rank - 1) {
			return null;
		}
	}

	return stack;
}

// --------------------------------------------------------------------------- wasCardAutoPutAway ()

function wasCardAutoPutAway (card) {
	"use strict";
	return (autoPutAwayCards.indexOf (card) >= 0);
}

// ------------------------------------------------------------------- indicateCardWasAutoPutAway ()

function indicateCardWasAutoPutAway (card) {
	"use strict";
	if (!wasCardAutoPutAway (card)) {
		autoPutAwayCards.push (card);
	}
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// Any face-up card in a column may be picked up, with every card on it. From a foundation, its top
// card (worrying back).

function canDragCardFromStack (card, stack) {
	"use strict";
	cardPickedUpFromFoundation = null;

	if (!card.faceUp) {
		return false;
	}

	if (stack.role === 'FOUNDATION') {
		if (stack.topCard () === card) {
			cardPickedUpFromFoundation = card;
			return true;
		}
		return false;
	}

	return (stack.role === 'TABLEAU');
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()
// A single card onto its foundation. Onto a column, the card picked up (the bottom of those
// dragged) must fit the column's top card; an empty column takes only a King.

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var card = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();

	if (destStack.role === 'FOUNDATION') {
		return ((stack.numberOfCards === 1) && (foundationCanTakeCard (card) === destStack));
	}

	if (destStack.role === 'TABLEAU') {
		if (topDestCard) {
			return canBuildOnCard (card, topDestCard);
		}
		return (card.rank === 13);
	}

	return false;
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

// ----------------------------------------------------------------- determineIfCardsCanBePutAway ()
// Puts up every column top card that is safe to put up (see foundationShouldTakeCardSmart ()),
// turning up the card it uncovers, and looking again after each, since one card put up can make
// another safe. A card the player brought back down (worried back, or with Undo) is left where they
// put it.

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
			if ((topCard) && (topCard.faceUp) && (!wasCardAutoPutAway (topCard))) {
				destinationStack = foundationShouldTakeCardSmart (topCard);
				if (destinationStack) {
					table.moveTopCardFromStackToStack (columnStacks[i], destinationStack, true);
					indicateCardWasAutoPutAway (topCard);
					turnUpUncoveredCards ();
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
		indicate_played_yukon ();
	}
}

// ---------------------------------------------------------------------------- cardDragCompleted ()
// A card worried back (dragged down off a foundation) is left where the player put it: it is marked
// as if it had already been put away for them, so it isn't put up again.

function cardDragCompleted (table, dragged) {
	"use strict";
	var dropFinishedGame;

	if (dragged) {
		if ((cardPickedUpFromFoundation) &&
				(table.stackWithIdentifier (suitNameForSuit[cardPickedUpFromFoundation.suit]).indexOfCard (cardPickedUpFromFoundation) < 0)) {
			indicateCardWasAutoPutAway (cardPickedUpFromFoundation);
		}

		playerMadeAMove ();

		// The last card can be the player's to drop: one brought down from a foundation isn't put up
		// again for them. No other card is left to fly then, so the win is shown from here.
		dropFinishedGame = evaluate_if_game_over ();
		evaluate_table ();
		if (dropFinishedGame) {
			show_win_if_game_over ();
		}
	}

	cardPickedUpFromFoundation = null;
}

// ---------------------------------------------------------------------------- cardDoubleClicked ()
// Sends a column's top card somewhere good: up to its foundation when that is safe, else onto
// another column's card it fits, else (a King not already at the bottom of its column) to an empty
// column, else up to its foundation anyway. Only the top card: the engine moves several cards at
// once only for a drag.

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var destinationStack = null;
	var emptyColumn = null;
	var topCard;
	var i;

	if ((stackContaining.role !== 'TABLEAU') || (stackContaining.topCard () !== card)) {
		return;
	}

	destinationStack = foundationShouldTakeCardSmart (card);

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
// Undo is honest: it is disabled after a move that turned up a card (undoing it would let you peek),
// as well as when there is nothing to undo.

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

// ------------------------------------------------------------------------ indicate_played_yukon ()

function indicate_played_yukon () {
	count_game_begun ('YUKON');
}

// --------------------------------------------------------------------------- indicate_won_yukon ()

function indicate_won_yukon () {
	return count_game_won ('YUKON');
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_YUKON_PLAYED"));
	var gamesWon = indicate_won_yukon ();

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
// Called once the cards are in place: when the engine's animations are complete, and by
// cardDragCompleted () when the player's drop finished the game, since a drop animates nothing.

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
	turnUpUncoveredCards ();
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
	// The table will undo any move; it is up to us to only allow honest ones.
	if (table.canUndo ()) {
		table.undo ();
	}
	evaulateUndoState ();
}

// ------------------------------------------------------------------------ cardWidthForFieldSize ()
// The largest card width at which an arrangement fits a field of this size, from smallestCardWidth
// to 'largestWidth'.

function cardWidthForFieldSize (cardArrangement, width, height, largestWidth) {
	var widthToFitWidth = (width - fieldRightMargin) / cardArrangement.widthInCards;
	var widthToFitHeight = (height / cardArrangement.heightInCards) * 2.5 / 3.5;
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
// pixels down (the field's top in yukon.css) while the line fits on one line, but in a narrow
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
// whenever that costs the cards nothing, and every column gets the full height (as in Cobweb). In a
// short, wide window (a phone on its side) the foundations move to the right of the columns, for
// larger cards.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldLeft = fieldLeftBesideButtons;
	var fieldHeight;
	var cardWidthFullWidth;
	var cardWidth;
	var cardWidthSide;

	set_phone_scale_for_page_size (pageWidth, steady_window_height ());
	place_field_below_header ();
	fieldHeight = steady_window_height () - fieldNode.offsetTop;
	arrangement = topRowArrangement;
	cardWidthFullWidth = cardWidthForFieldSize (topRowArrangement, pageWidth - fieldLeftFullWidth, fieldHeight, largestCardWidth);
	cardWidth = cardWidthForFieldSize (topRowArrangement, pageWidth - fieldLeftBesideButtons, fieldHeight, largestCardWidth);

	if (cardWidth < cardWidthFullWidth) {
		// Only now may the cards pass the usual limit: allowed to when choosing, they would pull the
		// field over the corner in a desktop window too.
		fieldLeft = fieldLeftFullWidth;
		cardWidth = cardWidthForFieldSize (topRowArrangement, pageWidth - fieldLeftFullWidth, fieldHeight, largestCardWidthFullWidth);
	}

	cardWidthSide = cardWidthForFieldSize (sideArrangement, pageWidth - fieldLeftBesideButtons, fieldHeight, largestCardWidth);
	if (cardWidthSide >= cardWidth * sideArrangementCardWidthGain) {
		arrangement = sideArrangement;
		fieldLeft = fieldLeftBesideButtons;
		cardWidth = cardWidthSide;
	}

	fieldNode.style.left = fieldLeft + 'px';
	fieldWidth = fieldNode.offsetWidth;

	// Before the columns are given their room: some of them stop at the buttons.
	scale_the_corner (fieldLeft === fieldLeftFullWidth);

	arrangeTable ();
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
		extent = (fieldHeight / cardHeight) - arrangement.columnVPosition - columnBottomMargin;
		columnLeft = fieldBounds.left + (columnStacks[i].hPosition * cardWidth);
		if (columnLeft < buttonsRight) {
			extent = ((newButtonBounds.top - fieldBounds.top) / cardHeight) + 0.5 - arrangement.columnVPosition;
		}
		columnStacks[i].setMaximumVExtent (extent);
	}

	// The foundations have no maximum, but are laid out again the same way, to their new places (the
	// arrangement can change without the cards changing size).
	for (i = 0; i < table.stacks.length; i += 1) {
		if (table.stacks[i].role !== 'TABLEAU') {
			table.stacks[i].setMaximumVExtent (0);
		}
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
	autoPutAwayCards = [];
	cardPickedUpFromFoundation = null;

	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the tableau.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		evaulateUndoState ();

		// Put up any Aces the deal left on top, after a moment to see them.
		setTimeout (evaluate_table, 1000);
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Layout the Yukon stacks, then size them for the window.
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

	// Assign callback functions to enforce Yukon logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
