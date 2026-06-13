# LinkedIn Games — Family Edition

A local clone of all LinkedIn daily puzzle games for **Dad**, **George**, and **Grace**. One shared daily puzzle set per day — everyone plays the same puzzles, with separate scores, times, and hint tracking.

## Games included

| Game | Description |
|------|-------------|
| **Wend** | Weave words through a letter grid |
| **Patches** | Fill the grid with shaped patches |
| **Mini Sudoku** | 6×6 sudoku |
| **Zip** | Complete a path through every cell |
| **Tango** | Balance suns and moons on a 6×6 grid |
| **Queens** | Place crowns in rows, columns, and regions |
| **Pinpoint** | Guess the word category |
| **Crossclimb** | Trivia word ladder |

## Features

- **3 players**: Dad, George, Grace — switch anytime via the profile chip
- **Daily puzzles**: Same puzzles for everyone, seeded by date (resets each calendar day)
- **Stats tracked**: Solve time, hints used, streaks
- **Leaderboards**: Compare all three players per game per day
- **100% local**: No server — data stored in `localStorage`
- **Copy results**: Share your score to clipboard

## How to play

Open `index.html` in any modern browser (Chrome, Safari, Firefox, Edge):

```bash
open index.html
```

Or double-click `index.html` in Finder.

> All files are static HTML/JS/CSS — no install or server required.

## Deploy to Vercel

This is a static site — no build step required.

1. Push the repo to GitHub.
2. In [Vercel](https://vercel.com), **Add New Project** → import the repo.
3. Leave **Build Command** empty and set **Output Directory** to `.` (root).
4. Deploy. The app uses hash routing (`#/play/zip`), so open the root URL.

`vercel.json` sets cache headers for JS/CSS. Scores persist in each browser via `localStorage`.

## Data

All progress is saved in your browser's `localStorage` under the key `linkedin_games_family`. Clearing browser data will reset scores.

To reset all data, open the browser console on the games page and run:

```js
GameStorage.clearAll(); location.reload();
```

## Note

Puzzles are **generated locally** from the date seed — they won't match LinkedIn's exact daily puzzles, but mechanics and daily-reset behavior mirror the real games. This lets your whole family play the same fresh set every day without needing multiple LinkedIn accounts.
