#!/usr/bin/env python3
"""
Обновляет leaderboard.json из GitHub Issues с результатами подготовки к зачёту по Военной истории.
Запускается автоматически из .github/workflows/leaderboard.yml (или локально).
"""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "leaderboard.json"

REPO = os.environ.get("GITHUB_REPOSITORY", "XyLIIGAH/XyLIIGAH.github.io")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
EVENT_PATH = os.environ.get("GITHUB_EVENT_PATH", "")

MARKER_RE = re.compile(r"<!--\s*LEADERBOARD_VH_JSON\s*(\{.*?\})\s*-->", re.DOTALL)


def clamp_int(value, lo: int, hi: int) -> int:
    try:
        n = int(round(float(value)))
    except (TypeError, ValueError):
        return lo
    return max(lo, min(hi, n))


def clean_text(value: str, max_len: int) -> str:
    text = re.sub(r"\s+", " ", str(value or "")).strip()
    text = re.sub(r"[<>`]", "", text)
    return text[:max_len]


def compute_score(learned: int, battles: int, quiz_pct: int, duel_wins: int) -> int:
    return (
        learned * 15
        + battles * 20
        + quiz_pct * 3
        + min(duel_wins, 30) * 7
    )


def get_rank_title(score: int) -> str:
    if score >= 1150:
        return "Генералиссимус"
    if score >= 850:
        return "Фельдмаршал"
    if score >= 550:
        return "Полководец"
    if score >= 300:
        return "Комдив"
    if score >= 100:
        return "Курсант"
    return "Новобранец"


def parse_issue_payload(issue: dict) -> dict | None:
    title = str(issue.get("title") or "")
    body = str(issue.get("body") or "")
    if "[Рейтинг ВИ]" not in title and "LEADERBOARD_VH_JSON" not in body:
        return None

    match = MARKER_RE.search(body)
    if not match:
        return None

    try:
        raw = json.loads(match.group(1))
    except json.JSONDecodeError:
        return None

    if not isinstance(raw, dict):
        return None

    user_login = clean_text((issue.get("user") or {}).get("login", ""), 39)
    name = clean_text(raw.get("name") or user_login or "Курсант", 28)
    if not name:
        return None

    group = clean_text(raw.get("group", ""), 20)
    learned = clamp_int(raw.get("learned", 0), 0, 38)
    battles = clamp_int(raw.get("battles", 0), 0, 16)
    quiz_pct = clamp_int(raw.get("quizPct", 0), 0, 100)
    quiz_label = clean_text(raw.get("quizLabel", f"{quiz_pct}%" if quiz_pct else "—"), 24)
    duel_wins = clamp_int(raw.get("duelWins", 0), 0, 500)
    score = compute_score(learned, battles, quiz_pct, duel_wins)
    updated_at = str(issue.get("updated_at") or issue.get("created_at") or datetime.now(timezone.utc).isoformat())

    return {
        "key": f"gh:{user_login.lower()}" if user_login else f"name:{name.lower()}",
        "name": name,
        "group": group,
        "github": user_login,
        "learned": learned,
        "battles": battles,
        "quizPct": quiz_pct,
        "quizLabel": quiz_label,
        "duelWins": duel_wins,
        "score": score,
        "rank": get_rank_title(score),
        "updatedAt": updated_at,
    }


def gh_request(url: str, method: str = "GET", payload: dict | None = None):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "XyLIIGAH-leaderboard-bot",
    }
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else None


def fetch_all_issues() -> list[dict]:
    issues: list[dict] = []
    for page in range(1, 6):
        url = f"https://api.github.com/repos/{REPO}/issues?state=all&per_page=100&page={page}"
        batch = gh_request(url)
        if not batch:
            break
        issues.extend(item for item in batch if "pull_request" not in item)
        if len(batch) < 100:
            break
    return issues


def load_existing_players() -> list[dict]:
    if not OUT.exists():
        return []
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        if isinstance(data, dict) and data.get("subject") == "military-history":
            return data.get("players", [])
        return []
    except (OSError, json.JSONDecodeError):
        return []


