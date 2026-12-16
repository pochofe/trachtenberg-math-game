# Trachtenberg Math Quest

A bright, kid-friendly web game (ages 8–12) that teaches mental multiplication with the Trachtenberg speed system.

**Live:** https://pochofe.github.io/trachtenberg-math-game/

## What's inside
- 7 levels in order: × 11, × 12, × 6, × 7, × 5, then × 9 and × 8 (advanced). Levels unlock in order.
- Each level has three modes:
  - **Learn**: an animated step-by-step walkthrough (padding zero, right to left, neighbor rule, carries).
  - **Practice**: guided problems where the child fills the answer digit by digit from the right, with hints that point to the rule.
  - **Challenge**: a 60-second timed round.
- Points, stars per level (Learn, Practice, Challenge), streaks, celebrations and gentle feedback for wrong answers.
- Progress is saved in the browser (localStorage). No accounts, no data collection, no ads.
- Home screen, level map and a "For parents" page that explains the method.

## Tech
Plain HTML, CSS and JavaScript. No build step. Hosted on GitHub Pages from `main`.

- `index.html`: page shell
- `styles.css`: styles
- `engine.js`: Trachtenberg step engine (shared with the verification script)
- `app.js`: game logic

Made by Connect Modo AI.
