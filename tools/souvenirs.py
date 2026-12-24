"""Refresh souvenirs.js: how often each hero won with each starting souvenir.

Runs once a day in GitHub Actions. Steam's match data has no souvenirs, but replays do. OpenDota lists the
matches that somebody already had processed, with their replay addresses, and that is free to read. This
picks event runs of 30 minutes or more from that list, reads the first minutes of each replay and keeps two
weeks of runs in a cache file.

  python3 tools/souvenirs.py souvenir-runs.jsonl.gz [--offline]
"""
import collections
import concurrent.futures
import gzip
import json
import math
import os
import pathlib
import random
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
META = json.loads((ROOT / "tools" / "meta.json").read_text())
API = "https://api.opendota.com/api/"
RUNS_PER_DAY = int(os.environ.get("RUNS_PER_DAY", 2000))
CALLS_LEFT = 300  # stop while this much of the free 3,000 calls a day is left
MIN_SECONDS = 30 * 60
MIN_SHOWN = 20  # leave out a hero's souvenir with fewer runs than this
DAYS = 14
FIRST_DAYS = 7  # how far back the first update looks
START_SECONDS = 10 * 60  # a souvenir that first shows up later than this wasn't the starting one
TIME_LIMIT = 100 * 60
REPLAY = re.compile(r"https?://replay\d+\.(valve\.net|dota2\.com\.cn)/570/\d+_\d+\.dem(\.bz2)?")


class OutOfCalls(Exception):
    pass


class OpenDota:
    left = 3000
    ready = 0.0

    def get(self, path, cost=1):
        for attempt in range(5):
            if self.left - cost < CALLS_LEFT:
                raise OutOfCalls
            time.sleep(max(0, self.ready - time.time()))
            self.ready = time.time() + 1.2 * cost  # 60 calls a minute
            request = urllib.request.Request(API + path, headers={"User-Agent": "midway-souvenirs"})
            try:
                with urllib.request.urlopen(request, timeout=90) as reply:
                    self.left = int(reply.headers.get("X-Rate-Limit-Remaining-Day", self.left - cost))
                    return json.load(reply)
            except urllib.error.HTTPError as error:
                self.left = int(error.headers.get("X-Rate-Limit-Remaining-Day", self.left - cost))
                if error.code == 404:
                    return None
                print(f"OpenDota answered {error.code}, waiting")
                time.sleep(60)
            except (OSError, ValueError):
                time.sleep(10 * (attempt + 1))
        return None

    def sql(self, query):
        return (self.get("explorer?sql=" + urllib.parse.quote(query), cost=10) or {}).get("rows") or []


def find_runs(api, since, known):
    """Yield ids of processed event runs that started after `since`, from random places in that time."""
    newest = api.get("publicMatches")[0]
    earlier = api.get(f"publicMatches?less_than_match_id={newest['match_id'] - 5_000_000}")[0]
    per_second = (newest["match_id"] - earlier["match_id"]) / max(3600, newest["start_time"] - earlier["start_time"])
    oldest = int(newest["match_id"] - per_second * (time.time() - since))
    empty = 0
    while empty < 8:
        ids, before = [], random.randint(oldest, newest["match_id"])
        for _ in range(5):
            page = api.get(f"parsedMatches?less_than_match_id={before}")
            if not page:
                break
            ids += [m["match_id"] for m in page]
            before = ids[-1]
        ids = [i for i in ids if i not in known]
        rows = ids and api.sql(
            "select match_id from public_matches where game_mode = 19 and lobby_type = 12"
            f" and duration >= {MIN_SECONDS} and match_id in ({','.join(map(str, ids))})")
        empty = 0 if rows else empty + 1
        for row in rows or []:
            if row["match_id"] not in known:
                known.add(row["match_id"])
                yield row["match_id"]


