// =================================================================================================
// Golf
// =================================================================================================


// ------------------------------------------------------- golf_card_image_path_for_rank_and_suit ()
// The engine has no card art: it asks the game for the path of every card image (see "Card art" in
// the Table header of fiftytwo.js). The faces are the shared ones in cards/, named rank + suit
// letter (1d.svg ... 13s.svg). The back is asked for as rank 0 of no suit (cardSuit.UNKNOWN):
// Golf has its own.

function golf_card_image_path_for_rank_and_suit (rank, suit) {
	"use strict";

	if (suit === cardSuit.UNKNOWN) {
		return 'images/GolfCardBack.svg';
	}

	return 'cards/' + rank + 'dchs'.charAt (suit - 1) + '.svg';
}

// Create global table.
table = new fiftytwo.Table (golf_card_image_path_for_rank_and_suit);
fieldWidth = 0;
playerHasNotYetMoved = true;

var numberOfColumns = 7;
var cardsPerColumn = 5;

// A round is nine deals ("holes"), scored like golf: the fewer strokes the better. Par for the
// round is 45 (Wikipedia).
var holesPerRound = 9;
var parForRound = 45;

// The scores of the holes finished so far in this round (the hole being played isn't in it yet),
// and whether all nine are done.
var holeScores = [];
var roundOver = false;

// The scorecard and the end-of-hole banner. See add_scorecard () and add_hole_banner ().
var scorecardElement = null;
var holeBannerElement = null;

// True from an animated move (a click plays a card, the stock deals) until the card lands, so the
// end-of-hole banner waits for it (see update_hole_banner ()). A drag needs no wait: the dropped
// card is already in place.
var cardIsFlying = false;

// The end-of-hole banner waits a few seconds after the hole is over, so its end doesn't come as a
// surprise: the player sees the last card land and the table as it finished. The timer runs during
// that wait; once it has fired, holeBannerWaitIsOver lets the banner show. See update_hole_banner ().
var holeBannerDelay = 3000;
var holeBannerTimerID = 0;
var holeBannerWaitIsOver = false;

// ---------------------------------------------------------------------------------- layoutTable ()
// Top: the seven tableau columns, fanned down so every card shows. Below them, on the left: the
// stock and, to its right, the foundation (Golf's one foundation, where every card ends up). The
// scorecard fills the rest of that row (see update_scorecard ()).

function layoutTable () {
	"use strict";
	var i;
	var rowBelowTableau = 1.0 + ((cardsPerColumn - 1) * 0.25) + 0.3;

	for (i = 1; i <= numberOfColumns; i += 1) {
		table.addNewStack ('COL' + i, 'TABLEAU', (i - 1) * 1.2, 0.0, 0.0, 0.25)
				.setPlaceholderImage ('images/golfColumnPlaceholder.svg');
	}

	table.addNewStack ('STOCK', 'STOCK', 0.0, rowBelowTableau, 0.0, 0.0)
			.setPlaceholderImage ('images/golfStockPlaceholder.svg');
	table.addNewStack ('FOUNDATION', 'FOUNDATION', 1.2, rowBelowTableau, 0.0, 0.0)
			.setPlaceholderImage ('images/golfFoundationPlaceholder.svg');
}

// ------------------------------------------------------------------------------ dealInitialHand ()

function dealInitialHand (cards) {
	"use strict";
	var row;
	var column;
	var card;

	// Five rows of seven, all face up, dealt across a row at a time as at a real table.
	for (row = 0; row < cardsPerColumn; row += 1) {
		for (column = 1; column <= numberOfColumns; column += 1) {
			card = cards.shift ();
			card.setFaceUp (true);
			table.dealCardToStack (card, table.stackWithIdentifier ('COL' + column));
		}
	}

	// One card turned up to start the foundation.
	card = cards.shift ();
	card.setFaceUp (true);
	table.dealCardToStack (card, table.stackWithIdentifier ('FOUNDATION'));

	// The remaining sixteen face down to the stock.
	while (cards.length > 0) {
		card = cards.shift ();
		card.setFaceUp (false);
		table.dealCardToStack (card, table.stackWithIdentifier ('STOCK'));
	}
}

