# Usage Chessboard

A panel for Claude Code that shows a month of your usage as a chessboard calendar made of glass. The busier the day, the thicker its block and the brighter it glows. The panel opens with each session.

![A month as a chessboard of glass blocks. Busy days are thick, bright mint blocks with a glow, quiet days are dark green, and unused days are clear or smoked glass. A slab above shows the month's total, its models and a graph of each day.](docs/month.webp)

The numbers in these pictures are made up. They are drawn by the mod's own code outside the app, so small details can differ.

## Install

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `syedmahbubuzzaman/usage-chessboard`, then **Add plugin**.

In a terminal session of Claude Code:

```
/plugin install usage-chessboard --marketplace syedmahbubuzzaman/usage-chessboard
```

From a shell:

```bash
claude plugin install usage-chessboard --marketplace syedmahbubuzzaman/usage-chessboard
```

There is nothing to set up. The calendar starts empty and fills from the day you install it.

## What you can do with it

1. **See which days were busy.** Look at the board: each block shows the tokens Claude wrote and the prompts you sent that day. A day when only a scheduled task ran says "scheduled" ("auto" in a narrow panel).
2. **Find out what a day went on.** Point at a block. It lifts with that day's graph inside, and the slab above shows its models, prompts, replies and hours. Click to keep it open, and click again to let it go.
3. **Check whether you are close to a limit.** The two tubes below the board are your 5-hour and weekly plan limits. They turn orange at 80% and red at 95%.
4. **Look back at an earlier month.** Click the month's name, or press `[` and `]` while the panel has the keyboard.

Type `/usage-chessboard` to open the panel again after closing it.

![November 19 held open: its block is lifted with a small graph inside, and the slab shows that day's tokens, models and hourly graph.](docs/day.webp)

## What it counts

- **A reply** counts when it finishes: Claude Code tells the mod the model and how many tokens it wrote. Replies by subagents count too. A reply you stop early may not be counted.
- **A prompt** counts when you send it. Notifications and messages from other sessions do not.
- Every Claude Code session on this computer where the mod is on adds to the same calendar. Chats on claude.ai, and Claude Code on another computer, are not counted.

## Privacy

- The mod keeps numbers only: for each day, how many prompts and replies there were, and the tokens each model wrote in each hour.
- It does not keep, copy or send the text of your prompts or of Claude's replies, and it does not open your saved chats.
- The numbers stay on this computer, in Claude Code's own storage for the mod. Nothing is sent anywhere, and the mod connects to nothing.
- It runs no other programs. While a session is open it reads its own totals and your plan limits from Claude Code every 10 minutes and after each prompt and reply.
- The totals stay until you delete them. They are in the file whose name begins with "usage-chessboard" in the folder `plugins/store` of your Claude Code settings folder.

## If something looks wrong

- **The panel is not there:** type `/usage-chessboard`.
- **The calendar is empty:** it fills as replies finish, starting from the day you installed it.
- **It says it couldn't open your totals:** press **Try again**. If that does not help, [open an issue](https://github.com/syedmahbubuzzaman/usage-chessboard/issues).

## How it is made

- `hooks/register.tsx` listens for prompts and finished replies, keeps the totals and opens the panel.
- `hooks/view.tsx` draws the panel, `hooks/glass.ts` the glass and `hooks/graph.ts` the graphs.
- `hooks/theme.ts` is the design system: every color, the glass and the spacing steps.
- `hooks/usage.ts` has the dates, the numbers and the counting.

Run the tests with:

```bash
claude plugin test .
```

## License

MIT, see [LICENSE](LICENSE).
