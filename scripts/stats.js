// =================================================================================================
// Stats
// =================================================================================================

// Counts the games begun and won, for every game on the site. Two sets of counts are kept:
//
// The player's own, in their browser (localStorage: KARDLAND0_<GAME>_PLAYED and ..._WON), shown to
// them when they win.
//
// Kardland's, on the server (shown by stats.html), sent as each game begins and is won, by asking for
// count.txt with the event after it. Nothing runs there: Apache notes the request in a log, without
// the IP address, and server/kardland_count.py adds up the log every few minutes.
// What is sent: which game, a random number standing for this game (so a win is matched to its own
// beginning, and never counted twice), and a random number standing for this browser (so players can
// be counted). Nothing about who the player is. The games never wait for the server, nor notice if
// it can't be reached.
//
// A game calls count_game_begun () on the player's first move (not on the deal) and count_game_won ()
// when it is won. 'game' is the name used in the keys above, 'KLONDIKE' for example. kardland_count.py
// has the list of names it accepts: add a new game's there too.

// The random number for the game being played. Null until the first game is begun.
statsGameID = null;

// ------------------------------------------------------------------------------ random_stats_id ()
// 128 random bits as 32 hexadecimal digits.

function random_stats_id () {
	"use strict";
	var bytes = new Uint8Array (16);
	var id = '';
	var i;

	window.crypto.getRandomValues (bytes);
	for (i = 0; i < bytes.length; i += 1) {
		id += ('0' + bytes[i].toString (16)).slice (-2);
	}

	return id;
}

// ------------------------------------------------------------------ stats_player_id_for_browser ()
// The random number standing for this browser, made the first time it's needed.

function stats_player_id_for_browser () {
	"use strict";
	var playerID = localStorage.getItem ('KARDLAND0_PLAYER_ID');

	if (!playerID) {
		playerID = random_stats_id ();
		localStorage.setItem ('KARDLAND0_PLAYER_ID', playerID);
	}

	return playerID;
}

// ------------------------------------------------------------------------ is_live_kardland_site ()
// Only games played on the real site are sent: not those of a copy being worked on.

function is_live_kardland_site () {
	"use strict";
	return (/^(www\.)?kardland\.com$/).test (window.location.hostname);
}

// -------------------------------------------------------------------------- send_event_to_stats ()
// 'event' is 'begun' or 'won'. sendBeacon () returns at once, and what it sends still arrives if the
// player leaves the page. Whatever goes wrong here must not disturb the game.

function send_event_to_stats (event, game) {
	"use strict";

	if (!is_live_kardland_site ()) {
		return;
	}

	try {
		// kardland_count.py expects exactly this, in this order.
		navigator.sendBeacon ('count.txt?event=' + event + '&game=' + game + '&gameID=' + statsGameID + 
				'&player=' + stats_player_id_for_browser ());
	} catch (ignore) {
	}
}

// ------------------------------------------------------------------ add_one_to_count_in_storage ()

function add_one_to_count_in_storage (key) {
	"use strict";
	var count = +(localStorage.getItem (key)) + 1;

	localStorage.setItem (key, count);

	return count;
}

// ----------------------------------------------------------------------------- count_game_begun ()

function count_game_begun (game) {
	"use strict";
	add_one_to_count_in_storage ('KARDLAND0_' + game + '_PLAYED');
	statsGameID = random_stats_id ();
	send_event_to_stats ('begun', game);
}

// ------------------------------------------------------------------------------- count_game_won ()
// Returns how many of these games the player has now won.

function count_game_won (game) {
	"use strict";
	var gamesWon = add_one_to_count_in_storage ('KARDLAND0_' + game + '_WON');

	if (statsGameID) {
		send_event_to_stats ('won', game);
	}

	return gamesWon;
}