// ------------------------------------------------------------------------ foundationCanTakeCard ()
// A card goes on the foundation if it is one rank above or below the foundation's top card, of any
// suit. No turning the corner (Ace and King don't follow each other), and nothing goes on a King.

function foundationCanTakeCard (card) {
	"use strict";
	var topCard = table.stackWithIdentifier ('FOUNDATION').topCard ();

	if ((!topCard) || (topCard.rank === 13)) {
		return false;
	}

	return (Math.abs (card.rank - topCard.rank) === 1);
}

// ------------------------------------------------------------------------- canDragCardFromStack ()
// Only the card at the bottom of a tableau column (the one on top of its stack) may be picked up.

function canDragCardFromStack (card, stack) {
	"use strict";
	return ((stack.role === 'TABLEAU') && (stack.topCard () === card));
}

// ----------------------------------------------------------------- canDragStackFromStackToStack ()

function canDragStackFromStackToStack (stack, srcStack, destStack) {
	"use strict";
	return ((destStack.role === 'FOUNDATION') && (stack.numberOfCards === 1) &&
			(foundationCanTakeCard (stack.cardAtIndex (0))));
}

// ------------------------------------------------------------------------------ playerMadeAMove ()
// Counts the game as played on the player's first move (not on the deal).

function playerMadeAMove () {
	"use strict";
	if (playerHasNotYetMoved) {
		playerHasNotYetMoved = false;
		indicate_played_golf ();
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

// ---------------------------------------------------------------------------------- cardClicked ()
// Golf has one destination for every card, so a single click plays it: clicking a column's bottom
// card puts it on the foundation if it can go there, and clicking the stock deals.

function cardClicked (card, stackContaining) {
	"use strict";

	if (stackContaining.role === 'STOCK') {
		deal_from_stock ();
		return;
	}

	if ((card) && (canDragCardFromStack (card, stackContaining)) && (foundationCanTakeCard (card))) {
		cardIsFlying = true;
		table.moveTopCardFromStackToStack (stackContaining, table.stackWithIdentifier ('FOUNDATION'), true);
		playerMadeAMove ();
		evaluate_table ();
	}
}

// ---------------------------------------------------------------------------- cardDoubleClicked ()
// Nothing more to do: the double click's first click has already played the card. (Playing on the
// second click too would send up the card beneath it, which the player didn't ask for.)

function cardDoubleClicked (card, stackContaining) {
	"use strict";
}

// ------------------------------------------------------------------------------ deal_from_stock ()
// One card from the stock to the foundation. Final: no taking back a deal once you've seen the card.
// No dealing once the tableau is cleared: the cards left in the stock are the player's score.

function deal_from_stock () {
	"use strict";
	var stockStack = table.stackWithIdentifier ('STOCK');

	if ((stockStack.numberOfCards === 0) || (number_of_cards_in_tableau () === 0)) {
		return;
	}

	cardIsFlying = true;
	table.moveTopCardFromStackToStackAndFlip (stockStack, table.stackWithIdentifier ('FOUNDATION'), true, false);
	playerMadeAMove ();
	evaluate_table ();
}

// ------------------------------------------------------------------- number_of_cards_in_tableau ()

function number_of_cards_in_tableau () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var count = 0;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		count += columnStacks[i].numberOfCards;
	}

	return count;
}

// ---------------------------------------------------------------------- score_for_current_table ()
// One stroke for every card left in the tableau. Once the tableau is cleared, one stroke under for
// every card left in the stock, so a cleared tableau scores zero or less.

function score_for_current_table () {
	"use strict";
	var cardsInTableau = number_of_cards_in_tableau ();

	if (cardsInTableau > 0) {
		return cardsInTableau;
	}

	return -(table.stackWithIdentifier ('STOCK').numberOfCards);
}

// ------------------------------------------------------------------ tableau_has_a_playable_card ()

