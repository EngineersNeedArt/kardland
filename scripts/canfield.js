// =================================================================================================
// Canfield
// =================================================================================================


// Create global table.
table = new fiftytwo.Table ('cards');
fieldWidth = 0;
gameOver = false;
playerHasNotYetMoved = true;
cardsToDeal = 3;
baseRank = 0;

// Names for the base rank label in the sidebar (index is card rank).
var rankNames = ['', 'Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
		'Jack', 'Queen', 'King'];

// Foundation stack identifiers indexed by card suit (cardSuit.DIAMONDS 1 ... SPADES 4).
var foundationForSuit = ['', 'DIAMONDS', 'CLUBS', 'HEARTS', 'SPADES'];

// ---------------------------------------------------------------------------------- layoutTable ()
// Top row: stock and waste on the left, the four foundations on the right. Second row: the reserve
// below the stock, the four tableau columns below the foundations (so each column sits under a
// foundation, as in the traditional layout).

function layoutTable () {
	"use strict";

	// Create stacks.
	table.addNewStack ('STOCK', 'STOCK', 0.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/klondikeRedealPlaceholder.svg').setClickableWhenEmpty (true);
	table.addNewStack ('WASTE', 'WASTE', 1.2, 0.0, 0.0, 0.0).setPlaceholderImage ('images/klondikeWastePlaceholder.svg');
	table.addNewStack ('DIAMONDS', 'FOUNDATION', 3.6, 0.0, 0.0, 0.0).setPlaceholderImage ('images/diamondFoundationPlaceholder.svg');
	table.addNewStack ('CLUBS', 'FOUNDATION', 4.8, 0.0, 0.0, 0.0).setPlaceholderImage ('images/clubFoundationPlaceholder.svg');
	table.addNewStack ('HEARTS', 'FOUNDATION', 6.0, 0.0, 0.0, 0.0).setPlaceholderImage ('images/heartFoundationPlaceholder.svg');
	table.addNewStack ('SPADES', 'FOUNDATION', 7.2, 0.0, 0.0, 0.0).setPlaceholderImage ('images/spadeFoundationPlaceholder.svg');
	
	// The reserve is fanned a little so the player can see how many cards are left in it.
	table.addNewStack ('RESERVE', 'RESERVE', 0.0, 1.12, 0.0, 0.05).setVSpreadFaceDown (0.05).setPlaceholderImage ('images/klondikeWastePlaceholder.svg');
	
	table.addNewStack ('COL1', 'TABLEAU', 3.6, 1.12, 0.0, 0.25);
	table.addNewStack ('COL2', 'TABLEAU', 4.8, 1.12, 0.0, 0.25);
	table.addNewStack ('COL3', 'TABLEAU', 6.0, 1.12, 0.0, 0.25);
	table.addNewStack ('COL4', 'TABLEAU', 7.2, 1.12, 0.0, 0.25);
}

// ------------------------------------------------------------------------------ dealInitialHand ()

function dealInitialHand (cards) {
	"use strict";
	var i;
	var card;

	// Thirteen cards to the reserve, only the top one face up.
	for (i = 0; i < 13; i++) {
		card = cards.shift ();
		card.setFaceUp (i === 12);
		table.dealCardToStack (card, table.stackWithIdentifier ('RESERVE'));
	}

	// The next card starts its suit's foundation and sets the base rank for the whole game.
	card = cards.shift ();
	card.setFaceUp (true);
	baseRank = card.rank;
	table.dealCardToStack (card, table.stackWithIdentifier (foundationForSuit[card.suit]));

	// One card face up to each tableau column.
	for (i = 1; i <= 4; i++) {
		card = cards.shift ();
		card.setFaceUp (true);
		table.dealCardToStack (card, table.stackWithIdentifier ('COL' + i.toString ()));
	}

	// The remaining thirty-four cards face down to the stock.
	while (cards.length > 0) {
		card = cards.shift ();
		card.setFaceUp (false);
		table.dealCardToStack (card, table.stackWithIdentifier ('STOCK'));
	}
}

// ------------------------------------------------------------------------- canDragCardFromStack ()

function canDragCardFromStack (card, stack) {
	"use strict";
	// TODO: Canfield rules. Until then nothing can be picked up, so the layout can be judged
	// without the engine's allow-everything default scrambling the deal.
	return false;
}

// ---------------------------------------------------------------------------------- cardClicked ()

function cardClicked (card, stackContaining) {
	"use strict";

	// Clicking the stock deals to the waste (or, when the stock is empty, turns the waste over).
	if (stackContaining.identifier === 'STOCK') {
		deal_from_stock ();
	}
}

// ------------------------------------------------------------------------------ deal_from_stock ()

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var count;

	if (stockStack.numberOfCards === 0) {
		// Turn the waste back over to form the stock. Nothing new is revealed, so this can be
		// undone.
		count = wasteStack.numberOfCards;
		while (count > 0) {
			table.moveTopCardFromStackToStackAndFlip (wasteStack, stockStack, false);
			count = count - 1;
		}
	} else {
		count = Math.min (stockStack.numberOfCards, cardsToDeal);
		while (count > 0) {
			// Final: no taking back a deal once you've seen the cards.
			table.moveTopCardFromStackToStackAndFlip (stockStack, wasteStack, true, false);
			count = count - 1;
		}
	}

	evaulateUndoState ();
}

// ---------------------------------------------------------------------------- evaulateUndoState ()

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

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	// Undo is not available while cards are moving; now that they've stopped, it may be.
	evaulateUndoState ();
}

// ---------------------------------------------------------------------------- display_base_rank ()

function display_base_rank () {
	document.getElementById ('base_rank').innerHTML = 'Base rank: ' + rankNames[baseRank];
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
// The layout is 8.2 card widths across (as in Klondike), so the same card sizes fit.

function size_the_card_table () {
	fieldWidth = document.getElementById ("field").offsetWidth;
	if (fieldWidth < 880) {
		table.setCardWidth (72);
	} else if (fieldWidth < 960) {
		table.setCardWidth (86);
	} else {
		table.setCardWidth (100);
	}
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

	// Create deck of cards, shuffle them.
	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the reserve, foundation base card, tableau and stock.
	dealInitialHand (deck);
	display_base_rank ();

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

	// Layout the Canfield stacks.
	layoutTable ();

	// Assign callback functions to enforce Canfield logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
