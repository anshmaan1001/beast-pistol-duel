# BEAST ARENA

**No hands. No characters. Just guns battling each other.**

BEAST ARENA is a cartoon-style, recoil-driven gun duel game concept. Guns are the only combatants: no humans, hands, characters, or NPCs appear in the arena.

## Current alpha

- Responsive landing page and game menu
- Local two-player practice mode (Player 1: **A**, Player 2: **L**)
- Recoil, gravity, rotation, projectile hits, health bars, and round scoring
- Touch fire controls for mobile
- Cosmetic-first visual direction

> **Important:** This repository currently contains a local practice prototype. Online matchmaking, private room codes, player accounts, leaderboards, and cloud profile saving are not active yet. They need a realtime backend and server-side room coordination.

## Run locally

Open `index.html` in a modern browser, or run a local static server:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Planned features

- Online 1v1 matchmaking and invite-only rooms
- Shareable private room codes
- Player profiles, wins/losses, and leaderboard
- Custom gun skins and arena backgrounds
- Neon City, Volcano, Space, Desert, and Cyber arenas
- Sound, impact effects, particles, and polished mobile controls

## Fair-play cosmetic rule

Every gun skin must use the same damage, fire rate, recoil, movement, collision shape, and hitbox. Skins and arenas are visual customization only.

## Deployment

This is a static web prototype and can be deployed to Vercel by importing this GitHub repository. No build command is required; set the output directory to the repository root.

## License

MIT