def merge_players(existing: list[dict], parsed: list[dict]) -> list[dict]:
    by_key: dict[str, dict] = {}

    for p in existing:
        if not isinstance(p, dict) or not p.get("name"):
            continue
        if p.get("manual"):
            key = f"manual:{str(p['name']).strip().lower()}"
            learned = clamp_int(p.get("learned", 0), 0, 38)
            battles = clamp_int(p.get("battles", 0), 0, 16)
            quiz_pct = clamp_int(p.get("quizPct", 0), 0, 100)
            duel_wins = clamp_int(p.get("duelWins", 0), 0, 500)
            score = compute_score(learned, battles, quiz_pct, duel_wins)
            by_key[key] = {
                "name": clean_text(p.get("name"), 28),
                "group": clean_text(p.get("group", ""), 20),
                "github": "",
                "learned": learned,
                "battles": battles,
                "quizPct": quiz_pct,
                "quizLabel": clean_text(p.get("quizLabel", f"{quiz_pct}%"), 24),
                "duelWins": duel_wins,
                "score": score,
                "rank": get_rank_title(score),
                "updatedAt": str(p.get("updatedAt") or ""),
                "manual": True,
            }

    for entry in parsed:
        key = entry["key"]
        prev = by_key.get(key)
        clean_entry = {k: v for k, v in entry.items() if k != "key"}
        if prev is None:
            by_key[key] = clean_entry
        elif (clean_entry["score"], clean_entry["updatedAt"]) >= (prev["score"], prev["updatedAt"]):
            by_key[key] = clean_entry

    players = list(by_key.values())
    players.sort(key=lambda p: (-p["score"], -p["learned"], -p["battles"], p["name"].lower()))
    return players


def acknowledge_event_issue(players: list[dict]) -> None:
    if not TOKEN or not EVENT_PATH or not Path(EVENT_PATH).exists():
        return
    try:
        event = json.loads(Path(EVENT_PATH).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return

    issue = event.get("issue")
    if not issue or issue.get("state") == "closed":
        return

    parsed = parse_issue_payload(issue)
    if not parsed:
        return

    issue_num = issue["number"]
    place = next(
        (i + 1 for i, p in enumerate(players) if (p.get("github") and p["github"].lower() == parsed["github"].lower()) or p["name"].lower() == parsed["name"].lower()),
        None,
    )
    place_str = f"#{place}" if place else "в таблице"

    try:
        gh_request(
            f"https://api.github.com/repos/{REPO}/issues/{issue_num}/labels",
            method="POST",
            payload={"labels": ["leaderboard"]},
        )
    except urllib.error.HTTPError:
        pass

    comment = (
        f"✅ Результат игрока **{parsed['name']}** добавлен в рейтинг по Военной истории!\n\n"
        f"- **Место:** {place_str}\n"
        f"- **Итоговый балл:** {parsed['score']} / 1400 ({parsed['rank']})\n"
        f"- **Вопросы:** {parsed['learned']}/38 · **Битвы:** {parsed['battles']}/16 · **Блиц:** {parsed['quizLabel']} · **Дуэль:** {parsed['duelWins']}\n\n"
        f"Issue закрыто автоматически, чтобы не засорять список задач."
    )
    try:
        gh_request(
            f"https://api.github.com/repos/{REPO}/issues/{issue_num}/comments",
            method="POST",
            payload={"body": comment},
        )
        gh_request(
            f"https://api.github.com/repos/{REPO}/issues/{issue_num}",
            method="PATCH",
            payload={"state": "closed"},
        )
    except urllib.error.HTTPError as err:
        print(f"Warning: could not comment/close issue #{issue_num}: {err}")


def main() -> None:
    existing = load_existing_players()
    issues = fetch_all_issues()
    parsed = [entry for issue in issues if (entry := parse_issue_payload(issue)) is not None]
    players = merge_players(existing, parsed)

    payload = {
        "subject": "military-history",
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "formula": {
            "learnedWeight": 15,
            "battlesWeight": 20,
            "quizPctWeight": 3,
            "duelWinsWeight": 7,
            "duelWinsCap": 30,
            "maxScore": 1400,
        },
        "players": players,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} with {len(players)} player(s)")
    acknowledge_event_issue(players)


if __name__ == "__main__":
    main()
