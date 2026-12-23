// =================================================================================================
// Stats page
// =================================================================================================

// Shows what has been counted: stats.json, which server/kardland_count.py writes every few minutes
// (see stats.js for how the counts get there).

// The names the counts use, and what to call the games here.
gameTitles = {
	BAKERSDOZEN: 'Baker\u2019s Dozen',
	CANFIELD: 'Canfield',
	COBWEB: 'Cobweb',
	EIGHTOFF: 'Eight Off',
	FORTYTHIEVES: 'Forty Thieves',
	FREECELL: 'FreeCell',
	GOLF: 'Golf',
	KLONDIKE: 'Klondike',
	KLONDIKEEASY: 'Klondike (easy)',
	MONTANA: 'Montana',
	PYRAMID: 'Pyramid',
	SCORPION: 'Scorpion',
	YUKON: 'Yukon'
};

// A win rate from fewer games than this is shown in gray.
gamesNeededForWinRate = 20;
daysInChart = 30;

// What stats.json holds, and which half of it is showing: 'everyone' or 'others'.
stats = null;
whoseTotals = 'everyone';

// -------------------------------------------------------------------- add_element_with_class_to ()

function add_element_with_class_to (parent, tag, className, text) {
	"use strict";
	var element = document.createElement (tag);

	element.className = className;
	if (text !== undefined) {
		element.textContent = text;
	}
	parent.appendChild (element);

	return element;
}

// ------------------------------------------------------------------------- date_from_day_string ()
// '2026-12-22' to a Date. Noon, so that no time zone or clock change can make it another day.

function date_from_day_string (day) {
	"use strict";
	var parts = day.split ('-');

	return new Date (+parts[0], +parts[1] - 1, +parts[2], 12);
}

// ------------------------------------------------------------------------- day_string_from_date ()

function day_string_from_date (date) {
	"use strict";
	return date.getFullYear () + '-' + ('0' + (date.getMonth () + 1)).slice (-2) + '-' + 
			('0' + date.getDate ()).slice (-2);
}

// ------------------------------------------------------------------------------- text_for_count ()
// '1 game', '2 games'.

function text_for_count (count, noun) {
	"use strict";
	return count.toLocaleString () + ' ' + noun + ((count === 1) ? '' : 's');
}

// ----------------------------------------------------------------------- top_of_scale_for_count ()
// The number of games the chart's top line stands for: 2, 4, 10, 20, 40, 100 ... Always even, so
// that the line halfway up stands for a whole number too.

function top_of_scale_for_count (count) {
	"use strict";
	var scale = 1;

	while (true) {
		if (count <= 2 * scale) {
			return 2 * scale;
		}
		if (count <= 4 * scale) {
			return 4 * scale;
		}
		if (count <= 10 * scale) {
			return 10 * scale;
		}
		scale *= 10;
	}
}

// ----------------------------------------------------------------------------- show_day_tooltip ()

function show_day_tooltip (slot, text) {
	"use strict";
	var tooltip = document.getElementById ('day_tooltip');
	var bounds = slot.getBoundingClientRect ();
	var left;

	tooltip.textContent = text;
	tooltip.style.display = 'block';

	// Above the day's column, but kept within the window.
	left = bounds.left + (bounds.width / 2) - (tooltip.offsetWidth / 2);
	left = Math.max (4, Math.min (left, document.documentElement.clientWidth - tooltip.offsetWidth - 4));
	tooltip.style.left = (left + window.pageXOffset) + 'px';
	tooltip.style.top = (bounds.top + window.pageYOffset - tooltip.offsetHeight - 4) + 'px';
}

// ----------------------------------------------------------------------------- hide_day_tooltip ()

function hide_day_tooltip () {
	"use strict";
	document.getElementById ('day_tooltip').style.display = 'none';
}

// ------------------------------------------------------------------------------- show_day_chart ()

