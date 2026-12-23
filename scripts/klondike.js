// =================================================================================================
// Klondike
// =================================================================================================

// Two games share this file: Klondike (three cards dealt at a time) and Klondike (easy), one card at
// a time. The easy game's page also loads klondikeeasy.js, which changes the settings below.

// --------------------------------------------------- klondike_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN):
// Klondike has its own.

function klondike_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/KlondikeCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (klondike_card_image_path_for_rank_and_suit);
autoPutAwayCards = [];
fieldWidth = 0;
gameOver = false;
gameWon = false;
playerHasNotYetMoved = true;

// The settings klondikeeasy.js changes: how many cards the stock deals at a time, and the name the
// game's stats are kept under (see stats.js).
cardsToDeal = 3;
klondikeStatsName = 'KLONDIKE';

// The smallest and largest card widths the table may use (see size_the_card_table ()), and the room
// kept clear right of the last column, matching the field's margin on the left. Across the full width
// of a phone held upright the cards may grow larger, until the columns reach from edge to edge.
var smallestCardWidth = 48;
var largestCardWidth = 111;
var largestCardWidthFullWidth = 132;
var fieldRightMargin = 16;

// The layout in card widths and card heights. Columns are 1.08 card widths apart. The top row starts
// a little way down: the engine draws a pile half a pixel taller for each card in it, and the stock's
// twenty-four rise 12 pixels.
var horizontalSpacing = 1.08;
var topRowVPosition = 0.1;
var columnVSpread = 0.25;
var columnVSpreadFaceDown = 0.15;

// Room left below the longest column, in card heights, so a squeezed column doesn't touch the
// bottom of the window.
var columnBottomMargin = 0.1;

// The longest column there can be, in card heights: six turned-down cards under a whole suit's worth
// (King to Ace), squeezed as tight as the engine allows (fiftytwo.SQUEEZED_SPREAD_..._MINIMUM). The
// cards are sized so it fits. Columns spread out whenever there's room (see
// set_column_maximum_extents ()).
var columnHeightInCards = 1.0 +
		(6 * columnVSpreadFaceDown * fiftytwo.SQUEEZED_SPREAD_FACE_DOWN_MINIMUM) +
		(12 * columnVSpread * fiftytwo.SQUEEZED_SPREAD_FACE_UP_MINIMUM);

// In the side arrangement, the room between the last column and the block of piles, in card widths
// (wider than the gap between columns, so the piles don't read as more columns), and the spacing of
// the block's three rows, in card heights.
var sidePilesGap = 0.2;
var sidePilesVSpacing = 1.05;

