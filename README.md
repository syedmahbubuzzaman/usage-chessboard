# Usage chessboard

A panel for the Claude app that shows a month of your Claude Code usage as a chessboard calendar. It opens with each session.

<img src="docs/month.webp" width="604" alt="A month as a chessboard of glass blocks. Busy days are thick, bright mint blocks with a glow, quiet days are dark green, and unused days are clear or smoked glass. A slab above shows the month's total, its models and a graph of each day.">

The numbers in these pictures are made up. They are drawn by the mod's own code outside the app, so small details can differ.

## Install

In a terminal session of Claude Code:

```
/plugin install usage-chessboard --marketplace syedmahbubuzzaman/usage-chessboard
```

From a shell:

```bash
claude plugin install usage-chessboard --marketplace syedmahbubuzzaman/usage-chessboard
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `syedmahbubuzzaman/usage-chessboard`, then **Add plugin**.

Needs Python 3. Made and tested on macOS.

## What you see

- **Each glass block** is a day: tokens Claude wrote and how many prompts you sent. The busier the day, compared with the month's busiest, the thicker the block and the brighter its mint glow. Days when only a scheduled task ran say "scheduled" ("auto" in a narrow panel).
- **Hover over a block** and it lifts, with that day's graph lit inside. Its models, prompts, replies and hourly graph show on the slab above the board. **Click it** to keep it open, and click again to let it go.

  <img src="docs/day.webp" width="604" alt="November 19 held open: its block is lifted with a small graph inside, and the slab shows that day's tokens, models and hourly graph.">

- **`[` and `]`** move between months while the panel has the keyboard, or click the month's name.
- **Plan limits** are the two bars below the board. They turn orange at 80% and red at 95%.
- Type `/usage-chessboard` to open the panel again after closing it.

## What it counts

Claude Code sessions saved on this computer (`~/.claude/projects`). Chats on claude.ai and cloud sessions are not saved here, so they are not counted. Claude Code deletes old session records, so the panel keeps its own copy of each day's totals. Only counts are kept, never message text, and nothing is sent anywhere.

## How it is made

- `scripts/daily_usage.py` reads the session records and prints totals per day.
- `hooks/register.tsx` opens the panel and keeps its values; `hooks/view.tsx` draws it.
- `hooks/theme.ts` is the design system: every color, the glass and the spacing steps. `hooks/glass.ts` draws the glass. `hooks/usage.ts` has the dates and numbers, `hooks/graph.ts` the graphs.
- `previous-look/` holds the earlier looks: `flat/` (before the glass), `amber-glass/` and `blue-glass/` (the same glass in other colors).

After an edit, start a new session to see it.

```bash
python3 -m unittest tests/test_daily_usage.py
```

```bash
claude plugin test .
```

## License

MIT, see [LICENSE](LICENSE).
