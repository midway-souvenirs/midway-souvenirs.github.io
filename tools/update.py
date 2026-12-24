"""Refresh stats.js (how each hero did with each item in recent Midway of Madness runs) and builds.js
(a six-item build for each hero, put together from those numbers).

Runs once a day in GitHub Actions. It reads public matches from the Steam Web API, keeps a week of
runs in a cache file, and works out the numbers that the Items tab shows.

  STEAM_API_KEY=... python3 tools/update.py runs.jsonl.gz    collect new runs, then write both files
  python3 tools/update.py runs.jsonl.gz --offline            only write both files from the cache
"""
import collections
import gzip
import itertools
import json
import math
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
META = json.loads((ROOT / "tools" / "meta.json").read_text())
API = "https://api.steampowered.com/IDOTA2Match_570/"
GAME_MODE, LOBBY_TYPE = 19, 12  # event mode, Midway of Madness lobby
MIN_SECONDS = 30 * 60  # no shorter run is a win
MIN_HELD = 60  # rate an item only when at least this many runs ended with it
MIN_TOGETHER = 10  # two items can share a build only when at least this many runs ended with both
MIN_PRICE = 1400  # cheaper items don't belong in a finished build
DAYS = 7
PAGES_PER_DAY = 150  # pages of 100 matches, spread evenly over the time since the last update
PAUSE = 3.0  # seconds between requests
TIME_LIMIT = 80 * 60


class SteamError(Exception):
    pass


def steam(method, **params):
    query = urllib.parse.urlencode({**params, "key": os.environ["STEAM_API_KEY"].strip()})
    for attempt in range(6):
        time.sleep(PAUSE)
        try:
            with urllib.request.urlopen(f"{API}{method}/v1/?{query}", timeout=30) as reply:
                return json.load(reply)["result"].get("matches", [])
        except urllib.error.HTTPError as error:
            if error.code in (401, 403):
                raise SteamError("Steam refused the key. Check the STEAM_API_KEY secret.") from None
            print(f"Steam answered {error.code}, waiting")
        except (OSError, ValueError, KeyError):
            print("Steam gave no readable answer, waiting")
        time.sleep(15 * 2**attempt)
    raise SteamError("Steam did not answer after 6 tries.")


def compact(match):
    """Keep what the numbers need: id, start, length, won, and each hero with its final items."""
    players = []
    for p in match["players"]:
        hero = META["heroes"].get(str(p.get("hero_id")))
        if not hero:
            continue
        slots = [p.get(f"item_{n}") for n in range(6)] + [p.get(f"backpack_{n}") for n in range(3)]
        items = {META["ids"][str(i)] for i in slots if str(i) in META["ids"]}
        if p.get("aghanims_shard"):
            items.add("aghanims_shard")
        if p.get("aghanims_scepter"):
            items.add("ultimate_scepter")
        players.append([hero, sorted(items)])
    return [match["match_id"], match["start_time"], match["duration"], int(match["radiant_win"]), players]


