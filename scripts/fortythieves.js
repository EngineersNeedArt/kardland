// =================================================================================================
// Forty Thieves
// =================================================================================================


// ----------------------------------------------- fortythieves_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg); both decks use the same faces. The back is asked for as rank 0 of no
// suit (cardSuit.UNKNOWN): Forty Thieves has its own.

function fortythieves_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/FortyThievesCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (fortythieves_card_image_path_for_rank_and_suit);
autoPutAwayCards = [];
fieldWidth = 0;
gameOver = false;
playerHasNotYetMoved = true;

// The card the player picked up from a foundation, if any (see cardDragCompleted ()).
var cardPickedUpFromFoundation = null;

// Foundation stack identifiers begin with the suit's name (indexed by card suit, cardSuit.DIAMONDS
// 1 ... SPADES 4) and end in 1 or 2: two foundations for each suit.
var suitNameForSuit = ['', 'DIAMONDS', 'CLUBS', 'HEARTS', 'SPADES'];
var foundationPlaceholderForSuit = ['', 'images/diamondFoundationPlaceholder.svg',
		'images/clubFoundationPlaceholder.svg', 'images/heartFoundationPlaceholder.svg',
		'images/spadeFoundationPlaceholder.svg'];

// Card widths the table may use, smallest first (see size_the_card_table ()).
var cardWidthsAvailable = [64, 72, 86, 100, 111];

// The layout in card widths and card heights, for sizing: ten columns 1.15 card widths apart, and
// below the top row a column of thirteen cards (a full suit, King to Ace, fits without crowding).
// The top row starts a little way down: the engine draws a pile half a pixel taller for each card
// in it, and a full stock of sixty-four would otherwise rise 32 pixels into the header.
var horizontalSpacing = 1.15;
var topRowVPosition = 0.22;
var columnVPosition = topRowVPosition + 1.15;
var columnVSpread = 0.25;
var layoutWidthInCards = (9 * horizontalSpacing) + 1.0;
var layoutHeightInCards = columnVPosition + 1.0 + (12 * columnVSpread);

// The pen drawn around the stock and waste (see add_stock_and_waste_pen ()).
var stockAndWastePenElement = null;

// ---------------------------------------------------------------------------------- layoutTable ()
// Top row: stock and waste on the left, then the eight foundations (diamonds, clubs, hearts,
// spades, twice), so the row lines up with the ten tableau columns below it. A pen drawn around the
// stock and waste keeps the waste from reading as one more foundation.