function tableau_has_a_playable_card () {
	"use strict";
	var columnStacks = table.stacksWithRole ('TABLEAU');
	var topCard;
	var i;

	for (i = 0; i < columnStacks.length; i += 1) {
		topCard = columnStacks[i].topCard ();
		if ((topCard) && (foundationCanTakeCard (topCard))) {
			return true;
		}
	}

	return false;
}

// ----------------------------------------------------------------------------- is_hole_finished ()
// The hole is over: the tableau is cleared, or the stock is used up and nothing in the tableau can
// be played.

function is_hole_finished () {
	"use strict";

	if (number_of_cards_in_tableau () === 0) {
		return true;
	}

	return ((table.stackWithIdentifier ('STOCK').numberOfCards === 0) && (!tableau_has_a_playable_card ()));
}

// ---------------------------------------------------------------------------- evaulateUndoState ()

// ---------------------------------------------------------------------------- evaulateUndoState ()

function evaulateUndoState () {
	var undoButton = document.getElementById ('undo_button');

	if ((table.canUndo ()) && (!roundOver)) {
		undoButton.style.color = '#000000';
		undoButton.className = "pillbutton unselectable";
	} else {
		undoButton.style.color = '#999999';
		undoButton.className = "pillbutton unselectable nohover";
	}
}

// ------------------------------------------------------------------------- indicate_played_golf ()
// Each hole is a game played (counted on the player's first move of the hole).

function indicate_played_golf () {
	var gamesPlayed = +(localStorage.getItem ("KARDLAND0_GOLF_PLAYED"));
	gamesPlayed += 1;
	localStorage.setItem ("KARDLAND0_GOLF_PLAYED", gamesPlayed);
}

// ---------------------------------------------------------------------------- indicate_won_golf ()
// A hole whose tableau was cleared is a game won.

function indicate_won_golf () {
	var gamesWon = +(localStorage.getItem ("KARDLAND0_GOLF_WON"));
	gamesWon += 1;
	localStorage.setItem ("KARDLAND0_GOLF_WON", gamesWon);
}

// ---------------------------------------------------------------- saved_scores_for_holes_played ()
// The scores of the holes finished so far in this round, kept in localStorage so that reloading the
// page doesn't lose the round. (The hole being played isn't saved: a reload deals it again.)

function saved_scores_for_holes_played () {
	"use strict";
	var scores;

	try {
		scores = JSON.parse (localStorage.getItem ('KARDLAND0_GOLF_ROUND'));
	} catch (e) {
		scores = null;
	}

	if ((!Array.isArray (scores)) || (scores.length >= holesPerRound)) {
		return [];
	}

	return scores;
}

// ----------------------------------------------------------------- save_scores_for_holes_played ()

function save_scores_for_holes_played () {
	"use strict";
	localStorage.setItem ('KARDLAND0_GOLF_ROUND', JSON.stringify (holeScores));
}

// ------------------------------------------------------------------------- total_of_hole_scores ()

function total_of_hole_scores (scores) {
	"use strict";
	var total = 0;
	var i;

	for (i = 0; i < scores.length; i += 1) {
		total += scores[i];
	}

	return total;
}

// ------------------------------------------------------------------------------ finish_the_hole ()
// The player has moved on from a finished hole (the banner's button): its score goes on the card for
// good, and either the next hole is dealt or, after the ninth, the round is over.

function finish_the_hole () {
	"use strict";

	if ((roundOver) || (!is_hole_finished ())) {
		return;
	}

	if (number_of_cards_in_tableau () === 0) {
		indicate_won_golf ();
	}

	holeScores.push (score_for_current_table ());

	if (holeScores.length < holesPerRound) {
		save_scores_for_holes_played ();
		deal_new_hole ();
	} else {
		// A finished round isn't kept: the next visit starts a new one.
		localStorage.removeItem ('KARDLAND0_GOLF_ROUND');
		roundOver = true;
		update_scorecard ();
		update_hole_banner ();
		evaulateUndoState ();
		display_round_over ();
	}
}

// --------------------------------------------------------------------------- display_round_over ()

