# BEAST ARENA

**No hands. No characters. Just guns battling each other.**

BEAST ARENA is a cartoon-style, recoil-driven gun duel game. Guns are the only combatants: no humans, hands, characters, or NPCs appear in the arena.

## Current alpha

- Responsive landing page, local two-player practice mode, and solo AI bot mode
- Three bot difficulty levels: Easy, Medium, and Hard
- Private online room creation and joining with a six-character code
- Supabase anonymous player sessions and Realtime room events
- Recoil, gravity, rotation, projectile hits, health bars and scoring
- Keyboard and mobile touch fire controls
- Cosmetic-first visual direction: every skin must have identical gameplay stats

## Online setup

This project is connected to its dedicated Supabase project in the Mumbai region.

- Supabase project URL: `https://hztcubpfjgtzyypfxoei.supabase.co`
- Browser key: Supabase publishable key (safe to expose in client applications)
- Database migration creates profiles, rooms, room players and matches.
- Private-room RPC functions: `create_beast_room` and `join_beast_room`.
- Anonymous sign-in must be enabled in Supabase Authentication settings.
- Realtime must be enabled for the `rooms` and `room_players` tables.

**Important alpha limitation:** The private-room flow, player joining and realtime fire-event relay are an early multiplayer prototype. The physics simulation is still client-side and is not authoritative or cheat-resistant. Do not treat match results or scores as competitive/secure until server-authoritative simulation and result validation are implemented. Quick matchmaking, profiles/leaderboards and skin inventory are not complete.

## Run locally

Open `index.html` through a local web server (ES modules require HTTP):

```bash
python -m http.server 8000
```

Visit http://localhost:8000.

## Fair-play cosmetic rule

All gun skins must use the same damage, fire rate, recoil, movement, collision shape and hitbox. Skins and arenas are visual customization only.

## Deployment

Import this repository into Vercel. It is a static app: no build command is required and the output directory is the repository root.

## License

MIT