function layoutTable () {
	"use strict";
	var i;
	var suit;
	var hPos;

	table.addNewStack ('STOCK', 'STOCK', 0.0, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/fortyThievesStockPlaceholder.svg');
	table.addNewStack ('WASTE', 'WASTE', horizontalSpacing, topRowVPosition, 0.0, 0.0).setPlaceholderImage ('images/fortyThievesWastePlaceholder.svg');

	for (i = 0; i < 8; i += 1) {
		suit = (i % 4) + 1;
		hPos = (i + 2) * horizontalSpacing;
		table.addNewStack (suitNameForSuit[suit] + ((i < 4) ? '1' : '2'), 'FOUNDATION', hPos, topRowVPosition, 0.0, 0.0).setPlaceholderImage (foundationPlaceholderForSuit[suit]);
	}

	for (i = 0; i < 10; i += 1) {
		table.addNewStack ('COL' + (i + 1), 'TABLEAU', i * horizontalSpacing, columnVPosition, 0.0, columnVSpread).setPlaceholderImage ('images/fortyThievesColumnPlaceholder.svg');
	}
}

// ------------------------------------------------------------------------------ dealInitialHand ()

function dealInitialHand (cards) {
	"use strict";
	var row;
	var column;
	var card;

	// Four rows of ten, face up: the forty thieves.
	for (row = 0; row < 4; row += 1) {
		for (column = 1; column <= 10; column += 1) {
			card = cards.shift ();
			card.setFaceUp (true);
			table.dealCardToStack (card, table.stackWithIdentifier ('COL' + column));
		}
	}

	// The remaining sixty-four cards face down to the stock.
	while (cards.length > 0) {
		card = cards.shift ();
		card.setFaceUp (false);
		table.dealCardToStack (card, table.stackWithIdentifier ('STOCK'));
	}
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// Tableau columns build down by suit.

function canBuildOnCard (card, onCard) {
	"use strict";
	return ((card.suit === onCard.suit) && (onCard.rank === card.rank + 1));
}

// ------------------------------------------------------------------------------ cardsAreOrdered ()

function cardsAreOrdered (stack, startingAtIndex) {
	"use strict";
	var i;

	for (i = startingAtIndex + 1; i < stack.numberOfCards; i += 1) {
		if (!canBuildOnCard (stack.cardAtIndex (i), stack.cardAtIndex (i - 1))) {
			return false;
		}
	}

	return true;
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

// ------------------------------------------------------------- numberOfEmptyColumnsExceptStacks ()
// Empty tableau columns, not counting 'exceptStack1' or 'exceptStack2' (either may be null).

function numberOfEmptyColumnsExceptStacks (exceptStack1, exceptStack2) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var count = 0;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		if ((columnStacks[i].numberOfCards === 0) && (columnStacks[i] !== exceptStack1) &&
				(columnStacks[i] !== exceptStack2)) {
			count += 1;
		}
	}

	return count;
}

// --------------------------------------------------------- numberOfCardsMovableWithEmptyColumns ()
// The rules move one card at a time; dragging an ordered run is a short cut for moving it through
// the empty columns. Each empty column doubles the run that can be moved: 1 card with none, 2 with
// one, 4 with two, and so on.

function numberOfCardsMovableWithEmptyColumns (emptyColumns) {
	"use strict";
	return Math.pow (2, emptyColumns);
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// The top card of the waste, of a foundation (worrying back) or of a column may be picked up. From a
// column the player may also pick up an ordered run, as long as the empty columns could carry it.
// Moved to an empty column the run has one column fewer to pass through, which
// canDropStackFromStackOnStack () checks once the destination is known.

function canDragCardFromStack (card, stack) {
	"use strict";
	var cardIndex;

	cardPickedUpFromFoundation = null;

	if ((!card.faceUp) || (stack.role === 'STOCK')) {
		return false;
	}

	if (stack.topCard () === card) {
		if (stack.role === 'FOUNDATION') {
			cardPickedUpFromFoundation = card;
		}
		return true;
	}

	if (stack.role !== 'TABLEAU') {
		return false;
	}

	cardIndex = stack.indexOfCard (card);
	return ((cardsAreOrdered (stack, cardIndex)) &&
			(stack.numberOfCards - cardIndex <=
			numberOfCardsMovableWithEmptyColumns (numberOfEmptyColumnsExceptStacks (stack, null))));
}

// --------------------------------------------------------------------------- foundationsForSuit ()

function foundationsForSuit (suit) {
	"use strict";
	return [table.stackWithIdentifier (suitNameForSuit[suit] + '1'),
			table.stackWithIdentifier (suitNameForSuit[suit] + '2')];
}

// ------------------------------------------------------------------------ foundationCanTakeCard ()
// A foundation of the card's suit that the card is the next one up on, otherwise null. When both
// could take it (two empty foundations for an Ace, say) the first is returned.

function foundationCanTakeCard (card) {
	"use strict";
	var foundations = foundationsForSuit (card.suit);
	var i;

	for (i = 0; i < foundations.length; i += 1) {
		if (foundations[i].numberOfCards === card.rank - 1) {
			return foundations[i];
		}
	}

	return null;
}

// ----------------------------------------------------------------- canDropStackFromStackOnStack ()

function canDropStackFromStackOnStack (stack, srcStack, destStack) {
	"use strict";
	var bottomSrcCard = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();
	var emptyColumns;

	if (destStack.role === 'FOUNDATION') {
		// One card at a time, onto a foundation of its suit that is one rank below it.
		return ((stack.numberOfCards === 1) && 
				(suitNameForSuit[bottomSrcCard.suit] === destStack.identifier.slice (0, -1)) &&
				(destStack.numberOfCards === bottomSrcCard.rank - 1));
	}

	if (destStack.role !== 'TABLEAU') {
		return false;
	}

	if ((topDestCard) && (!canBuildOnCard (bottomSrcCard, topDestCard))) {
		return false;
	}

	// Any card may go to an empty column. The source column (empty now, while its cards are dragged)
	// and an empty destination can't hold cards along the way.
	emptyColumns = numberOfEmptyColumnsExceptStacks (srcStack, destStack);
	return (stack.numberOfCards <= numberOfCardsMovableWithEmptyColumns (emptyColumns));
}

// ---------------------------------------------------------------- foundationShouldTakeCardSmart ()
// Only safe moves are made for the player. Forty Thieves builds by suit, so in the tableau a card
// can only ever hold the card one rank lower of its own suit; the other color doesn't matter (the
// rule the one-deck games use). Of those two lower cards, one is already on the foundation this card
// goes to. The other is no longer needed in the tableau once the other foundation of the suit is
// built to within two ranks of this card: then that card can go straight up instead. Aces and twos
// are always safe.

function foundationShouldTakeCardSmart (card) {
	"use strict";
	var stack = foundationCanTakeCard (card);
	var foundations;
	var otherFoundation;

	if (!stack) {
		return null;
	}

	if (card.rank <= 2) {
		return stack;
	}

	foundations = foundationsForSuit (card.suit);
	otherFoundation = (foundations[0] === stack) ? foundations[1] : foundations[0];
	if (otherFoundation.numberOfCards >= card.rank - 2) {
		return stack;
	}

	return null;
}

// ----------------------------------------------------------------------------- putAwayFromStack ()

function putAwayFromStack (stack) {
	"use strict";
	var card = stack.topCard ();
	var destinationStack;

	// A card the player brought back down (worried back, or with Undo) is left where they put it.
	if ((!card) || (!card.faceUp) || (wasCardAutoPutAway (card))) {
		return false;
	}

	destinationStack = foundationShouldTakeCardSmart (card);
	if (!destinationStack) {
		return false;
	}

	table.moveTopCardFromStackToStack (stack, destinationStack, true);
	indicateCardWasAutoPutAway (card);

	return true;
}

// ----------------------------------------------------------------- determineIfCardsCanBePutAway ()
// Puts cards up from the waste and the tableau. Unlike Klondike and Canfield, the waste is put away
// from even while there is stock to deal: the stock is dealt one card at a time and only once, so
// holding a waste card back never lets the player reach a different card later.
//
// The waste comes first: when a card there and one in a column could both go up (the second of two
// 2s of a suit, say, after the first ace), the waste's goes. So after each card put up the search
// starts over at the waste, whose new top card may now go up too. The waste can only be dug out
// from the top and grows deeper with every deal, while a card in a column can still be reached by
// moving the cards on it.

function determineIfCardsCanBePutAway () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var putAwayCard;
	var i;
	
	do {
		putAwayCard = putAwayFromStack (table.stackWithIdentifier ('WASTE'));
		
		for (i = 0; (i < columnStacks.length) && (!putAwayCard); i += 1) {
			putAwayCard = putAwayFromStack (columnStacks[i]);
		}
	} while (putAwayCard);
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_fortythieves ();
	}
}

