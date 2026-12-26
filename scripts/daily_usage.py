"""Totals Claude Code usage per local day from the session records on this computer.

Prints JSON: { today, days: { "2026-12-23": { prompts, scheduled, replies, sessions,
written, sent, reread, models: { id: { written, replies, hours: [24 numbers] } } } } }

Only counts leave this script. Message text is never kept or printed.
"""
import glob
import json
import os
import sys
from datetime import datetime


def local_time(stamp, tz):
    try:
        return datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone(tz)
    except (AttributeError, ValueError):
        return None


def prompt_kind(row):
    """"prompts" for one the person sent, "scheduled" for a scheduled task's, else None."""
    origin = row.get("origin")
    if not isinstance(origin, dict) or row.get("isMeta") or row.get("isSidechain"):
        return None
    if origin.get("kind") == "human":
        return "prompts"
    return "scheduled" if origin.get("subkind") == "scheduled-trigger" else None


def rows(root):
    for path in glob.glob(os.path.join(root, "**", "*.jsonl"), recursive=True):
        try:
            with open(path, encoding="utf-8", errors="ignore") as lines:
                for line in lines:
                    try:
                        row = json.loads(line)
                    except ValueError:
                        continue
                    if isinstance(row, dict):
                        yield row
        except OSError:
            continue


def collect(root, tz=None):
    prompts, replies = {}, {}
    for row in rows(root):
        kind = row.get("type")
        if kind == "user" and prompt_kind(row):
            at = local_time(row.get("timestamp"), tz)
            if at:
                # A resumed or forked session copies earlier rows, so count each once.
                prompts[row.get("uuid") or (row.get("sessionId"), row["timestamp"])] = (at, prompt_kind(row))
        elif kind == "assistant":
            message = row.get("message") or {}
            usage, model = message.get("usage"), message.get("model")
            at = local_time(row.get("timestamp"), tz)
            if not usage or not at or not model or model == "<synthetic>":
                continue
            # One reply is saved on several lines; keep the most complete one.
            key = (message.get("id"), row.get("requestId"))
            seen = replies.get(key)
            if not seen or (usage.get("output_tokens") or 0) > (seen[2].get("output_tokens") or 0):
                replies[key] = (at, model, usage, row.get("sessionId"))

    days, sessions = {}, {}

    def day_of(at):
        return days.setdefault(at.strftime("%Y-%m-%d"), {
            "prompts": 0, "scheduled": 0, "replies": 0, "sessions": 0,
            "written": 0, "sent": 0, "reread": 0, "models": {},
        })

    for at, kind in prompts.values():
        day_of(at)[kind] += 1
    for at, model, usage, session in replies.values():
        day = day_of(at)
        written = usage.get("output_tokens") or 0
        day["replies"] += 1
        day["written"] += written
        day["sent"] += (usage.get("input_tokens") or 0) + (usage.get("cache_creation_input_tokens") or 0)
        day["reread"] += usage.get("cache_read_input_tokens") or 0
        entry = day["models"].setdefault(model, {"written": 0, "replies": 0, "hours": [0] * 24})
        entry["written"] += written
        entry["replies"] += 1
        entry["hours"][at.hour] += written
        sessions.setdefault(at.strftime("%Y-%m-%d"), set()).add(session)
    for date, ids in sessions.items():
        days[date]["sessions"] = len(ids)
    return dict(sorted(days.items()))


if __name__ == "__main__":
    base = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    json.dump({
        "today": datetime.now().strftime("%Y-%m-%d"),
        "days": collect(os.path.join(base, "projects")),
    }, sys.stdout, separators=(",", ":"))
