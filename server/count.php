<?php

// =================================================================================================
// count.php
// =================================================================================================

// NOT IN USE. Kardland counts from Apache's log instead (kardland_count.py), so that the server needs
// no PHP. This is kept as another way of doing it: it answers at once, and its database is the same.
// To go back to it, stats.js and statspage.js must send events to it as form data in the body, and
// statspage.js must read it rather than stats.json.
//
// POST records one event, sent by scripts/stats.js (a game begun or won) or by the "This browser is
// mine" button on stats.html. GET returns the totals stats.html shows, as JSON.
//
// The data is kept in one SQLite file, made here the first time it's needed. Its folder must be one
// the web server may write to, and must stay outside the site's own folder, or anyone could download
// it (see "Stats" in CLAUDE.md for setting it up). Nothing about a player is stored but the random
// number their browser made up: no IP address, no browser details, and only the day of a game.

const DATABASE_PATH = '/var/www/kardland-data/stats.sqlite';

// A game belongs to the day it was begun in this time zone.
const TIME_ZONE = 'America/Chicago';

// The games there are. Add a new game's name here (the one its script gives count_game_begun ()).
const GAMES = ['BAKERSDOZEN', 'CANFIELD', 'COBWEB', 'EIGHTOFF', 'FORTYTHIEVES', 'FREECELL', 'GOLF',
		'KLONDIKE', 'MONTANA', 'PYRAMID', 'SCORPION', 'YUKON'];

// Anyone can send events here, so there's a limit to how far a prankster can fill the disk.
const MAXIMUM_GAMES_PER_DAY = 20000;

// -------------------------------------------------------------------------------- open_database ()

function open_database ()
{
	// The environment variable is for trying this out away from the server.
	$path = getenv ('KARDLAND_STATS_DATABASE') ?: DATABASE_PATH;
	$database = new PDO ('sqlite:' . $path);
	$database->setAttribute (PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
	$database->setAttribute (PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
	$database->exec ('PRAGMA busy_timeout = 3000');

	// One row for each game begun. 'mine' lists the browsers of the site's author.
	$database->exec ('CREATE TABLE IF NOT EXISTS games (game_id TEXT PRIMARY KEY, player TEXT NOT NULL,
			game TEXT NOT NULL, day TEXT NOT NULL, won INTEGER NOT NULL DEFAULT 0)');
	$database->exec ('CREATE INDEX IF NOT EXISTS games_by_day ON games (day)');
	$database->exec ('CREATE TABLE IF NOT EXISTS mine (player TEXT PRIMARY KEY)');

	return $database;
}

// ------------------------------------------------------------------------------------ run_query ()

function run_query ($database, $sql, $values = [])
{
	$statement = $database->prepare ($sql);
	$statement->execute ($values);

	return $statement;
}

// --------------------------------------------------------------------------------- is_random_id ()
// The random numbers made by random_stats_id () in stats.js.

function is_random_id ($value)
{
	return is_string ($value) && (preg_match ('/^[0-9a-f]{32}$/D', $value) === 1);
}

// --------------------------------------------------------------------------------- record_event ()
// Returns the HTTP status: 204 when recorded, 400 for anything that isn't an event of ours.

function record_event ($event)
{
	if (!isset ($event['event'], $event['player']) || !is_random_id ($event['player']))
	{
		return 400;
	}

	if ($event['event'] === 'mine' || $event['event'] === 'not_mine')
	{
		$sql = ($event['event'] === 'mine') ? 'INSERT OR IGNORE INTO mine (player) VALUES (?)' :
				'DELETE FROM mine WHERE player = ?';
		run_query (open_database (), $sql, [$event['player']]);
		return 204;
	}

	if (($event['event'] !== 'begun' && $event['event'] !== 'won') || 
			!isset ($event['game'], $event['gameID']) || !in_array ($event['game'], GAMES, true) ||
			!is_random_id ($event['gameID']))
	{
		return 400;
	}

	$database = open_database ();
	$today = date ('Y-m-d');
	$gamesToday = run_query ($database, 'SELECT COUNT(*) FROM games WHERE day = ?', [$today])->fetchColumn ();

	// A win makes the row too, if word of the game's beginning was lost on the way.
	if ($gamesToday < MAXIMUM_GAMES_PER_DAY)
	{
		run_query ($database, 'INSERT OR IGNORE INTO games (game_id, player, game, day) VALUES (?, ?, ?, ?)',
				[$event['gameID'], $event['player'], $event['game'], $today]);
	}

	if ($event['event'] === 'won')
	{
		run_query ($database, 'UPDATE games SET won = 1 WHERE game_id = ? AND player = ? AND game = ?',
				[$event['gameID'], $event['player'], $event['game']]);
	}

	return 204;
}

// --------------------------------------------------------------------------------- totals_where ()
// The totals of the games that meet a condition ($where is always one of ours, never a visitor's).

function totals_where ($database, $where)
{
	$monthAgo = date ('Y-m-d', strtotime ('-29 days'));

	return [
		'players' => (int) run_query ($database, "SELECT COUNT(DISTINCT player) FROM games WHERE $where")->fetchColumn (),
		'recentPlayers' => (int) run_query ($database, "SELECT COUNT(DISTINCT player) FROM games WHERE $where
				AND day >= ?", [$monthAgo])->fetchColumn (),
		'games' => run_query ($database, "SELECT game, COUNT(*) AS begun, SUM(won) AS won,
				COUNT(DISTINCT player) AS players FROM games WHERE $where GROUP BY game")->fetchAll (),
		'days' => run_query ($database, "SELECT day, COUNT(*) AS begun, SUM(won) AS won,
				COUNT(DISTINCT player) AS players FROM games WHERE $where AND day >= ?
				GROUP BY day ORDER BY day", [$monthAgo])->fetchAll ()
	];
}

// -------------------------------------------------------------------------- json_text_for_value ()
// PHP's own json_encode () is often in a package of its own. This does for what's sent from
// here: numbers, null, plain text (days and the names of games), and arrays of those.

function json_text_for_value ($value)
{
	if (is_array ($value))
	{
		// Numbered from 0 (or empty), it's a list. Otherwise its keys are names.
		$isList = (array_keys ($value) === array_keys (array_values ($value)));
		$parts = [];
		foreach ($value as $key => $item)
		{
			$parts[] = ($isList ? '' : '"' . $key . '":') . json_text_for_value ($item);
		}
		return $isList ? '[' . implode (',', $parts) . ']' : '{' . implode (',', $parts) . '}';
	}

	if ($value === null)
	{
		return 'null';
	}

	return is_int ($value) ? (string) $value : '"' . addcslashes ($value, '"\\') . '"';
}

// -------------------------------------------------------------------------------------------- main

date_default_timezone_set (TIME_ZONE);
header ('Cache-Control: no-store');
header ('X-Robots-Tag: noindex');

try
{
	if ($_SERVER['REQUEST_METHOD'] === 'POST')
	{
		http_response_code (record_event ($_POST));
	}
	else
	{
		$database = open_database ();
		$totals = [
			'today' => date ('Y-m-d'),
			'since' => run_query ($database, 'SELECT MIN(day) FROM games')->fetchColumn () ?: null,
			'everyone' => totals_where ($database, '1'),
			'others' => totals_where ($database, 'player NOT IN (SELECT player FROM mine)')
		];
		header ('Content-Type: application/json');
		echo json_text_for_value ($totals);
	}
}
catch (Throwable $error)
{
	// The reason goes to the server's log, not to the visitor.
	error_log ('Kardland count.php: ' . $error->getMessage ());
	http_response_code (500);
}
