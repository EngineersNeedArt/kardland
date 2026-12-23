#!/usr/bin/python3
"""Kardland's stats: turns the log of games played into the totals stats.html shows.

The games (scripts/stats.js) ask for /count.txt?event=begun&game=..., and Apache notes each of those
requests in a log of its own, without the IP address (kardland_count_vhost.conf). This script, run
every few minutes by kardland-count.timer, adds what's in the log to a SQLite database and writes
the totals to stats.json in the site's folder. Visitors can't reach it: they only ever cause a line
to be written to a log.

It keeps no note of how far it has read. It reads the log from the start each time, and the older
logs logrotate has kept, because reading a line again changes nothing: a game is recorded once,
however often it's seen. So a missed run, or one while the logs are being rotated, does no harm.

Paths may be given instead of those below, to try it out: kardland_count.py log database json
"""

import glob
import json
import os
import re
import sqlite3
import sys
import time

LOG_PATH = '/var/log/httpd/kardland_count_log'
DATABASE_PATH = '/var/lib/kardland-stats/stats.sqlite'
JSON_PATH = '/var/www/html/kardland/stats.json'

# A game belongs to the day it was begun in this time zone.
TIME_ZONE = 'America/Chicago'

DAYS_IN_CHART = 30

# The games there are. Add a new game's name here (the one its script gives count_game_begun ()).
GAMES = {'BAKERSDOZEN', 'CANFIELD', 'COBWEB', 'EIGHTOFF', 'FORTYTHIEVES', 'FREECELL', 'GOLF',
         'KLONDIKE', 'KLONDIKEEASY', 'MONTANA', 'PYRAMID', 'SCORPION', 'YUKON'}

# A line is the time in seconds, the method and the query, just as stats.js and statspage.js put it
# together. Anyone can ask for count.txt with anything after it, so whatever doesn't match exactly is
# passed over. The games send POST; a GET is someone, or a crawler, looking at the file.
GAME_LINE = re.compile(r'(\d{1,11}) POST \?event=(begun|won)&game=([A-Z]{1,20})'
                       r'&gameID=([0-9a-f]{32})&player=([0-9a-f]{32})\n', re.ASCII)
MINE_LINE = re.compile(r'(\d{1,11}) POST \?event=(mine|not_mine)&player=([0-9a-f]{32})\n', re.ASCII)


def day_string(seconds):
    return time.strftime('%Y-%m-%d', time.localtime(seconds))


def open_database(path):
    database = sqlite3.connect(path, timeout=10)
    # One row for each game begun. 'mine' lists the browsers of the site's author.
    database.execute('CREATE TABLE IF NOT EXISTS games (game_id TEXT PRIMARY KEY, player TEXT NOT NULL,'
                     ' game TEXT NOT NULL, day TEXT NOT NULL, won INTEGER NOT NULL DEFAULT 0)')
    database.execute('CREATE INDEX IF NOT EXISTS games_by_day ON games (day)')
    database.execute('CREATE TABLE IF NOT EXISTS mine (player TEXT PRIMARY KEY)')
    return database


def record_line(database, line):
    match = GAME_LINE.fullmatch(line)
    if match and match.group(3) in GAMES:
        seconds, event, game, game_id, player = match.groups()
        # A win makes the row too, if word of the game's beginning was lost on the way.
        database.execute('INSERT OR IGNORE INTO games (game_id, player, game, day) VALUES (?, ?, ?, ?)',
                         (game_id, player, game, day_string(int(seconds))))
        if event == 'won':
            database.execute('UPDATE games SET won = 1 WHERE game_id = ? AND player = ? AND game = ?',
                             (game_id, player, game))
        return

    match = MINE_LINE.fullmatch(line)
    if match:
        if match.group(2) == 'mine':
            database.execute('INSERT OR IGNORE INTO mine (player) VALUES (?)', (match.group(3),))
        else:
            database.execute('DELETE FROM mine WHERE player = ?', (match.group(3),))


def log_paths(path):
    """The logs to read, oldest first: rotated ones are named with their date (…_log-20261227)."""
    rotated = [name for name in glob.glob(glob.escape(path) + '-*') if re.search(r'-\d{8,}$', name)]
    return sorted(rotated) + [path]


def read_logs(database, path):
    for name in log_paths(path):
        try:
            with open(name, encoding='ascii', errors='replace', newline='\n') as log:
                for line in log:
                    record_line(database, line)
        except FileNotFoundError:
            # No game played yet, or the log was rotated this instant. The next run will find it.
            pass


def totals_where(database, where):
    """The totals of the games that meet a condition ('where' is always one of ours)."""
    month_ago = day_string(time.mktime(time.localtime()[:2] + (time.localtime()[2] - DAYS_IN_CHART + 1,
                                                               12, 0, 0, 0, 0, -1)))
    columns = 'COUNT(*), SUM(won), COUNT(DISTINCT player)'

    def one_count(condition, *values):
        return database.execute('SELECT COUNT(DISTINCT player) FROM games WHERE ' + condition, values).fetchone()[0]

    def rows(name, condition, *values):
        found = database.execute('SELECT {0}, {1} FROM games WHERE {2} GROUP BY {0} ORDER BY {0}'.format(
            name, columns, condition), values)
        return [{name: row[0], 'begun': row[1], 'won': row[2], 'players': row[3]} for row in found]

    return {
        'players': one_count(where),
        'recentPlayers': one_count(where + ' AND day >= ?', month_ago),
        'games': rows('game', where),
        'days': rows('day', where + ' AND day >= ?', month_ago)
    }


def write_totals(database, path):
    totals = {
        'updated': int(time.time()),
        'today': day_string(time.time()),
        'since': database.execute('SELECT MIN(day) FROM games').fetchone()[0],
        'everyone': totals_where(database, '1'),
        'others': totals_where(database, 'player NOT IN (SELECT player FROM mine)')
    }

    # Written beside the old file, then put in its place, so nobody is ever sent half a file.
    with open(path + '.new', 'w', encoding='ascii') as file:
        json.dump(totals, file)
    os.chmod(path + '.new', 0o644)
    os.replace(path + '.new', path)


def main():
    log, database_path, json_path = sys.argv[1:] or (LOG_PATH, DATABASE_PATH, JSON_PATH)
    os.environ['TZ'] = TIME_ZONE
    time.tzset()

    database = open_database(database_path)
    with database:
        read_logs(database, log)
    write_totals(database, json_path)
    database.close()


if __name__ == '__main__':
    main()
