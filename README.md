# Pomodoro Timer

> **Vibe coded.** This app was built entirely through a conversation with Claude — no manual coding, no design iterations, just vibes. Take that for what it's worth.

A no-nonsense personal Pomodoro timer that runs in your browser with zero setup.

## Features

- **Default Pomodoro intervals** — 25 min work, 5 min short break, 15 min long break, cycling every 4 sessions
- **Alarm** — looping synthesized tone via Web Audio API when a phase ends; plays until dismissed
- **Auto-advance** — next phase starts automatically on dismiss
- **Accumulated work time** — tracks total time spent working across the session
- **Pause / Resume / Reset** — full control at any time; reset clears all state
- **Persistent state** — survives page reloads via localStorage; accounts for elapsed time if closed mid-session
- **Title bar status** — 💼 working, 💤 on break, ⏸ paused, 🔔 alarm firing

## Stack

Fully static. No build step, no dependencies, no bundler. Open `index.html` in a browser and it works. Completely offline after the IBM Plex font loads from Google Fonts on first visit.
