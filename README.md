# 🛠️ Ctrl+Alt+Defeat — IT Support Clicker

A 3D browser clicker game built with **three.js**. You're the IT tech. The "enemies"
are the users. The printer is always jammed. Click to survive.

## Run it

The game uses ES modules, so it needs to be served over HTTP (not opened as a file):

```bash
npm start            # or: python3 -m http.server 8123
```

Then open **http://localhost:8123** in a browser. three.js is loaded from a CDN,
so you need an internet connection the first time.

## How to play

- **Click users** (or press Space) to fix their problems. Empty their patience bar to resolve them.
- Resolve **10 users per floor** to advance. Every **5th floor** has a **boss** with a timer (SLA!).
- **💵 Budget** buys upgrades:
  - **🧰 Gear** — boosts your click damage (milestone levels ×2 output at 10/25/50/...)
  - **👥 Staff** — automatic fixes per second (same milestones)
  - **🔬 Perks** — one-time research: crits, click macros, gold, boss timers, global mults
- **🏅 Awards** — 28 achievements, each a permanent +2% to everything.
- **🚀 Quit Job (Prestige)** — once you've earned $1B in a run, rage-quit to gain
  **Certifications** (+2% each, forever) and spend them on permanent upgrades like
  head starts, intern loyalty and the legendary Golden Stapler.
- Going **◀ down a floor** enables farm mode; **▶** returns toward your highest floor.
- Progress autosaves every 10s; your staff keeps earning (at 50% rate, up to 8h) while you're away.

## Tech

- three.js with UnrealBloom post-processing, soft shadows, ACES tonemapping
- Fully procedural characters (no model files) with code-driven animation:
  walk-in, idle agitation that scales with anger, hit flinches, death spins, confetti
- Live canvas-texture terminal screen, blinking server LEDs, speech bubbles
- WebAudio-synthesized sound effects (no audio assets)
- Save/export/import via localStorage + base64 codes
