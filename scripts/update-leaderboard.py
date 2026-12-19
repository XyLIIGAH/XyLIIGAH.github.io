#!/usr/bin/env python3
"""
Обновляет leaderboard.json из GitHub Issues с результатами подготовки к зачёту.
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

MARKER_RE = re.compile(r"<!--\s*LEADERBOARD_JSON\s*(\{.*?\})\s*-->", re.DOTALL)
FENCE_RE = re.compile(r"```json\s*(\{.*?\})\s*```", re.DOTALL)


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


def compute_score(learned: int, mcq_pct: int, free_done: int, drills: int) -> int:
    return (
        learned * 5
        + mcq_pct * 4
        + min(free_done, 30) * 8
        + min(drills, 60) * 3
    )


def get_rank_title(score: int) -> str:
    if score >= 1100:
        return "Автомат на зачёте"
    if score >= 850:
        return "Мастер РМ"
    if score >= 550:
        return "Инженер"
    if score >= 300:
        return "Практик"
    if score >= 100:
        return "Студент"
    return "Новичок"


def parse_issue_payload(issue: dict) -> dict | None:
    title = str(issue.get("title") or "")
    body = str(issue.get("body") or "")
    if "[Рейтинг]" not in title and "LEADERBOARD_JSON" not in body:
        return None

    match = MARKER_RE.search(body) or FENCE_RE.search(body)
    if not match:
        return None

    try:
        raw = json.loads(match.group(1))
    except json.JSONDecodeError:
        return None

    if not isinstance(raw, dict):
        return None

    user_login = clean_text((issue.get("user") or {}).get("login", ""), 39)
    name = clean_text(raw.get("name") or user_login or "Студент", 28)
    if not name:
        return None

    group = clean_text(raw.get("group", ""), 20)
    learned = clamp_int(raw.get("learned", 0), 0, 108)
    mcq_pct = clamp_int(raw.get("mcqPct", 0), 0, 100)
    mcq_label = clean_text(raw.get("mcqLabel", f"{mcq_pct}%" if mcq_pct else "—"), 24)
    free_done = clamp_int(raw.get("freeDone", 0), 0, 500)
    drills = clamp_int(raw.get("drills", 0), 0, 1000)
    score = compute_score(learned, mcq_pct, free_done, drills)
    updated_at = str(issue.get("updated_at") or issue.get("created_at") or datetime.now(timezone.utc).isoformat())

    return {
        "key": f"gh:{user_login.lower()}" if user_login else f"name:{name.lower()}",
        "name": name,
        "group": group,
        "github": user_login,
        "learned": learned,
        "mcqPct": mcq_pct,
        "mcqLabel": mcq_label,
        "freeDone": free_done,
        "drills": drills,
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
        # Исключаем Pull Requests
        issues.extend(item for item in batch if "pull_request" not in item)
        if len(batch) < 100:
            break
    return issues


def load_existing_players() -> list[dict]:
    if not OUT.exists():
        return []
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        return data.get("players", []) if isinstance(data, dict) else []
    except (OSError, json.JSONDecodeError):
        return []


def merge_players(existing: list[dict], parsed: list[dict]) -> list[dict]:
    by_key: dict[str, dict] = {}

    for p in existing:
        if not isinstance(p, dict) or not p.get("name"):
            continue
        # Сохраняем ручные записи (без привязки к github), а github-записи пересобираем из Issues
        if p.get("manual"):
            key = f"manual:{str(p['name']).strip().lower()}"
            learned = clamp_int(p.get("learned", 0), 0, 108)
            mcq_pct = clamp_int(p.get("mcqPct", 0), 0, 100)
            free_done = clamp_int(p.get("freeDone", 0), 0, 500)
            drills = clamp_int(p.get("drills", 0), 0, 1000)
            score = compute_score(learned, mcq_pct, free_done, drills)
            by_key[key] = {
                "name": clean_text(p.get("name"), 28),
                "group": clean_text(p.get("group", ""), 20),
                "github": "",
                "learned": learned,
                "mcqPct": mcq_pct,
                "mcqLabel": clean_text(p.get("mcqLabel", f"{mcq_pct}%"), 24),
                "freeDone": free_done,
                "drills": drills,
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
        else:
            # Берём лучший результат игрока (при равенстве — более свежий)
            if (clean_entry["score"], clean_entry["updatedAt"]) >= (prev["score"], prev["updatedAt"]):
                by_key[key] = clean_entry

    players = list(by_key.values())
    players.sort(key=lambda p: (-p["score"], -p["learned"], -p["mcqPct"], p["name"].lower()))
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
        f"✅ Результат игрока **{parsed['name']}** добавлен в рейтинг подготовки!\n\n"
        f"- **Место:** {place_str}\n"
        f"- **Итоговый балл:** {parsed['score']} / 1360 ({parsed['rank']})\n"
        f"- **Выучено:** {parsed['learned']}/108 · **Тест:** {parsed['mcqLabel']} · **Ответы:** {parsed['freeDone']} · **Тренажёры:** {parsed['drills']}\n\n"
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
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "formula": {
            "learnedWeight": 5,
            "mcqPctWeight": 4,
            "freeWeight": 8,
            "freeCap": 30,
            "drillsWeight": 3,
            "drillsCap": 60,
            "maxScore": 1360,
        },
        "players": players,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} with {len(players)} player(s)")
    acknowledge_event_issue(players)


if __name__ == "__main__":
    main()
