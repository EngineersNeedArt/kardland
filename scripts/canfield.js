// =================================================================================================
// Canfield
// =================================================================================================


// --------------------------------------------------- canfield_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN):
// Canfield has its own.

function canfield_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";
	
	if (suit === cardSuit.UNKNOWN) {
		return 'images/CanfieldCardBack.svg';
	}
	
	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (canfield_card_image_path_for_rank_and_suit);
autoPutAwayCards = [];
fieldWidth = 0;
gameOver = false;
playerHasNotYetMoved = true;
cardsToDeal = 3;
baseRank = 0;

// Foundation stack identifiers indexed by card suit (cardSuit.DIAMONDS 1 ... SPADES 4).
var foundationForSuit = ['', 'DIAMONDS', 'CLUBS', 'HEARTS', 'SPADES'];

// Suit glyph artwork indexed by card suit, for the foundation markings.
var suitGlyphForSuit = ['', 'diamondGlyph', 'clubGlyph', 'heartGlyph', 'spadeGlyph'];

// The markings drawn under the stock, waste, reserve and foundations: {stack, element}. See
// add_stack_markings ().
var stackMarkings = [];

// The purse: Richard Canfield sold the deck for $50 and paid $5 for each card put up. Each game
// starts over at -$50 (no running tally). See update_purse ().
var purseCostOfDeck = 50;
var pursePaidPerCard = 5;
var purseElement = null;

// ---------------------------------------------------------------------------------- layoutTable ()
// Top row: stock and waste on the left, the four foundations on the right. Second row: the reserve
// below the stock, the four tableau columns below the foundations (so each column sits under a
// foundation, as in the traditional layout).