function show_day_chart (days) {
	"use strict";
	var chart = document.getElementById ('day_chart');
	var countsByDay = {};
	var mostGames = 0;
	var topOfScale;
	var columns;
	var i;

	days.forEach (function (day) {
		countsByDay[day.day] = day;
		mostGames = Math.max (mostGames, +day.begun);
	});
	topOfScale = top_of_scale_for_count (mostGames);

	chart.textContent = '';
	[0, topOfScale / 2, topOfScale].forEach (function (value) {
		var line = add_element_with_class_to (chart, 'div', 'day_gridline' + ((value === 0) ? ' baseline' : ''));
		line.style.bottom = (100 * value / topOfScale) + '%';
		add_element_with_class_to (line, 'span', '', value.toLocaleString ());
	});

	columns = add_element_with_class_to (chart, 'div', '');
	columns.id = 'day_columns';

	// Every day has its place, whether or not anyone played.
	function add_day (daysAgo) {
		var date = date_from_day_string (stats.today);
		var slot = add_element_with_class_to (columns, 'div', 'day_slot');
		var dateText;
		var counts;
		var text;

		date.setDate (date.getDate () - daysAgo);
		counts = countsByDay[day_string_from_date (date)] || {begun: 0, won: 0, players: 0};
		dateText = date.toLocaleDateString (undefined, {month: 'short', day: 'numeric'});
		text = dateText + '\n' + text_for_count (+counts.begun, 'game') + ', ' + (+counts.won).toLocaleString () + 
				' won\n' + text_for_count (+counts.players, 'player');

		if (+counts.begun > 0) {
			add_element_with_class_to (slot, 'div', 'day_column').style.height = (100 * counts.begun / topOfScale) + '%';
		}
		if (daysAgo % 7 === 0) {
			add_element_with_class_to (slot, 'span', 'day_date', dateText);
		}

		slot.tabIndex = 0;
		slot.setAttribute ('role', 'img');
		slot.setAttribute ('aria-label', text);
		slot.addEventListener ('pointerenter', function () { show_day_tooltip (slot, text); });
		slot.addEventListener ('pointerleave', hide_day_tooltip);
		slot.addEventListener ('focus', function () { show_day_tooltip (slot, text); });
		slot.addEventListener ('blur', hide_day_tooltip);
	}

	for (i = daysInChart - 1; i >= 0; i -= 1) {
		add_day (i);
	}
}

// ------------------------------------------------------------------------------ show_game_table ()
// Every game has a row, played or not, the most played first.

function show_game_table (games) {
	"use strict";
	var rows = document.getElementById ('game_rows');
	var countsByGame = {};

	games.forEach (function (game) {
		countsByGame[game.game] = game;
	});

	rows.textContent = '';
	Object.keys (gameTitles).map (function (name) {
		var counts = countsByGame[name] || {begun: 0, won: 0, players: 0};
		return {title: gameTitles[name], begun: +counts.begun, won: +counts.won, players: +counts.players};
	}).sort (function (a, b) {
		return (b.begun - a.begun) || a.title.localeCompare (b.title);
	}).forEach (function (game) {
		var row = add_element_with_class_to (rows, 'tr', (game.begun < gamesNeededForWinRate) ? 'too_few' : '');
		var winRate = (game.begun > 0) ? (100 * game.won / game.begun) : 0;
		var track;

		add_element_with_class_to (row, 'td', '', game.title);
		add_element_with_class_to (row, 'td', 'number', game.players.toLocaleString ());
		add_element_with_class_to (row, 'td', 'number', game.begun.toLocaleString ());
		add_element_with_class_to (row, 'td', 'number', game.won.toLocaleString ());
		add_element_with_class_to (row, 'td', 'number win_rate', (game.begun > 0) ? (Math.round (winRate) + '%') : '\u2013');
		track = add_element_with_class_to (row, 'td', 'win_bar_cell');
		if (game.begun > 0) {
			track = add_element_with_class_to (track, 'div', 'win_bar_track');
			add_element_with_class_to (track, 'div', 'win_bar').style.width = winRate + '%';
		}
	});
}

// ------------------------------------------------------------------------------ show_totals_for ()
// 'everyone', or 'others' to leave out the browsers marked as the author's.