def read_replay(url):
    """The [hero, souvenir] pairs at the start of a replay. Stops downloading once every hero has one."""
    lines = b""
    with urllib.request.urlopen(url, timeout=60) as reply:
        chunk = reply.read(1 << 16)
        unpack = ["bzcat"] if chunk[:3] == b"BZh" else ["zstdcat"]
        first = subprocess.Popen(unpack, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        jars = ROOT / "tools" / "replay" / "target"
        reader = subprocess.Popen(
            ["java", "-Xmx1g", "-cp", f"{jars}/start-souvenirs.jar:{jars}/dependency/*", "souvenirs.StartSouvenirs"],
            stdin=first.stdout, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        first.stdout.close()
        try:
            while chunk and reader.poll() is None:
                first.stdin.write(chunk)
                chunk = reply.read(1 << 16)
        except BrokenPipeError:
            pass  # the reader has what it needs
        try:
            first.stdin.close()
        except BrokenPipeError:
            pass
        try:
            lines = reader.communicate(timeout=120)[0]
        finally:
            reader.kill()
            first.kill()
            first.wait()
    rows = [line.split() for line in lines.decode().splitlines()]
    return [[hero, souvenir] for hero, souvenir, second in rows if int(second) <= START_SECONDS]


def try_replay(url):
    try:
        return read_replay(url)
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def collect(runs):
    deadline = time.time() + TIME_LIMIT
    since = max((r[1] for r in runs.values()), default=0)
    # Overlap by a day, because runs get processed some time after they end.
    since = max(since - 86400, time.time() - FIRST_DAYS * 86400)
    api, jobs, unusable, failed = OpenDota(), [], 0, 0
    before = len(runs)
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        try:
            for match_id in find_runs(api, since, set(runs)):
                match = api.get(f"matches/{match_id}") or {}
                url = match.get("replay_url") or ""
                if not REPLAY.fullmatch(url) or "radiant_win" not in match:
                    unusable += 1
                    continue
                run = [match_id, match["start_time"], int(bool(match["radiant_win"]))]
                jobs.append((run, pool.submit(try_replay, url)))
                if len(jobs) >= RUNS_PER_DAY or time.time() > deadline:
                    break
        except OutOfCalls:
            print("Used today's free calls")
        for run, job in jobs:
            starts = job.result()
            failed += not starts
            if starts:
                runs[run[0]] = [*run, starts]
    print(f"{len(runs) - before} new runs, {unusable} without a replay address, {failed} unreadable, {api.left} calls left")


def rate(runs):
    """For each hero: runs, win rate, and [souvenir, runs, win rate, edge, clear] rows.

    Edge is the points above the hero's average, with small samples pulled toward zero. A hero has over
    30 souvenirs, so chance needs a higher bar than usual (2.6 standard errors) before a gap is "clear".
    """
    results = collections.defaultdict(lambda: collections.defaultdict(list))
    for _, _, won, starts in runs:
        for hero, souvenir in starts:
            if souvenir in META["souvenirs"]:
                results[hero][souvenir].append(won)
    out, found = {}, []
    for hero, by_souvenir in sorted(results.items()):
        n = sum(map(len, by_souvenir.values()))
        base = sum(map(sum, by_souvenir.values())) / n
        out[hero] = {"n": n, "b": round(100 * base, 1), "i": []}
        for souvenir, wins in by_souvenir.items():
            if len(wins) >= MIN_SHOWN and 0 < base < 1:
                win = sum(wins) / len(wins)
                found.append((hero, souvenir, len(wins), win, win - base, math.sqrt(base * (1 - base) / len(wins))))
    # How much souvenirs really differ, beyond what chance explains.
    weight = sum(1 / s**4 for *_, s in found)
    spread = max(1e-6, sum((e * e - s * s) / s**4 for *_, e, s in found) / weight) if found else 1e-6
    for hero, souvenir, n, win, e, s in found:
        out[hero]["i"].append([META["souvenirs"].index(souvenir), n, round(100 * win, 1),
                               round(100 * e * spread / (spread + s * s), 1), int(abs(e) > 2.6 * s)])
    for row in out.values():
        row["i"].sort(key=lambda r: (-r[3], r[0]))
    return out


def main():
    cache = pathlib.Path(sys.argv[1])
    runs = {}
    if cache.exists():
        with gzip.open(cache, "rt") as file:
            runs = {r[0]: r for r in map(json.loads, file)}
    if "--offline" not in sys.argv:
        collect(runs)
        runs = {k: r for k, r in runs.items() if r[1] >= time.time() - DAYS * 86400}
        with gzip.open(cache, "wt") as file:
            for row in sorted(runs.values()):
                file.write(json.dumps(row, separators=(",", ":")) + "\n")
    if not runs:
        sys.exit("No runs yet. souvenirs.js is unchanged.")
    day = lambda t: time.strftime("%Y-%m-%d", time.gmtime(t))
    starts = [r[1] for r in runs.values()]
    lines = ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in rate(sorted(runs.values())).items())
    (ROOT / "souvenirs.js").write_text(f"""// Written by tools/souvenirs.py from replays of public runs of 30 minutes or more.
// n = the hero's runs, b = their win rate, i = [place in the souvenir list, runs that started with it, win rate, edge, clear]
//   edge = points above b, small samples pulled toward 0, clear = 1 when the edge is larger than chance would explain
const SOUVENIR_STATS={{from:"{day(min(starts))}",to:"{day(max(starts))}",runs:{len(runs)},heroes:{{
{lines}
}}}};
""")
    print(f"Wrote souvenirs.js from {len(runs)} runs")


if __name__ == "__main__":
    main()