function layoutTable () {
	"use strict";

	// Create stacks. None has a placeholder image: Canfield draws its own markings for empty
	// stacks (the foundations show the base rank and suit), see add_stack_markings ().
	table.addNewStack ('STOCK', 'STOCK', 0.0, 0.0, 0.0, 0.0).setClickableWhenEmpty (true);
	table.addNewStack ('WASTE', 'WASTE', 1.2, 0.0, 0.0, 0.0);
	
	table.addNewStack ('DIAMONDS', 'FOUNDATION', 3.6, 0.0, 0.0, 0.0);
	table.addNewStack ('CLUBS', 'FOUNDATION', 4.8, 0.0, 0.0, 0.0);
	table.addNewStack ('HEARTS', 'FOUNDATION', 6.0, 0.0, 0.0, 0.0);
	table.addNewStack ('SPADES', 'FOUNDATION', 7.2, 0.0, 0.0, 0.0);
	
	// The reserve is fanned a little so the player can see how many cards are left in it.
	table.addNewStack ('RESERVE', 'RESERVE', 0.0, 1.12, 0.0, 0.05).setVSpreadFaceDown (0.05);
	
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

// --------------------------------------------------------------------------------- relativeRank ()
// A card's rank counted from the base rank: the base card is 1, the card after it 2, ... and the
// card just below the base rank 13. Foundations build up in this order, wrapping King to Ace.

function relativeRank (card) {
	"use strict";
	return ((card.rank - baseRank + 13) % 13) + 1;
}

// ------------------------------------------------------------------------------- canBuildOnCard ()
// Tableau columns build down in alternating colors, turning the corner from Ace to King.

function canBuildOnCard (card, onCard) {
	"use strict";
	return ((card.compareColorWithCard (onCard) === cardColorComparison.OPPOSITE) && 
			(onCard.rank === (card.rank % 13) + 1));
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

// ------------------------------------------------------------------------- canDragCardFromStack ()
// The top card of the waste, the reserve or a tableau column may be picked up. From a column the
// player may also pick up the whole column, but never part of one (the classic Canfield rule).
// Cards on the foundations stay there: Canfield was a gambling game, paid by the card put up, and
// it's hard to imagine the house letting a player take one back ("worrying back").

function canDragCardFromStack (card, stack) {
	"use strict";
	
	if ((!card.faceUp) || (stack.role === 'STOCK') || (stack.role === 'FOUNDATION')) {
		return false;
	}
	
	if (stack.topCard () === card) {
		return true;
	}
	
	return ((stack.role === 'TABLEAU') && (stack.indexOfCard (card) === 0) && 
			(cardsAreOrdered (stack, 0)));
}

// ------------------------------------------------------------------------ foundationCanTakeCard ()
// The foundation for the card's suit, if the card is the next one up on it, otherwise null. An
// empty foundation takes only the card of the base rank.

function foundationCanTakeCard (card) {
	"use strict";
	var stack = table.stackWithIdentifier (foundationForSuit[card.suit]);
	
	if (relativeRank (card) === stack.numberOfCards + 1) {
		return stack;
	}
	
	return null;
}

// ----------------------------------------------------------------- canDragStackFromStackToStack ()

function canDragStackFromStackToStack (stack, srcStack, destStack) {
	"use strict";
	var bottomSrcCard = stack.cardAtIndex (0);
	var topDestCard = destStack.topCard ();
	
	if (destStack.role === 'FOUNDATION') {
		return ((stack.numberOfCards === 1) && (foundationCanTakeCard (bottomSrcCard) === destStack));
	}
	
	if (destStack.role === 'TABLEAU') {
		if (topDestCard) {
			return canBuildOnCard (bottomSrcCard, topDestCard);
		}
		
		// An empty column is refilled from the reserve; only once the reserve is used up may the
		// player fill one, and then with a card from the waste.
		return ((srcStack.role === 'WASTE') && 
				(table.stackWithIdentifier ('RESERVE').numberOfCards === 0));
	}
	
	return false;
}

// ---------------------------------------------------------------- foundationShouldTakeCardSmart ()
// Like FreeCell's and Klondike's: put a card up only when the cards of the other color it might
// still be needed to hold are already well along. Ranks are counted from the base rank, which is
// simply how many cards each foundation holds.

function foundationShouldTakeCardSmart (card) {
	"use strict";
	var stack = foundationCanTakeCard (card);
	var rank = relativeRank (card);
	var red = (card.suit === cardSuit.DIAMONDS) || (card.suit === cardSuit.HEARTS);
	var diamonds = table.stackWithIdentifier ('DIAMONDS').numberOfCards;
	var clubs = table.stackWithIdentifier ('CLUBS').numberOfCards;
	var hearts = table.stackWithIdentifier ('HEARTS').numberOfCards;
	var spades = table.stackWithIdentifier ('SPADES').numberOfCards;
	var lowestOtherColor = red ? Math.min (clubs, spades) : Math.min (diamonds, hearts);
	var sameColorOtherSuit;
	
	if (!stack) {
		return null;
	}
	
	// The first two cards up are always safe to put away.
	if (rank <= 2) {
		return stack;
	}
	
	// Both foundations of the other color are built to within one of this card.
	if (rank <= lowestOtherColor + 1) {
		return stack;
	}
	
	// Within two of the other color, and within three of its same-color partner suit.
	if (card.suit === cardSuit.DIAMONDS) {
		sameColorOtherSuit = hearts;
	} else if (card.suit === cardSuit.HEARTS) {
		sameColorOtherSuit = diamonds;
	} else if (card.suit === cardSuit.CLUBS) {
		sameColorOtherSuit = spades;
	} else {
		sameColorOtherSuit = clubs;
	}
	if ((rank <= lowestOtherColor + 2) && (rank <= sameColorOtherSuit + 3)) {
		return stack;
	}
	
	return null;
}

// -------------------------------------------------------------------------- flipReserveIfNeeded ()
// Final: turning up the next reserve card shows the player something new.

function flipReserveIfNeeded () {
	"use strict";
	var reserveStack = table.stackWithIdentifier ('RESERVE');
	var card = reserveStack.topCard ();
	
	if ((card) && (!card.faceUp)) {
		table.flipTopCard (reserveStack, true, false);
	}
}

// -------------------------------------------------------------------------- fillGapsFromReserve ()
// An empty tableau column must be filled at once with the top card of the reserve.

function fillGapsFromReserve () {
	"use strict";
	var reserveStack = table.stackWithIdentifier ('RESERVE');
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var filled = false;
	var i;
	
	for (i = 0; i < columnStacks.length; i += 1) {
		if ((columnStacks[i].numberOfCards === 0) && (reserveStack.numberOfCards > 0)) {
			flipReserveIfNeeded ();
			table.moveTopCardFromStackToStack (reserveStack, columnStacks[i], true);
			flipReserveIfNeeded ();
			filled = true;
		}
	}
	
	return filled;
}

// ----------------------------------------------------------------------------- putAwayFromStack ()

function putAwayFromStack (stack) {
	"use strict";
	var card = stack.topCard ();
	var destinationStack;
	
	// A card the player brought back down with Undo is left where they put it.
	if ((!card) || (!card.faceUp) || (wasCardAutoPutAway (card))) {
		return false;
	}
	
	destinationStack = foundationShouldTakeCardSmart (card);
	if (!destinationStack) {
		return false;
	}
	
	table.moveTopCardFromStackToStack (stack, destinationStack, true);
	indicateCardWasAutoPutAway (card);
	flipReserveIfNeeded ();
	
	return true;
}

// ----------------------------------------------------------------- determineIfCardsCanBePutAway ()
// Turns up the reserve's top card, then puts cards up from the tableau and reserve, refilling any
// column that empties. The waste is left alone while there is stock to deal (holding a card back
// may let the player reach another one later in the stock), as in Klondike.

function determineIfCardsCanBePutAway () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var changed;
	var i;
	
	// The player may have just taken the reserve's top card.
	flipReserveIfNeeded ();
	
	do {
		changed = fillGapsFromReserve ();
		
		for (i = 0; i < columnStacks.length; i += 1) {
			if (putAwayFromStack (columnStacks[i])) {
				changed = true;
			}
		}
		
		if (putAwayFromStack (table.stackWithIdentifier ('RESERVE'))) {
			changed = true;
		}
		
		if ((table.stackWithIdentifier ('STOCK').numberOfCards === 0) && 
				(putAwayFromStack (table.stackWithIdentifier ('WASTE')))) {
			changed = true;
		}
	} while (changed);
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_canfield ();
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
// Sends the card somewhere good: up to its foundation when that is prudent, else onto a tableau
// column, else (reserve used up) from the waste to an empty column, else up to its foundation
// anyway.

function cardDoubleClicked (card, stackContaining) {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var destinationStack = null;
	var emptyColumn = null;
	var topCard;
	var i;
	
	if ((stackContaining.topCard () !== card) || (!card.faceUp) || 
			(stackContaining.role === 'FOUNDATION') || (stackContaining.role === 'STOCK')) {
		return;
	}
	
	destinationStack = foundationShouldTakeCardSmart (card);
	
	if (!destinationStack) {
		for (i = 0; i < columnStacks.length; i += 1) {
			if (columnStacks[i] === stackContaining) {
				continue;
			}
			topCard = columnStacks[i].topCard ();
			if (!topCard) {
				if (!emptyColumn) {
					emptyColumn = columnStacks[i];
				}
			} else if (canBuildOnCard (card, topCard)) {
				destinationStack = columnStacks[i];
				break;
			}
		}
	}
	
	if ((!destinationStack) && (emptyColumn) && (stackContaining.role === 'WASTE') && 
			(table.stackWithIdentifier ('RESERVE').numberOfCards === 0)) {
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

// ---------------------------------------------------------------------------------- cardClicked ()

function cardClicked (card, stackContaining) {
	"use strict";
	
	// Clicking the stock deals to the waste (or, when the stock is empty, turns the waste over).
	if (stackContaining.identifier === 'STOCK') {
		deal_from_stock ();
	}
}

// ------------------------------------------------------------------------------ deal_from_stock ()
// Three at a time, as often through the stock as the player likes.

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');
	var wasteStack = table.stackWithIdentifier ('WASTE');
	var count;
	
	if ((stockStack.numberOfCards === 0) && (wasteStack.numberOfCards === 0)) {
		return;
	}
	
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
	
	playerMadeAMove ();
	evaluate_table ();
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

// --------------------------------------------------------------------- indicate_played_canfield ()

function indicate_played_canfield () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_CANFIELD_PLAYED"));
	gamesPlayed += 1;
	localStorage.setItem ("KARDLAND0_CANFIELD_PLAYED", gamesPlayed);
}

// ------------------------------------------------------------------------ indicate_won_canfield ()

function indicate_won_canfield () {
	var gamesWon = +(localStorage.getItem ("KARDLAND0_CANFIELD_WON"));
	gamesWon += 1;
	localStorage.setItem ("KARDLAND0_CANFIELD_WON", gamesWon);
	
	return gamesWon;
}

// ------------------------------------------------------------------------------ displayGameOver ()

function displayGameOver () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_CANFIELD_PLAYED"));
	var gamesWon = indicate_won_canfield ();
	
	document.getElementById ('gameover_played').innerHTML = gamesPlayed;
	document.getElementById ('gameover_won').innerHTML = gamesWon;
	gameover_modal.open ();
}

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	// Undo is not available while cards are moving; now that they've stopped, it may be.
	evaulateUndoState ();
	update_stack_markings ();
	update_purse ();
	
	if (gameOver) {
		// Only once: later animations (an Undo, say) must not count the win again.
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
	update_stack_markings ();
	update_purse ();
	evaulateUndoState ();
	gameOver = evaluate_if_game_over ();
}

// --------------------------------------------------------------------------- add_stack_markings ()
// Canfield draws the markings for its empty stock, waste, reserve and foundations on the field
// itself, beneath the cards, rather than using the engine's placeholder images: each foundation
// shows the card that must start it (the base rank and its suit, which change from game to game),
// and all of them are drawn light so they show on the dark walnut. The artwork files are CSS masks
// (see canfield.css), so the colors come from the CSS.

function add_stack_markings () {
	"use strict";
	var suit;
	var element;
	var rank;
	var suitGlyph;
	var glyphs;
	
	stackMarkings = [];
	
	for (suit = 1; suit <= 4; suit += 1) {
		element = add_stack_marking (table.stackWithIdentifier (foundationForSuit[suit]), 
				'marking_outline', 'images/placeholderOutline.svg');
		if ((suit === cardSuit.DIAMONDS) || (suit === cardSuit.HEARTS)) {
			element.className += ' red_suit';
		} else {
			element.className += ' black_suit';
		}
		
		glyphs = document.createElement ('div');
		glyphs.className = 'marking_glyphs';
		rank = document.createElement ('div');
		rank.className = 'marking_rank';
		set_mask_image (rank, 'images/rankGlyph' + baseRank + '.svg');
		suitGlyph = document.createElement ('div');
		suitGlyph.className = 'marking_suit';
		set_mask_image (suitGlyph, 'images/' + suitGlyphForSuit[suit] + '.svg');
		glyphs.appendChild (rank);
		glyphs.appendChild (suitGlyph);
		element.appendChild (glyphs);
	}
	
	add_stack_marking (table.stackWithIdentifier ('STOCK'), 'marking_outline', 'images/canfieldRedealMarking.svg');
	add_stack_marking (table.stackWithIdentifier ('WASTE'), 'marking_outline', 'images/canfieldWasteMarking.svg');
	add_stack_marking (table.stackWithIdentifier ('RESERVE'), 'marking_outline', 'images/canfieldReserveMarking.svg');
	
	update_stack_markings ();
}

// ---------------------------------------------------------------------------- add_stack_marking ()
// Adds a marking for 'stack' to the field: a card-sized element holding one layer of artwork
// (more may be appended to it). Returns the marking's element.

function add_stack_marking (stack, layerClass, layerSrc) {
	"use strict";
	var fieldNode = document.getElementById ('field');
	var element = document.createElement ('div');
	var layer = document.createElement ('div');
	
	element.className = 'stack_marking';
	layer.className = layerClass;
	set_mask_image (layer, layerSrc);
	element.appendChild (layer);
	
	// First in the field, so the cards (later siblings) draw over it.
	fieldNode.insertBefore (element, fieldNode.firstChild);
	stackMarkings.push ({stack: stack, element: element});
	
	return element;
}

// ------------------------------------------------------------------------------- set_mask_image ()

function set_mask_image (element, src) {
	"use strict";
	element.style.webkitMaskImage = 'url(' + src + ')';
	element.style.maskImage = 'url(' + src + ')';
}

// ------------------------------------------------------------------------ update_stack_markings ()
// Places each marking at its stack at the current card size. Markings are always drawn, like
// printing on the table: the cards cover them, so they show wherever a stack is empty. (Hiding them
// while a stack held cards, as the engine does with placeholder images, made them blink: a marking
// only came back after the move that emptied its stack had finished.)

function update_stack_markings () {
	"use strict";
	var i;
	var marking;
	var style;
	
	for (i = 0; i < stackMarkings.length; i += 1) {
		marking = stackMarkings[i];
		style = marking.element.style;
		style.left = Math.round (marking.stack.hPosition * table.cardWidth) + 'px';
		style.top = Math.round (marking.stack.vPosition * table.cardHeight) + 'px';
		style.width = table.cardWidth + 'px';
		style.height = table.cardHeight + 'px';
	}
}

// ------------------------------------------------------------------------------------ add_purse ()
// Puts the purse element first in the field, like the stack markings, so cards draw over it. Called
// for each new game (the field is emptied).

function add_purse () {
	"use strict";
	var fieldNode = document.getElementById ('field');
	
	purseElement = document.createElement ('div');
	purseElement.id = 'purse';
	purseElement.title = 'Canfield sold the deck for $50 and paid $5 for every card put up.';
	fieldNode.insertBefore (purseElement, fieldNode.firstChild);
	update_purse ();
}

// --------------------------------------------------------------------------------- update_purse ()
// Shows the game's winnings so far: -$50 for the deck plus $5 for every card on the foundations.
// The base card the deal puts up doesn't count (the player didn't put it there), so a new game
// shows -$50 and a won game $205. Computed from the foundations, so Undo takes winnings back too.
// Centered in the gap between the waste and the foundations, at the top row's height.

function update_purse () {
	"use strict";
	var cardsPutUp = -1;
	var foundations;
	var amount;
	var gapLeft;
	var gapRight;
	var style;
	var i;
	
	if (!purseElement) {
		return;
	}
	
	foundations = table.stacksWithRole ('FOUNDATION');
	for (i = 0; i < foundations.length; i += 1) {
		cardsPutUp += foundations[i].numberOfCards;
	}
	amount = (cardsPutUp * pursePaidPerCard) - purseCostOfDeck;
	
	// A true minus sign, not a hyphen.
	purseElement.textContent = ((amount < 0) ? '\u2212$' : '$') + Math.abs (amount);
	purseElement.className = (amount < 0) ? 'in_debt' : '';
	
	gapLeft = (table.stackWithIdentifier ('WASTE').hPosition + 1.0) * table.cardWidth;
	gapRight = table.stackWithIdentifier ('DIAMONDS').hPosition * table.cardWidth;
	style = purseElement.style;
	style.left = Math.round (gapLeft) + 'px';
	style.top = '0px';
	style.width = Math.round (gapRight - gapLeft) + 'px';
	style.height = table.cardHeight + 'px';
	style.fontSize = Math.round (table.cardWidth * 0.24) + 'px';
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
	update_stack_markings ();
	update_purse ();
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
	update_stack_markings ();
	update_purse ();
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

	// Create deck of cards, shuffle them.
	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the reserve, foundation base card, tableau and stock.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		add_stack_markings ();
		add_purse ();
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

	// Layout the Canfield stacks.
	layoutTable ();

	// Assign callback functions to enforce Canfield logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDragStackFromStackToStack = canDragStackFromStackToStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	begin_game ();
}
