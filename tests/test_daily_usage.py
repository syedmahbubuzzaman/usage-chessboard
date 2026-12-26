import json
import os
import sys
import tempfile
import unittest
from datetime import timezone, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from daily_usage import collect

UTC = timezone.utc


def reply(id, at, model="claude-opus-5-6", out=100, session="s1", **usage):
    return {
        "type": "assistant", "timestamp": at, "requestId": "r" + id, "sessionId": session,
        "message": {"id": id, "model": model, "usage": {"output_tokens": out, **usage}},
    }


def prompt(at, kind="human", **extra):
    return {"type": "user", "timestamp": at, "sessionId": "s1", "origin": {"kind": kind},
            "message": {"content": "hi"}, **extra}


class CollectTest(unittest.TestCase):
    def days(self, *files, tz=UTC):
        with tempfile.TemporaryDirectory() as root:
            for i, rows in enumerate(files):
                folder = os.path.join(root, "project", "nested" if i else "")
                os.makedirs(folder, exist_ok=True)
                with open(os.path.join(folder, f"{i}.jsonl"), "w") as f:
                    for row in rows:
                        f.write((row if isinstance(row, str) else json.dumps(row)) + "\n")
            return collect(root, tz)

    def test_totals_a_day_by_model_and_hour(self):
        day = self.days([
            prompt("2026-12-23T09:00:00.000Z"),
            reply("a", "2026-12-23T09:01:00.000Z", out=100, input_tokens=5,
                  cache_creation_input_tokens=20, cache_read_input_tokens=300),
            reply("b", "2026-12-23T21:30:00.000Z", model="claude-sonnet-5-5", out=50),
        ])["2026-12-23"]
        self.assertEqual(day["prompts"], 1)
        self.assertEqual(day["replies"], 2)
        self.assertEqual(day["written"], 150)
        self.assertEqual(day["sent"], 25)
        self.assertEqual(day["reread"], 300)
        self.assertEqual(day["sessions"], 1)
        opus = day["models"]["claude-opus-5-6"]
        self.assertEqual((opus["written"], opus["replies"]), (100, 1))
        self.assertEqual(opus["hours"][9], 100)
        self.assertEqual(day["models"]["claude-sonnet-5-5"]["hours"][21], 50)

    def test_a_reply_saved_on_several_lines_counts_once(self):
        day = self.days(
            [reply("a", "2026-12-23T09:00:00Z", out=10), reply("a", "2026-12-23T09:00:01Z", out=40)],
            [reply("a", "2026-12-23T09:00:01Z", out=40)],
        )["2026-12-23"]
        self.assertEqual((day["replies"], day["written"]), (1, 40))

    def test_only_prompts_the_person_sent_count(self):
        day = self.days([
            prompt("2026-12-23T09:00:00Z"),
            prompt("2026-12-23T09:00:00Z", kind="task-notification"),
            prompt("2026-12-23T09:00:00Z", isMeta=True),
            prompt("2026-12-23T09:00:00Z", isSidechain=True),
            {"type": "user", "timestamp": "2026-12-23T09:00:00Z", "message": {"content": [{"type": "tool_result"}]}},
        ])["2026-12-23"]
        self.assertEqual(day["prompts"], 1)

    def test_a_scheduled_task_is_counted_apart_from_prompts(self):
        row = prompt("2026-12-10T09:00:00Z", kind="task-notification")
        row["origin"]["subkind"] = "scheduled-trigger"
        day = self.days([row])["2026-12-10"]
        self.assertEqual((day["prompts"], day["scheduled"]), (0, 1))

    def test_days_follow_the_local_clock(self):
        days = self.days([reply("a", "2026-12-24T02:00:00Z")], tz=timezone(timedelta(hours=-5)))
        self.assertEqual(list(days), ["2026-12-23"])
        self.assertEqual(days["2026-12-23"]["models"]["claude-opus-5-6"]["hours"][21], 100)

    def test_broken_lines_and_synthetic_replies_are_skipped(self):
        days = self.days(['{"type":"assistant", oops', "[]", "",
                          reply("x", "2026-12-23T09:00:00Z", model="<synthetic>"),
                          reply("y", "not a time")])
        self.assertEqual(days, {})

    def test_a_missing_folder_is_no_usage(self):
        self.assertEqual(collect("/nowhere/at/all", UTC), {})


if __name__ == "__main__":
    unittest.main()