function show_totals_for (whose) {
	"use strict";
	var totals;
	var begun = 0;
	var won = 0;

	whoseTotals = whose;
	document.getElementById ('everyone_button').setAttribute ('aria-pressed', whose === 'everyone');
	document.getElementById ('others_button').setAttribute ('aria-pressed', whose === 'others');
	if (!stats) {
		return;
	}

	totals = stats[whose];
	totals.games.forEach (function (game) {
		begun += +game.begun;
		won += +game.won;
	});

	document.getElementById ('total_begun').textContent = begun.toLocaleString ();
	document.getElementById ('total_won').textContent = won.toLocaleString ();
	document.getElementById ('total_players').textContent = totals.players.toLocaleString ();
	document.getElementById ('recent_players').textContent = totals.recentPlayers.toLocaleString ();
	document.getElementById ('counting_since').textContent = (stats.since) ? 
			date_from_day_string (stats.since).toLocaleDateString (undefined, {year: 'numeric', month: 'long', day: 'numeric'}) : 
			'today';
	document.getElementById ('stats_updated').textContent = 
			new Date (1000 * stats.updated).toLocaleString (undefined, {month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit'});

	hide_day_tooltip ();
	show_day_chart (totals.days);
	show_game_table (totals.games);
}

// ----------------------------------------------------------------------------------- load_stats ()

function load_stats () {
	"use strict";
	var request = new XMLHttpRequest ();
	var message = document.getElementById ('stats_message');

	request.onload = function () {
		var received = null;

		try {
			received = (request.status === 200) ? JSON.parse (request.responseText) : null;
		} catch (ignore) {
		}

		if (!received) {
			message.textContent = 'The stats couldn\u2019t be read (status ' + request.status + ').';
			message.style.display = 'block';
			return;
		}

		stats = received;
		message.style.display = 'none';
		document.getElementById ('stats_body').style.display = 'block';
		show_totals_for (whoseTotals);
	};
	request.onerror = function () {
		message.textContent = 'The stats couldn\u2019t be read: the server didn\u2019t answer.';
		message.style.display = 'block';
	};
	// The time is there so that no browser shows an old copy.
	request.open ('GET', 'stats.json?' + Date.now ());
	request.send ();
}

// -------------------------------------------------------------------------- update_mine_section ()
// Whether this browser has been marked as the author's is remembered here as well as on the server.

function update_mine_section () {
	"use strict";
	var isMine = (localStorage.getItem ('KARDLAND0_BROWSER_IS_MINE') === '1');

	document.getElementById ('mine_text').textContent = (isMine) ? 
			'\u2713 This browser is marked as yours, Kardland\u2019s author. Its games, past ones too, are left out of \u201cEveryone but me\u201d (within about five minutes of marking it).' : 
			'For Kardland\u2019s author: mark each browser you play in, and its games, past ones too, are left out of \u201cEveryone but me\u201d.';
	document.getElementById ('mine_button').textContent = (isMine) ? 'Unmark this browser' : 'This browser is mine';
}

// ---------------------------------------------------------------------------- mine_button_click ()

function mine_button_click () {
	"use strict";
	var willBeMine = (localStorage.getItem ('KARDLAND0_BROWSER_IS_MINE') !== '1');
	var request = new XMLHttpRequest ();

	function show_failure () {
		document.getElementById ('mine_text').textContent = 'That couldn\u2019t be saved. Try again in a little while.';
	}

	request.onload = function () {
		if (request.status !== 200) {
			show_failure ();
			return;
		}

		if (willBeMine) {
			localStorage.setItem ('KARDLAND0_BROWSER_IS_MINE', '1');
		} else {
			localStorage.removeItem ('KARDLAND0_BROWSER_IS_MINE');
		}
		update_mine_section ();
	};
	request.onerror = show_failure;
	request.open ('POST', 'count.txt?event=' + ((willBeMine) ? 'mine' : 'not_mine') + 
			'&player=' + stats_player_id_for_browser ());
	request.send ();
}

// --------------------------------------------------------------------------------------- onload ()

window.onload = function () {
	"use strict";
	show_totals_for ('everyone');
	update_mine_section ();
	load_stats ();
};