function display_round_over () {
	"use strict";
	var total = total_of_hole_scores (holeScores);
	var best = localStorage.getItem ('KARDLAND0_GOLF_BEST_ROUND');
	var comparedWithPar = total - parForRound;

	if ((best === null) || (total < +best)) {
		localStorage.setItem ('KARDLAND0_GOLF_BEST_ROUND', total);
		best = total;
	}

	document.getElementById ('roundover_total').textContent = text_for_score (total);
	// Finishes "Par is 45, so you're ..." (golf.html has the rest of the sentence).
	if (comparedWithPar === 0) {
		document.getElementById ('roundover_par').textContent = 'even';
	} else {
		document.getElementById ('roundover_par').textContent = Math.abs (comparedWithPar) +
				((comparedWithPar < 0) ? ' under' : ' over');
	}
	document.getElementById ('roundover_best_hole').textContent =
			text_for_score (Math.min.apply (null, holeScores));
	document.getElementById ('roundover_best').textContent = text_for_score (+best);
	document.getElementById ('roundover_played').textContent = +(localStorage.getItem ("KARDLAND0_GOLF_PLAYED"));
	document.getElementById ('roundover_won').textContent = +(localStorage.getItem ("KARDLAND0_GOLF_WON"));
	roundover_modal.open ();
}

// ---------------------------------------------------------------------------- animationComplete ()

function animationComplete (table) {
	// Undo is not available while cards are moving; now that they've stopped, it may be. And the
	// end-of-hole banner, held back while the card flew, may now be shown.
	cardIsFlying = false;
	evaulateUndoState ();
	update_scorecard ();
	update_hole_banner ();
}

// ------------------------------------------------------------------------------- evaluate_table ()

function evaluate_table () {
	update_scorecard ();
	update_hole_banner ();
	evaulateUndoState ();
}

// ------------------------------------------------------------------------------- text_for_score ()
// A true minus sign for a score under zero, not a hyphen.

function text_for_score (score) {
	"use strict";
	return ((score < 0) ? '\u2212' : '') + Math.abs (score);
}

// -------------------------------------------------------------------------------- add_scorecard ()
// The scorecard: a sheet of boxes, the hole numbers (1 to 9, then "Total") over the scores, like a
// golf scorecard. It is one grid (see golf.css): the first ten children are the labels, the next ten
// the score boxes. Built first in the field, so cards draw over it. Called for each new hole (the
// field is emptied); update_scorecard () fills it in and places it.

function add_scorecard () {
	"use strict";
	var fieldNode = document.getElementById ('field');
	var element;
	var hole;

	scorecardElement = document.createElement ('div');
	scorecardElement.id = 'scorecard';

	for (hole = 1; hole <= holesPerRound + 1; hole += 1) {
		element = document.createElement ('div');
		element.className = 'scorecard_label';
		element.textContent = (hole <= holesPerRound) ? hole : 'Total';
		scorecardElement.appendChild (element);
	}

	for (hole = 1; hole <= holesPerRound + 1; hole += 1) {
		element = document.createElement ('div');
		element.className = 'scorecard_box';
		scorecardElement.appendChild (element);
	}

	fieldNode.insertBefore (scorecardElement, fieldNode.firstChild);
	update_scorecard ();
}

// ----------------------------------------------------------------------------- update_scorecard ()
// Fills in the finished holes, the hole being played (its live score, highlighted) and the total so
// far (the finished holes plus the live score). Everything is computed from the table and the
// finished holes' scores, so Undo takes the live score back too.
//
// The card spans from a little right of the foundation to the right edge of the tableau, so it
// follows the card size (not the window), centered on the foundation's row. The hole boxes are
// square, their side set through the --box CSS variable (see golf.css); the Total box takes the
// rest of the width, about 1.6 boxes.

