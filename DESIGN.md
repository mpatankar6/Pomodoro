Create a Pomodoro Timer Web App that I intend for personal use only

## Stack
Fully static web app. No dev server required, no bundler, just static assets. Just HTML, JavaScript, and CSS. No dependencies. I should be able to open an index.html in my browser and it should just work. It should be completely offline, no fetch() calls.

## Requirements
- A UI with a timer that follows default pomodoro intervals.
- It should display also the accumulated total working time.
- I should be able to pause or reset the timer at any time.
- When a phase ends, an alarm sound should play. It should play until I dismiss it. Once I dismiss it, the next phase should start automatically. The alarm is generated via the Web Audio API (no external audio files) — a looping synthesized tone that is loud and attention-grabbing.
- The current timer status, including the current phase and remaining duration of the phase is in the HTML title
- All data is persisted in local storage until you hit a reset button

## Design Notes
Keep it extremely simple, no fancy styling. This is a personal tool, it does not need to look impressive.
Use modern JS and CSS practices.
Use the system sans-serif and monospace fonts.
Use a plain monochrome palette: dark gray background with light text, inverted under `prefers-color-scheme: light`.