// The two arrangements (see arrangeTable ()): their size in card widths and card heights, and where
// the columns start. In the top row, the stock, waste and foundations are over the columns. In the
// side arrangement they are a block, two wide and three high, to the right of the columns, which
// start at the top: for a short, wide window (a phone on its side), where height is scarce.
var topRowArrangement = {
	widthInCards: (6 * horizontalSpacing) + 1.0,
	heightInCards: topRowVPosition + 1.15 + columnHeightInCards + columnBottomMargin,
	columnVPosition: topRowVPosition + 1.15
};
var sideArrangement = {
	widthInCards: (6 * horizontalSpacing) + 1.0 + sidePilesGap + horizontalSpacing + 1.0,
	heightInCards: Math.max (topRowVPosition + columnHeightInCards + columnBottomMargin,
			topRowVPosition + (2 * sidePilesVSpacing) + 1.0 + 0.05),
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
// The stacks are created once; arrangeTable () places them for the arrangement in use.

function layoutTable () {
	"use strict";
	var i;

	table.addNewStack ('STOCK', 'STOCK', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/klondikeRedealPlaceholder.svg').setClickableWhenEmpty (true);
	table.addNewStack ('WASTE', 'WASTE', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/klondikeWastePlaceholder.svg');
	table.addNewStack ('DIAMONDS', 'FOUNDATION', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/diamondFoundationPlaceholder.svg');
	table.addNewStack ('CLUBS', 'FOUNDATION', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/clubFoundationPlaceholder.svg');
	table.addNewStack ('HEARTS', 'FOUNDATION', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/heartFoundationPlaceholder.svg');
	table.addNewStack ('SPADES', 'FOUNDATION', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/spadeFoundationPlaceholder.svg');

	for (i = 0; i < 7; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', 0.0, 0.0, 0.0, columnVSpread).setPlaceholderImage ('images/kingFoundationPlaceholder.svg').setVSpreadFaceDown (columnVSpreadFaceDown);
	}

	arrangeTable ();
}

// --------------------------------------------------------------------------------- arrangeTable ()
// Places the stacks for the current arrangement. In the top row: the stock and waste over the first
// two columns, the foundations over the last four. In the side arrangement, right of the last column:
// the stock and waste, and under them the foundations, two by two.
//
// A stack's position is a public property the engine reads whenever it lays the stack out; the
// stacks are laid out again by set_column_maximum_extents (), which follows this on every resize.

function arrangeTable () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var isSide = (arrangement === sideArrangement);
	var pilesHPosition = isSide ? ((6 * horizontalSpacing) + 1.0 + sidePilesGap) : 0.0;
	var i;

	stockStack.hPosition = pilesHPosition;
	stockStack.vPosition = topRowVPosition;
	wasteStack.hPosition = pilesHPosition + horizontalSpacing;
	wasteStack.vPosition = topRowVPosition;

	for (i = 0; i < foundationStacks.length; i += 1) {
		if (isSide) {
			foundationStacks[i].hPosition = pilesHPosition + ((i % 2) * horizontalSpacing);
			foundationStacks[i].vPosition = topRowVPosition + ((1 + Math.floor (i / 2)) * sidePilesVSpacing);
		} else {
			foundationStacks[i].hPosition = (3 + i) * horizontalSpacing;
			foundationStacks[i].vPosition = topRowVPosition;
		}
	}

	for (i = 0; i < columnStacks.length; i += 1) {
		columnStacks[i].hPosition = i * horizontalSpacing;
		columnStacks[i].vPosition = arrangement.columnVPosition;
	}

	// The piles stand where the game's label is, so klondike.css hides it.
	document.getElementById ('content').className = isSide ? 'side_arrangement' : '';
}

// ------------------------------------------------------------------------------ dealInitialHand ()

function dealInitialHand (cards) {
	"use strict";
	var i;
	var n;
	var column;
	var card;

	// Deal out the cards to the tableau in the familiar solitaire pattern.
	for (i = 0; i < 7; i++) {
		for (n = i; n < 7; n++) {
			column = n + 1;
			card = cards.shift ();

			// Only the top card in each column is face up.
			card.setFaceUp (i === n);
			table.dealCardToStack (card, table.stackWithIdentifier ('COL' + column.toString ()));
		}
	}

	// Deal the remaining cards face down to the stock pile.
	for (i = 0; i < 24; i++) {
		card = cards.shift ();
		card.setFaceUp (false);
		table.dealCardToStack (card, table.stackWithIdentifier ('STOCK'));
	}
}

// --------------------------------------------------------------------------- wasCardAutoPutAway ()

function wasCardAutoPutAway (card) {
	var putAway = false;

	for (var i = 0, count = autoPutAwayCards.length; i < count; i += 1) {
		if (autoPutAwayCards [i] === card) {
			putAway = true;
			break;
		}
	}

	return putAway;
}

// ------------------------------------------------------------------- indicateCardWasAutoPutAway ()

function indicateCardWasAutoPutAway (card) {
	if (!wasCardAutoPutAway (card)) {
		autoPutAwayCards.push (card);
	}
}

// ------------------------------------------------------------------------------ cardsAreOrdered ()

function cardsAreOrdered (stack, startingAtIndex) {
	var cardTesting = stack.cardAtIndex (startingAtIndex);
	var followingCard;
	var ordered = true;

	for (var i = startingAtIndex + 1, cardCount = stack.numberOfCards; i < cardCount; i += 1) {
		// The card following cardTesting.
		followingCard = stack.cardAtIndex (i);

		// The card rank must increase exactly by one.
		if (cardTesting.rank !== followingCard.rank + 1) {
			ordered = false;
			break;
		}

		// Can't drag if the color sequence of the stack do not alternate.
		if (cardTesting.compareColorWithCard (followingCard) !== cardColorComparison.OPPOSITE) {
			ordered = false;
			break;
		}

		// This will be the card to test for in the next pass through the loop.
		cardTesting = followingCard;
	}

	return ordered;
}

// ------------------------------------------------------------------------- canDragCardFromStack ()

function canDragCardFromStack (card, stack) {
	"use strict";
	var canDrag = false;

	if (card.faceUp) {
		canDrag = true;
	}

	return canDrag;
}

// ------------------------------------------------------------------ foundationAndCardSuitsMatch ()

function foundationAndCardSuitsMatch (stack, card) {
	"use strict";
	return (((stack.identifier === 'DIAMONDS') && (card.suit === cardSuit.DIAMONDS)) || 
	((stack.identifier === 'CLUBS') && (card.suit === cardSuit.CLUBS)) || 
	((stack.identifier === 'HEARTS') && (card.suit === cardSuit.HEARTS)) || 
	((stack.identifier === 'SPADES') && (card.suit === cardSuit.SPADES)));
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var canDrag = false;
	var topDestCard;
	var bottomSrcCard;

	// What is the top card on the stack the player is dragging to?
	topDestCard = destStack.topCard ();

	// What is the bottom card on the stack the player is dragging?
	bottomSrcCard = stack.cardAtIndex (0);

	// Do we have a top card (if not, we're dragging to an empty stack)?
	if (topDestCard) {
		// If there is a card (the destination stack is not empty).
		// Handle the case when the destination stack is the foundation.
		if (destStack.role === 'FOUNDATION') {
			// The card being dragged must be one rank higher than 
			// the top card on the foundation, and match its suit.
			if ((bottomSrcCard.rank === (topDestCard.rank + 1)) && 
					(bottomSrcCard.suit === topDestCard.suit) && 
					(stack.numberOfCards === 1)) {
				canDrag = true;
			}
		} else if (destStack.role === 'TABLEAU') {
			// If the stack is the tableau, the rank of the card being
			// dragged must be one smaller and opposite in color.
			canDrag = (((bottomSrcCard.rank + 1) == topDestCard.rank) && 
					(bottomSrcCard.compareColorWithCard (topDestCard) === cardColorComparison.OPPOSITE));
		}
	} else {
		// Empty stack. Allow an ace only on foundations, only a
		// King may be placed on empty tableua columns.
		if (destStack.role === 'FOUNDATION') {
			// Foundation - since no card on foundation, card must be an Ace.
			if ((bottomSrcCard.rank === 1) && (stack.numberOfCards === 1) && 
					(foundationAndCardSuitsMatch (destStack, bottomSrcCard))) {
				canDrag = true;
			}
		} else {
			// Tableau - since no card on tableau, only a King allowed
			// (unless a restricted drag).
			canDrag = bottomSrcCard.rank === 13;
		}
	}

	return canDrag;
}

// ------------------------------------------------------------------ foundationShouldTakeCardAll ()

function foundationShouldTakeCardAll (card, table) {
	"use strict";
	var stackToPutAwayTo = null;
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var topCard;

	// Walk the foundations looking for a match.
	for (var i = 0, count = foundationStacks.length; i < count; i += 1) {
		// Top card of foundation.
		topCard = foundationStacks[i].topCard ();

		if (!topCard) {
			// Foundation is empty (no top card). Only an Ace may be placed.
			if ((card.suit === i) && (card.rank === 1)) {
				stackToPutAwayTo = foundationStacks[i];
				break;
			}
		} else if ((card.suit === topCard.suit) && (card.rank === (topCard.rank + 1))) {
			// Put away any card that it is legal to put away.
			stackToPutAwayTo = foundationStacks[i];
			break;
		}
	}

	return stackToPutAwayTo;
}

// ---------------------------------------------------------------- foundationShouldTakeCardSmart ()

function foundationShouldTakeCardSmart (card, table) {
	"use strict";
	var stackToPutAwayTo = null;
	var lowestRedFoundationRank = 13;
	var lowestBlackFoundationRank = 13;
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var count = foundationStacks.length;
	var i;
	var stack;
	var topCard;

	// Walk foundations finding the lowest black ranking card and lowest red ranking cards.
	for (i = 0; i < count; i += 1) {
		// Foundation stack.
		stack = foundationStacks[i];

		// Top card of foundation.
		topCard = stack.topCard ();

		// Compare.
		if (!topCard) {
			// If no card on foundation, this becomes (zero) the lowest card of the given color.
			if ((stack.identifier === 'DIAMONDS') || (stack.identifier === 'HEARTS')) {
				lowestRedFoundationRank = 0;
			} else {
				lowestBlackFoundationRank = 0;
			}
		} else {
			if ((((stack.identifier === 'DIAMONDS') || (stack.identifier === 'HEARTS'))) && 
					(topCard.rank < lowestRedFoundationRank)) {
				lowestRedFoundationRank = topCard.rank;
			} else if ((((stack.identifier === 'CLUBS') || (stack.identifier === 'SPADES'))) && 
					(topCard.rank < lowestBlackFoundationRank)) {
				lowestBlackFoundationRank = topCard.rank;
			}
		}
	}

	// Walk the foundations looking for a match.
	for (i = 0; i < count; i += 1) {
		// Foundation stack.
		stack = foundationStacks[i];

		// Top card of foundation.
		topCard = stack.topCard ();

		// Compare.
		if (!topCard) {
			// Foundation is empty (no top card). Only an Ace may be placed.
			if ((card.rank === 1) && (foundationAndCardSuitsMatch (stack, card))) {
				stackToPutAwayTo = stack;
				break;
			}
		} else if ((card.suit === topCard.suit) && (card.rank === (topCard.rank + 1))) {
			// First pass: card must ranked one greater than the top card of 
			// the foundation correspoding to card's suit.
			// Second pass: two's are always put up (Microsoft way).
			if (card.rank <= 2) {
				stackToPutAwayTo = stack;
			}

			// Third pass: put up if both opposite color foundations are built up to
			// within one of the card's rank: every card of the other color it could hold
			// is already up (also Microsoft way). A looser fourth pass (NETCell way) once
			// put cards up that might still be needed; double-click and auto put-away now
			// make only moves that can't cost the player the game.
			if (((card.suit === cardSuit.DIAMONDS) || (card.suit === cardSuit.HEARTS)) && 
					(card.rank <= (lowestBlackFoundationRank + 1))) {
				stackToPutAwayTo = stack;
			} else if (((card.suit === cardSuit.CLUBS) || (card.suit === cardSuit.SPADES)) && 
					(card.rank <= (lowestRedFoundationRank + 1))) {
				stackToPutAwayTo = stack;
			}
		}
	}

	return stackToPutAwayTo;
}

// ----------------------------------------------------------------- determineIfCardsCanBePutAway ()

function determineIfCardsCanBePutAway (table) {
	"use strict";
	var didPutAwayCard;
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var i;
	var count;
	var stack;
	var topCard;
	var destinationStack;
	var card;

	do {
		// Indicate no card found at this point.
		didPutAwayCard = false;

		// Walk the tableaus, examining the top cards of eack stack.
		count = columnStacks.length;
		for (i = 0; i < count; i += 1) {
			// Column stack.
			stack = columnStacks[i];

			// Card that is on top of stack.
			topCard = stack.topCard ();
			if (!topCard) {
				continue;
			}

			// If card was worried back (or Undone) the player doesn't want us moving the card.
			if (wasCardAutoPutAway (topCard)) {
				continue;
			}

			// Determine if top card of tableau has a foundation it should be put-away to.
			destinationStack = foundationShouldTakeCardSmart (topCard, table);
			if (destinationStack) {
				// Move the card from the tableau stack to the foundation stack.
				table.moveTopCardFromStackToStack (stack, destinationStack, true);
				indicateCardWasAutoPutAway (topCard);
				didPutAwayCard = true;

				// Flip card beneath. (Final: no taking back a move once you've seen what it uncovered.)
				card = stack.topCard();
				if ((card) && (!card.faceUp)) {
					table.flipTopCard (stack, true, false);
				}
			}
		}

		// Examine the waste stack..
		if ((cardsToDeal === 1) || (table.stackWithIdentifier ('STOCK').numberOfCards === 0)) {
			topCard = wasteStack.topCard ();
			if ((topCard) && (!wasCardAutoPutAway (topCard))) {
				// Determine if top card of tableau has a foundation it should be put-away to.
				destinationStack = foundationShouldTakeCardSmart (topCard, table);
				if (destinationStack) {
					// Move the card from the waste stack to the foundation stack.
					table.moveTopCardFromStackToStack (wasteStack, destinationStack, true);
					indicateCardWasAutoPutAway (topCard);
					didPutAwayCard = true;
				}
			}
		}
	} while (didPutAwayCard);
}

// -------------------------------------------------------------------------- flipCardsIfPossible ()

function flipCardsIfPossible (table) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var count = columnStacks.length;
	var i;
	var card;

	for (i = 0; i < count; i += 1) {
		card = columnStacks[i].topCard();
		if ((card) && (!card.faceUp)) {
			// Final: no taking back a move once you've seen what it uncovered.
			table.flipTopCard (columnStacks[i], true, false);
		}
	}
}

// ---------------------------------------------------------------------------- evaulateUndoState ()

// Undo is honest: it is disabled after a move that dealt from the stock or turned over a card 
// (undoing it would let you peek), as well as when there is nothing to undo.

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

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_klondike ();
	}
}

// ---------------------------------------------------------------------------- cardDragCompleted ()

function cardDragCompleted (table, dragged) {
	"use strict";
	var dropFinishedGame;

	if (dragged) {
		playerMadeAMove ();

		flipCardsIfPossible (table);

		// The last card can be the player's to drop: one brought down from a foundation isn't put up
		// again for them. No other card is left to fly then, so the win is shown from here.
		dropFinishedGame = evaluate_if_game_over ();
		evaluate_table ();
		if (dropFinishedGame) {
			show_win_if_game_over ();
		}
	}
}

// ---------------------------------------------------------------------------- cardDoubleClicked ()

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var destinationStack = null;
	var cardMoved = false;
	var i;
	var count;
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var topCard;
	var emptyTableauStack = null;

	// Only double-clicks on top card are allowed.
	if (stackContaining.topCard () !== card) {
		return;
	}

	// Nor on a face-down card: clicking quickly through the stock must not play a card from it.
	if (!card.faceUp) {
		return;
	}

	// Disallow double-clicking the foundation (card will just get put up again).
	if (stackContaining.role === 'FOUNDATION') {
		return;
	}

	// Check first to see if card can be put up in the foundation.
	destinationStack = foundationShouldTakeCardSmart (card, table);
	if (destinationStack) {
		table.moveTopCardFromStackToStack (stackContaining, destinationStack, true);
		cardMoved = true;
	}

	if (!cardMoved) {
		// Walk the tableaus, examining the top cards of eack stack.
		count = columnStacks.length;
		for (i = 0; i < count; i += 1) {
			// Column stack.
			destinationStack = columnStacks[i];

			// Card that is on top of stack.
			topCard = destinationStack.topCard ();
			if (!topCard) {
				// Note empty tableau column, we may use it later.
				if (!emptyTableauStack) {
					emptyTableauStack = destinationStack;
				}
				continue;
			}

			// Test if the top card is of the opposite color and if 
			// the rank is one larger than the card double-clicked on.
			if ((card.compareColorWithCard (topCard) === cardColorComparison.OPPOSITE) && 
					(topCard.rank === (card.rank + 1))) {
				table.moveTopCardFromStackToStack (stackContaining, destinationStack, true);
				cardMoved = true;
				break;
			}
		}
	}

	if (!cardMoved) {
		// We make a special case for Kings: if we have an empty tableau, move it.
		if ((card.rank === 13) && (emptyTableauStack)) {
			table.moveTopCardFromStackToStack (stackContaining, emptyTableauStack, true);
			cardMoved = true;
		}
	}

	// Finally, at this point let's relax the "Smart" guidance and 
	// see if the Foundation will accomodate the card after all.
	if (!cardMoved) {
		destinationStack = foundationShouldTakeCardAll (card, table);
		if (destinationStack) {
			table.moveTopCardFromStackToStack (stackContaining, destinationStack, true);
			cardMoved = true;
		}
	}

	if (cardMoved) {
		playerMadeAMove ();

		flipCardsIfPossible (table);
		evaluate_table ();
	}
}

// ---------------------------------------------------------------------------------- cardClicked ()

function cardClicked (card, stackContaining) {
	"use strict";

	// Clicking the stock deals to the waste (or, when the stock is empty, turns the waste over).
	if (stackContaining.identifier === 'STOCK') {
		deal_button_click ();
	}
}

// --------------------------------------------------------------------- indicate_played_klondike ()

function indicate_played_klondike () {
	count_game_begun (klondikeStatsName);
}

// ------------------------------------------------------------------------ indicate_won_klondike ()

function indicate_won_klondike () {
	return count_game_won (klondikeStatsName);
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	// Load and store games played and won from local storage.
	var gamesPlayed = +(localStorage.getItem ('KARDLAND0_' + klondikeStatsName + '_PLAYED'));
	if (gamesPlayed === null) {
		gamesPlayed = 0;
	}

	var gamesWon = indicate_won_klondike ();

	document.getElementById ('gameover_played').innerHTML = gamesPlayed;
	document.getElementById ('gameover_won').innerHTML = gamesWon;
	document.getElementById ('gameover_modal').style.display = "block";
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

function evaluate_if_game_over () {
	var foundationStacks = table.stacksWithRole ('FOUNDATION');
	var i;
	var count = foundationStacks.length;
	var gameOver = true;

	// Walk all the foundations and count the cards on the stack. Anything less than 13 means
	// we are not done yet.
	for (i = 0; i < count; i += 1) {
		if (foundationStacks[i].numberOfCards < 13) {
			gameOver = false;
			break;
		}
	}

	return gameOver;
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

	begin_game (null);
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
	// The table will undo any move; only allow honest ones.
	if (table.canUndo ()) {
		table.undo ();
	}
	evaulateUndoState ();
}

// ---------------------------------------------------------------------------- deal_button_click ()

function deal_button_click () {
	var dealStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var count;
	var cards;

	// See if there are any cards to deal.
	if (dealStack.numberOfCards === 0) {
		count = wasteStack.numberOfCards;
		do {
			table.moveTopCardFromStackToStackAndFlip (wasteStack, dealStack, false);
			count = count - 1;
		} while (count > 0);
	} else {
		count = dealStack.numberOfCards;
		if (count > cardsToDeal) {
			count = cardsToDeal;
		}

		do {
			// Final: no taking back a deal once you've seen the cards.
			table.moveTopCardFromStackToStackAndFlip (dealStack, wasteStack, true, false);
			count = count - 1;
		} while (count > 0);
	}

	// Dealing from the stock is a move.
	playerMadeAMove ();
	evaluate_table ();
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
// pixels down (the field's top in klondike.css) while the line fits on one line, but in a narrow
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

// ----------------------------------------------------------------------------- scale_the_corner ()
// The page has no viewport <meta> tag, so a phone lays it out about 980 pixels wide and shrinks it to
// fit the screen: to well under half size when held upright, much less on its side. There the logo
// and buttons in the corner are enlarged to make up for it, up to twice their size. Only in the
// full-width arrangement: beside the columns a larger corner would cost the cards room.
//
// How much the page is shrunk is its width against the screen's (upright, the shorter side of the
// screen; some browsers report the screen's sides swapped when turned, others never do). A desktop
// window is no wider than its screen, so nothing changes there.

var largestCornerScale = 2;

function scale_the_corner (isFullWidth, pageWidth) {
	"use strict";
	var scale = 1;

	if (isFullWidth) {
		scale = pageWidth / Math.min (window.screen.width, window.screen.height);
		scale = Math.max (1, Math.min (largestCornerScale, scale));
	}

	document.getElementById ('content').style.setProperty ('--corner-scale', scale);
}

// -------------------------------------------------------------------------- size_the_card_table ()
// The cards are sized to fit both the field's width and the window's height. In a tall window (a
// phone held upright) width is short, so the field takes the full width and the left columns share
// the lower-left corner with the logo and buttons. Otherwise the field moves right of the corner,
// whenever that costs the cards nothing, and every column gets the full height (as in Yukon and
// Cobweb). In a short, wide window (a phone on its side) the stock, waste and foundations move to
// the right of the columns, for larger cards.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var pageWidth = document.getElementById ("content").offsetWidth;
	var fieldLeft = fieldLeftBesideButtons;
	var fieldHeight;
	var cardWidthFullWidth;
	var cardWidth;
	var cardWidthSide;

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
	scale_the_corner (fieldLeft === fieldLeftFullWidth, pageWidth);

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

// ------------------------------------------------------------------------------- evaluate_table ()

function evaluate_table () {
	determineIfCardsCanBePutAway (table);
	evaulateUndoState ();
	gameOver = evaluate_if_game_over ();
	if (gameOver) {
		gameWon = true;
	}
}

// ----------------------------------------------------------------------------------- begin_game ()

function begin_game (dealNumber) {
	playerHasNotYetMoved = true;
	gameWon = false;

	// Create deck of cards, shuffle them.
	var deck = table.newDeck (false);
	table.shuffle (deck, dealNumber);

	// Deal all the cards out to the tableau (columns).
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		setTimeout (evaluate_table, 1000);
	});
}

// -------------------------------------------------------------------------------- window.onload ()

window.onload = function () {
	// Layout the Klondike table, then size it for the window.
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

	// Prepare the modal windows.
	gameover_modal = prepare_modal_window ('gameover_modal', 'gameover_close');
	newgame_modal = prepare_modal_window ('newgame_modal', 'newgame_close');

	// Assign callback functions to enforce Klondike logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game (null);
}