function update_scorecard () {
	"use strict";
	var boxes;
	var liveScore;
	var hole;
	var score;
	var foundationStack;
	var columnStacks;
	var left;
	var right;
	var box;
	var style;

	if (!scorecardElement) {
		return;
	}

	boxes = scorecardElement.querySelectorAll ('.scorecard_box');
	liveScore = roundOver ? null : score_for_current_table ();

	for (hole = 0; hole < holesPerRound; hole += 1) {
		score = null;
		boxes[hole].className = 'scorecard_box';
		if (hole < holeScores.length) {
			score = holeScores[hole];
		} else if ((hole === holeScores.length) && (liveScore !== null)) {
			score = liveScore;
			boxes[hole].className += ' live';
		}
		boxes[hole].textContent = (score === null) ? '' : text_for_score (score);
		if ((score !== null) && (score < 0)) {
			boxes[hole].className += ' under';
		}
	}

	score = total_of_hole_scores (holeScores) + ((liveScore === null) ? 0 : liveScore);
	boxes[holesPerRound].className = 'scorecard_box total' + (roundOver ? ' final' : '');
	boxes[holesPerRound].textContent = text_for_score (score);

	// Size and place it. The sheet's width less its 1px lines (11 across: either edge and between
	// the ten columns) is 9 boxes plus a Total box of about 1.6.
	foundationStack = table.stackWithIdentifier ('FOUNDATION');
	columnStacks = table.stacksWithRole ('TABLEAU');
	left = Math.round ((foundationStack.hPosition + 1.4) * table.cardWidth);
	right = Math.round ((columnStacks[columnStacks.length - 1].hPosition + 1.0) * table.cardWidth);
	box = Math.floor ((right - left - (holesPerRound + 2)) / (holesPerRound + 1.6));

	style = scorecardElement.style;
	style.setProperty ('--box', box + 'px');
	style.left = left + 'px';
	style.width = (right - left) + 'px';
	style.top = Math.round ((foundationStack.vPosition * table.cardHeight) +
			((table.cardHeight - (box * 1.55)) / 2)) + 'px';
}

// ------------------------------------------------------------------------------ add_hole_banner ()
// The banner shown over the tableau when a hole is over: the hole's score and a button to go on.
// Hidden while the hole is being played. Built for each new hole, like the scorecard.

function add_hole_banner () {
	"use strict";
	var fieldNode = document.getElementById ('field');
	var message = document.createElement ('p');
	var button = document.createElement ('span');

	holeBannerElement = document.createElement ('div');
	holeBannerElement.id = 'hole_banner';
	message.className = 'hole_banner_message';
	button.className = 'pillbutton unselectable';
	button.onclick = hole_banner_button_click;
	holeBannerElement.appendChild (message);
	holeBannerElement.appendChild (button);
	fieldNode.appendChild (holeBannerElement);
	update_hole_banner ();
}

// --------------------------------------------------------------------------- update_hole_banner ()
// Shown once the hole is over, the last card has landed and a few seconds have passed (and hidden
// again if Undo takes back the move that ended it: with the stock used up, the player may still
// take back plays and try them in another order). After the round, shown at once.

function update_hole_banner () {
	"use strict";
	var finished;
	var holeNumber;
	var score;
	var message;
	var style;
	var fieldNode;

	if (!holeBannerElement) {
		return;
	}

	finished = (roundOver) || ((!cardIsFlying) && (is_hole_finished ()));
	if (!finished) {
		cancel_hole_banner_wait ();
		holeBannerElement.style.display = 'none';
		return;
	}

	if ((!roundOver) && (!holeBannerWaitIsOver)) {
		if (!holeBannerTimerID) {
			holeBannerTimerID = setTimeout (function () {
				holeBannerTimerID = 0;
				holeBannerWaitIsOver = true;
				update_hole_banner ();
			}, holeBannerDelay);
		}
		holeBannerElement.style.display = 'none';
		return;
	}

	holeBannerElement.style.display = 'block';

	if (roundOver) {
		message = 'Round over: ' + text_for_score (total_of_hole_scores (holeScores)) + ' for nine holes.';
		holeBannerElement.lastChild.textContent = 'New Round';
	} else {
		holeNumber = holeScores.length + 1;
		score = score_for_current_table ();
		if (number_of_cards_in_tableau () === 0) {
			message = 'Hole ' + holeNumber + ': cleared! You score ' + text_for_score (score) + '.';
		} else {
			message = 'Hole ' + holeNumber + ': no more plays. You score ' + text_for_score (score) + '.';
		}
		holeBannerElement.lastChild.textContent = (holeNumber < holesPerRound) ? 'Next Hole' : 'Finish Round';
	}
	holeBannerElement.firstChild.textContent = message;

	// Centered across the window (like the page's dialogs), not over the cards: the field starts
	// right of the sidebar, so the banner's left is the window's center less the field's offset.
	// About halfway down the tableau. Its width (padding and border included) is measured after it
	// is set, so the centering is exact.
	style = holeBannerElement.style;
	style.width = Math.round (table.cardWidth * 3.75) + 'px';
	fieldNode = document.getElementById ('field');
	style.left = Math.round (((document.getElementById ('content').offsetWidth - 
			holeBannerElement.offsetWidth) / 2) - fieldNode.offsetLeft) + 'px';
	style.top = Math.round (table.cardHeight * 0.55) + 'px';
}