// ---------------------------------------------------------------------------- cardDragCompleted ()
// A card worried back (dragged down off a foundation) is left where the player put it: it is marked
// as if it had already been put away for them, so it isn't put up again.

function cardDragCompleted (table, dragged) {
	"use strict";
	var dropFinishedGame;
	var foundationsHoldingCard;

	if (dragged) {
		if (cardPickedUpFromFoundation) {
			foundationsHoldingCard = table.stacksWithRole ('FOUNDATION').filter (function (foundation) {
				return (foundation.indexOfCard (cardPickedUpFromFoundation) >= 0);
			});
			if (foundationsHoldingCard.length === 0) {
				indicateCardWasAutoPutAway (cardPickedUpFromFoundation);
			}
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
// Sends the card somewhere good: up to its foundation when that is safe, else onto a column of its
// suit one rank higher, else up to its foundation anyway. It is never sent to an empty column: an
// empty column is too valuable to fill without the player choosing to.

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var destinationStack = null;
	var topCard;
	var i;

	if ((stackContaining.topCard () !== card) || (!card.faceUp) ||
			(stackContaining.role === 'FOUNDATION') || (stackContaining.role === 'STOCK')) {
		return;
	}

	destinationStack = foundationShouldTakeCardSmart (card);

	if (!destinationStack) {
		for (i = 0; i < columnStacks.length; i += 1) {
			topCard = columnStacks[i].topCard ();
			if ((columnStacks[i] !== stackContaining) && (topCard) && (canBuildOnCard (card, topCard))) {
				destinationStack = columnStacks[i];
				break;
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

// ---------------------------------------------------------------------------------- cardClicked ()

function cardClicked (card, stackContaining) {
	"use strict";

	if (stackContaining.identifier === 'STOCK') {
		deal_from_stock ();
	}
}

// ------------------------------------------------------------------------------ deal_from_stock ()
// One card at a time, and only once through the stock: there is no redeal.

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');

	if (stockStack.numberOfCards === 0) {
		return;
	}

	// Final: no taking back a deal once you've seen the card.
	table.moveTopCardFromStackToStackAndFlip (stockStack, table.stackWithIdentifier ('WASTE'), true, false);
	playerMadeAMove ();
	evaluate_table ();
}

// ---------------------------------------------------------------------------- evaulateUndoState ()
// Undo is honest: it is disabled after a deal from the stock (undoing it would let you peek at the
// next card), as well as when there is nothing to undo.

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

// ----------------------------------------------------------------- indicate_played_fortythieves ()

function indicate_played_fortythieves () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_FORTYTHIEVES_PLAYED"));
	gamesPlayed += 1;
	localStorage.setItem ("KARDLAND0_FORTYTHIEVES_PLAYED", gamesPlayed);
}

// -------------------------------------------------------------------- indicate_won_fortythieves ()

function indicate_won_fortythieves () {
	var gamesWon = +(localStorage.getItem ("KARDLAND0_FORTYTHIEVES_WON"));
	gamesWon += 1;
	localStorage.setItem ("KARDLAND0_FORTYTHIEVES_WON", gamesWon);

	return gamesWon;
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_FORTYTHIEVES_PLAYED"));
	var gamesWon = indicate_won_fortythieves ();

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
}

// ---------------------------------------------------------------------- add_stock_and_waste_pen ()
// A rounded rectangle drawn on the field around the stock and waste, so the waste doesn't read as
// one more foundation (the top row is evenly spaced, lining up with the columns). It goes first in
// the field, like Canfield's markings, so the cards draw over it. Called for each new game (the
// field is emptied). Its look is in fortythieves.css; its size and place in
// update_stock_and_waste_pen ().

function add_stock_and_waste_pen () {
	"use strict";
	var fieldNode = document.getElementById ('field');
	
	stockAndWastePenElement = document.createElement ('div');
	stockAndWastePenElement.id = 'stock_and_waste_pen';
	fieldNode.insertBefore (stockAndWastePenElement, fieldNode.firstChild);
	update_stock_and_waste_pen ();
}

// ------------------------------------------------------------------- update_stock_and_waste_pen ()
// Sizes the pen to the current card size: it stands the same little way out from a single card on
// every side (in proportion to the card, since the gap to the first foundation is only 0.15 card
// widths). A tall pile simply rises over its top edge, as a real one would over a mat on the table.
// Its corners follow the cards' (3 mm on a 63 mm card).

function update_stock_and_waste_pen () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var cardWidth = table.cardWidth;
	var cardHeight = table.cardHeight;
	var outset = Math.round (cardWidth * 0.06);
	var left;
	var top;
	var right;
	var bottom;
	var style;
	
	if (!stockAndWastePenElement) {
		return;
	}
	
	left = Math.round (stockStack.hPosition * cardWidth) - outset;
	right = Math.round (wasteStack.hPosition * cardWidth) + cardWidth + outset;
	top = Math.round (stockStack.vPosition * cardHeight) - outset;
	bottom = Math.round (stockStack.vPosition * cardHeight) + cardHeight + outset;
	
	style = stockAndWastePenElement.style;
	style.left = left + 'px';
	style.top = top + 'px';
	style.width = (right - left) + 'px';
	style.height = (bottom - top) + 'px';
	style.borderRadius = Math.round ((cardWidth * 3 / 63) + outset) + 'px';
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

function new_button_click () {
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

// -------------------------------------------------------------------------- size_the_card_table ()
// Ten columns make the widest table in Kardland, and the columns grow long, so the card size is
// chosen to fit both the field's width and the window's height: the largest available width whose
// layout fits both, else the smallest.

function size_the_card_table () {
	var fieldNode = document.getElementById ("field");
	var fieldHeight = window.innerHeight - fieldNode.offsetTop;
	var cardWidth = cardWidthsAvailable[0];
	var width;
	var i;

	fieldWidth = fieldNode.offsetWidth;

	for (i = 0; i < cardWidthsAvailable.length; i += 1) {
		width = cardWidthsAvailable[i];
		if ((width * layoutWidthInCards <= fieldWidth) &&
				(Math.round (width * 3.5 / 2.5) * layoutHeightInCards <= fieldHeight)) {
			cardWidth = width;
		}
	}

	table.setCardWidth (cardWidth);
	update_stock_and_waste_pen ();
}

// ---------------------------------------------------------------------------- size_the_basement ()

function size_the_basement () {
	basement = document.getElementById ("basement");
	basement.style.top = window.innerHeight + 'px';
}

// ------------------------------------------------------------------------------- window_resized ()

function window_resized () {
	size_the_card_table ();
	size_the_basement ();
}

// ----------------------------------------------------------------------------------- begin_game ()

function begin_game () {
	playerHasNotYetMoved = true;
	autoPutAwayCards = [];

	// Two decks, shuffled together.
	var deck = table.newDeck (false).concat (table.newDeck (false));
	table.shuffle (deck);

	// Deal the tableau and the stock.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		add_stock_and_waste_pen ();
		setTimeout (evaluate_table, 1000);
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

	// Layout the Forty Thieves stacks.
	layoutTable ();

	// Assign callback functions to enforce Forty Thieves logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDropStackFromStackOnStack = canDropStackFromStackOnStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