def collect(runs, last_seq):
    """Add runs since last_seq, or from the past week the first time. Returns the newest sequence number."""
    deadline = time.time() + TIME_LIMIT
    newest = steam("GetMatchHistory", matches_requested=1)[0]["match_seq_num"]
    if not last_seq:
        # Find how fast sequence numbers grow, then step back a week.
        probe = steam("GetMatchHistoryBySequenceNum", start_at_match_seq_num=newest - 1_000_000, matches_requested=1)[0]
        per_second = 1_000_000 / max(3600, time.time() - probe["start_time"] - probe["duration"])
        last_seq = int(newest - per_second * 86400 * DAYS)
        pages = PAGES_PER_DAY * DAYS
    else:
        pages = PAGES_PER_DAY
    step = max(100, (newest - last_seq) // pages)
    found = 0
    # Newest first, so running out of time drops the oldest runs.
    for seq in range(newest - step, last_seq, -step):
        if time.time() > deadline:
            print("Out of time, using what was collected")
            break
        for match in steam("GetMatchHistoryBySequenceNum", start_at_match_seq_num=seq, matches_requested=100):
            if (match.get("game_mode"), match.get("lobby_type")) != (GAME_MODE, LOBBY_TYPE):
                continue
            if match.get("duration", 0) >= MIN_SECONDS:
                run = compact(match)
                found += run[0] not in runs
                runs[run[0]] = run
    print(f"{found} new runs")
    return newest


def by_hero(runs):
    """Every hero's (total item cost, won, items) rows."""
    builds = collections.defaultdict(list)
    for _, _, _, won, players in runs:
        for hero, items in players:
            builds[hero].append((sum(META["cost"].get(i, 0) for i in items), won, set(items)))
    return builds


def rate(builds):
    """For each hero: runs, win rate, and [item, runs held, win rate, edge, clear] rows.

    Edge compares runs with and without the item among runs of the same hero whose items cost about
    the same in total (ten equal groups), because richer teams both win more and own dearer items.
    """
    rated = set(META["rated"])
    heroes, edges = {}, []
    for hero, rows in builds.items():
        rows.sort(key=lambda r: r[0])
        n = len(rows)
        groups = [rows[g * n // 10:(g + 1) * n // 10] for g in range(10)]
        found = {}
        for item, held in collections.Counter(i for r in rows for i in r[2] if i in rated).items():
            if held < MIN_HELD:
                continue
            total = gain = variance = 0
            for group in groups:
                a = [r[1] for r in group if item in r[2]]
                b = [r[1] for r in group if item not in r[2]]
                if not a or not b:
                    continue
                p = (sum(a) + sum(b)) / len(group)
                total += len(a)
                gain += len(a) * (sum(a) / len(a) - sum(b) / len(b))
                variance += len(a) ** 2 * p * (1 - p) * (1 / len(a) + 1 / len(b))
            if not total or not variance:
                continue
            edge, error = gain / total, math.sqrt(variance) / total
            edges.append((edge, error))
            found[item] = (held, sum(r[1] for r in rows if item in r[2]) / held, edge, error)
        heroes[hero] = (n, sum(r[1] for r in rows) / n, found)
    # How much items really differ, so that small samples can be pulled toward zero.
    spread = max(1e-6, sum((e * e - s * s) / s**4 for e, s in edges) / sum(1 / s**4 for _, s in edges))
    out = {}
    for hero, (n, base, found) in sorted(heroes.items()):
        rows = [[item, held, round(win * 100, 1), round(100 * e * spread / (spread + s * s), 1), int(abs(e) > 1.96 * s)]
                for item, (held, win, e, s) in found.items()]
        out[hero] = {"n": n, "b": round(base * 100, 1), "i": sorted(rows, key=lambda r: (-r[3], r[0]))}
    return out


def is_boots(item):
    return item == "boots" or "boots" in META["parts"].get(item, ())


def best_six(rows, score):
    """The six finished items with the highest total score that fit together, then the next best three.

    They fit together when there is exactly one pair of boots and every two of them were really held
    together. Whole six-item combinations almost never repeat, so they can't be compared directly.
    """
    held = collections.Counter(i for r in rows for i in r[2])
    # An item is unfinished when this hero's runs also ended with something built from it.
    unfinished = {p for i, n in held.items() if n >= MIN_TOGETHER for p in META["parts"].get(i, ())}
    pool = [i for i in score if META["cost"][i] >= MIN_PRICE and i != "aghanims_shard" and i not in unfinished]
    pool.sort(key=lambda i: (-score[i], i))
    together = collections.Counter()
    for r in rows:
        together.update(itertools.combinations(sorted(r[2].intersection(pool)), 2))
    fits = lambda a, b: together[min(a, b), max(a, b)] >= MIN_TOGETHER and not (is_boots(a) and is_boots(b))
    best, best_total = [], -math.inf

    def extend(chosen, start, total):
        nonlocal best, best_total
        if len(chosen) == 6:
            if total > best_total and any(map(is_boots, chosen)):
                best, best_total = chosen, total
            return
        for n in range(start, len(pool)):
            if total + score[pool[n]] * (6 - len(chosen)) <= best_total:
                return  # the pool is sorted, so nothing later can catch up
            if all(fits(pool[n], c) for c in chosen):
                extend([*chosen, pool[n]], n + 1, total + score[pool[n]])

    extend([], 0, 0)
    spare = [i for i in pool if best and i not in best and not is_boots(i) and score[i] > 0][:3]
    return [best, spare]


def edges_of(rating):
    return {r[0]: r[3] for r in rating}


def check_builds(builds, score):
    """How much more often runs won with three or more of their hero's six, against similar spending.

    Each quarter of the runs is judged with builds chosen from the other three quarters.
    """
    count = gain = 0
    for part in range(4):
        seen = {h: [r for n, r in enumerate(rows) if n % 4 != part] for h, rows in builds.items()}
        for hero, rating in rate(seen).items():
            six = set(best_six(seen[hero], score(rating["i"]))[0])
            rows = sorted((r for n, r in enumerate(builds[hero]) if n % 4 == part), key=lambda r: r[0])
            for g in range(10):
                group = rows[g * len(rows) // 10:(g + 1) * len(rows) // 10]
                a = [r[1] for r in group if len(r[2] & six) >= 3]
                b = [r[1] for r in group if len(r[2] & six) < 3]
                if a and b:
                    count += len(a)
                    gain += sum(a) - len(a) * sum(b) / len(b)
    return count, round(100 * gain / max(1, count), 1)


def main():
    cache = pathlib.Path(sys.argv[1])
    offline = "--offline" in sys.argv
    runs, last_seq = {}, 0
    if cache.exists():
        with gzip.open(cache, "rt") as file:
            last_seq = json.loads(next(file))["last_seq"]
            runs = {r[0]: r for r in map(json.loads, file)}
    if not offline:
        last_seq = collect(runs, last_seq)
        oldest = time.time() - DAYS * 86400
        runs = {k: r for k, r in runs.items() if r[1] >= oldest}
        with gzip.open(cache, "wt") as file:
            for row in [{"last_seq": last_seq}, *sorted(runs.values())]:
                file.write(json.dumps(row, separators=(",", ":")) + "\n")
    if len(runs) < 2000:
        sys.exit(f"Only {len(runs)} runs, too few to publish. The files are unchanged.")
    day = lambda t: time.strftime("%Y-%m-%d", time.gmtime(t))
    starts = [r[1] for r in runs.values()]
    lines = lambda d: ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in d.items())
    # Sorted, so the same runs always give the same files.
    builds = by_hero(sorted(runs.values()))
    ratings = rate(builds)
    sixes = {hero: best_six(builds[hero], edges_of(rating["i"])) for hero, rating in ratings.items()}
    (ROOT / "stats.js").write_text(f"""// Written by tools/update.py. Counted from public runs of 30 minutes or more.
// n = runs, b = win rate, i = [item, runs that ended with it, win rate, edge, clear]
//   edge = points above runs of the same hero with a similar total spent on items, small samples pulled toward 0
//   clear = 1 when the edge is larger than chance would explain
const ITEM_STATS={{from:"{day(min(starts))}",to:"{day(max(starts))}",runs:{len(runs)},heroes:{{
{lines(ratings)}
}}}};
""")
    count, gain = check_builds(builds, edges_of)
    # The same check on each hero's most common finished items shows how much comes from any finished build.
    _, common = check_builds(builds, lambda rating: {r[0]: r[1] for r in rating})
    check = json.dumps({"n": count, "e": gain, "c": common}, separators=(",", ":"))
    (ROOT / "builds.js").write_text(f"""// Written by tools/update.py from the same runs as stats.js.
// heroes = [[six items], [next best three]]
// check: n = runs that ended with three or more of their hero's six, e = their points above runs with similar spending,
//   c = the same points for each hero's six most common finished items. Only runs not used to choose the six are counted.
const ITEM_BUILDS={{check:{check},heroes:{{
{lines(sixes)}
}}}};
""")
    print(f"Wrote stats.js and builds.js from {len(runs)} runs")


if __name__ == "__main__":
    try:
        main()
    except SteamError as error:
        sys.exit(str(error))