// ---------------------------------------------------------------------- cancel_hole_banner_wait ()

function cancel_hole_banner_wait () {
	"use strict";

	if (holeBannerTimerID) {
		clearTimeout (holeBannerTimerID);
		holeBannerTimerID = 0;
	}
	holeBannerWaitIsOver = false;
}

// --------------------------------------------------------------------- hole_banner_button_click ()

function hole_banner_button_click () {
	"use strict";

	if (roundOver) {
		start_new_round ();
	} else {
		finish_the_hole ();
	}
}

// -------------------------------------------------------------------------------- deal_new_hole ()

function deal_new_hole () {
	cardIsFlying = false;
	cancel_hole_banner_wait ();
	table.reset ();

	// Clear the cards from the DOM.
	var fieldNode = document.getElementById ('field');
	while (fieldNode.firstChild) {
		fieldNode.removeChild (fieldNode.firstChild);
	}

	begin_game ();
}

// ------------------------------------------------------------------------------ start_new_round ()

function start_new_round () {
	holeScores = [];
	roundOver = false;
	localStorage.removeItem ('KARDLAND0_GOLF_ROUND');
	deal_new_hole ();
}

// ----------------------------------------------------------------------------- new_button_click ()
// Starting over loses the round so far, so ask first (unless there's nothing to lose).

function new_button_click () {
	if ((roundOver) || ((holeScores.length === 0) && (playerHasNotYetMoved))) {
		start_new_round ();
	} else {
		newround_modal.open ();
	}
}

// ----------------------------------------------------------------------- newround_confirm_click ()

function newround_confirm_click () {
	newround_modal.close ();
	start_new_round ();
}

// ---------------------------------------------------------------------------- undo_button_click ()

function undo_button_click () {
	// The table will undo any move; it is up to us to only allow honest ones. Nothing is taken back
	// once the round is over.
	if ((table.canUndo ()) && (!roundOver)) {
		table.undo ();
	}
	evaluate_table ();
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
	update_scorecard ();
	update_hole_banner ();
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
// Deals a hole.

function begin_game () {
	playerHasNotYetMoved = true;

	// Create deck of cards, shuffle them.
	var deck = table.newDeck (false);
	table.shuffle (deck);

	// Deal the tableau, the foundation's first card and the stock.
	dealInitialHand (deck);

	table.performFunctionWhenLoadingComplete (function () {
		// Load up div elements in html (display the card table).
		table.appendCardElementsToElement (document.getElementById ('field'));
		add_scorecard ();
		add_hole_banner ();
		evaluate_table ();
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

	// Prepare the modal windows.
	roundover_modal = prepare_modal_window ('roundover_modal', 'roundover_close');
	newround_modal = prepare_modal_window ('newround_modal', 'newround_close');

	// Layout the Golf stacks.
	layoutTable ();

	// Assign callback functions to enforce Golf logic.
	table.canDragCardFromStack = canDragCardFromStack;
	table.canDragStackFromStackToStack = canDragStackFromStackToStack;
	table.cardDragCompleted = cardDragCompleted;
	table.cardDoubleClicked = cardDoubleClicked;
	table.cardClicked = cardClicked;
	table.animationComplete = animationComplete;

	// Pick up a round left unfinished on an earlier visit.
	holeScores = saved_scores_for_holes_played ();

	begin_game ();
}
