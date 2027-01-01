# CLAUDE.md

Working title: **Splitz**. An Ataxx-based two-player arcade game where every match has one modifier.
The visual design lives in Google Stitch (see **Design** below). Experience, motion and audio notes live in `design.md`. Read both before making decisions.

## Product

- Languages: English (LTR) and Hebrew (RTL), see **Languages**. Mobile first, then desktop.
- Modes:
  - 1 player vs computer (Easy, Medium, Hard)
  - 2 players on the same device
  - Online multiplayer with a room code or invite URL
- Every match has at most **one modifier** (special rule). Setup offers the four special rules, **Regular game** (no special rule, id `none`) and **Random** (default). Random picks only among the four special rules, never the regular game.

## Languages

- Two locales: `en` and `he`. Files in `apps/web/src/i18n/locales/<lang>.json`.
- No user-facing text in components or logic: every string comes from a locale key, including How to Play, emotes, errors and screen-reader labels.
- Default: the saved choice, else the browser language (`he` gives Hebrew), else English. A language switch is on Home and is remembered.
- Set `lang` and `dir` on `<html>`. Use logical CSS properties (Tailwind `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), not left/right.
- The board and its coordinates **never mirror**: both languages see the same squares. This matters online, where players may use different languages.
- Each player sees their own language. The server and engine send codes and keys, never display text.
- Fonts must cover Hebrew as well as Latin. Player names may be in either language; isolate them with `<bdi>`.
- Room codes stay Latin and LTR.
- A test checks that `en` and `he` have the same keys.

## Design

- Use the **Stitch MCP server** for all visual design. The Stitch project is **"SPLITZ Arcade Strategy Game"**.
- Before building or changing any screen, fetch that screen from Stitch and follow it. Do not design from memory.
- Take the palette, typography, spacing and components from Stitch into the Tailwind theme.
- Where `design.md` disagrees with Stitch on visuals, Stitch wins.
- If the MCP server is not connected, the project is not found, or a screen is missing, stop and ask. Do not invent a replacement.

## Stack

- TypeScript (strict, no `any`), React, React DOM, Vite, Tailwind CSS
- three.js (plain, no react-three-fiber). The board uses an orthographic camera (2D gameplay). The 3D main menu uses a perspective camera, see **3D main menu**.
- Server: Node + Socket.IO, deployed on Railway
- Zod for validation, Vitest for unit tests, Playwright (mobile viewport) for E2E
- Python 3 for sound generation (dev tool only)
- npm workspaces

Do not add dependencies without a clear reason.

## Structure

```text
apps/web/src/
  app/            shell and routes only
  components/     shared presentational UI
  features/       home, how-to-play, setup, game, lobby, scoreboard
  rendering/      three.js board, pieces, effects (no rules)
  api-client/     the ONLY place that opens a socket
  storage/        the ONLY place that touches localStorage/sessionStorage
  services/       audio player
  i18n/           setup and locales/en.json, he.json
  workers/        AI web worker
apps/web/public/sounds/   generated .wav files
apps/server/src/
  sockets/        parse and validate events, call services
  services/       rooms, match flow
  config/         env loading, fails fast
  server.ts       wiring only; also serves the built web app
packages/shared/src/
  engine/         rules, modifiers, AI, boards (pure)
  protocol/       Zod schemas and types for socket events
tools/sounds/     generate.py
```

## Code rules

- Logic and UI never share a file.
- `engine/` is pure and immutable: no React, DOM, three.js, sockets or storage. Randomness comes from a seeded RNG passed in.
- The same engine runs on client and server. Never duplicate a rule.
- `rendering/` draws state and reports which cell was tapped. It never decides legality.
- A hook used by one feature stays in that feature's folder.
- **Every** function, component and hook has JSDoc (`@param`, `@returns`, `@throws` where relevant). Comment the *why* on non-trivial blocks.
- Tunables (timers, AI depth, modifier numbers) are defined once in a config module.

## Base rules

- 7x7 grid. Walls are permanent and cannot be occupied.
- Start: player 1 on top-left and bottom-right, player 2 on top-right and bottom-left. Player 1 moves first.
- A move goes to an empty square:
  - **Split**: distance 1 (including diagonals). The original stays.
  - **Jump**: distance exactly 2 (the outer ring of the 5x5 area). The original leaves. Jumps pass over pieces and walls.
- All enemy pieces adjacent (8 directions) to the destination change owner.
- A player with no legal move passes.
- The match ends when there are no empty squares, a player has no pieces, neither player can move, or 100 consecutive turns pass without a split. Most pieces wins; equal is a draw.

## Modifiers

### 1. Secret Moves
Both players choose from the same position, then both moves are revealed.
- Same destination: neither move happens and that square becomes a wall.
- Otherwise place both moves, then convert from that snapshot. The two newly placed pieces cannot convert each other.
- A player with no legal move submits nothing.
- The 100-turn limit counts rounds here.
- Same device: show a "pass the device" screen between choices.

### 2. Shifting Floor
- Every 6 turns, one empty square becomes a wall and one added or original wall (if any) opens.
- Both squares are marked one full turn in advance. A marked square that gets occupied before collapsing is spared.

### 3. Power Cards
Each player gets one of each per match, at most one card per turn:
- **Shield**: choose your piece; it cannot be converted during the opponent's next turn.
- **Block**: turn an empty square into a wall.
- **Double**: after your move, make one extra split (no jump).

Shield and Block are played before the move and do not end the turn.

### 4. Fog
- A player sees only squares within distance 2 of their own pieces, plus the walls.
- Online: the server sends each client only its visible state. Never hide it only in the UI.
- Same device: "pass the device" screen between turns.

## AI

- Runs in a web worker; the UI never freezes.
- Easy: greedy with randomness. Medium: alpha-beta depth 2. Hard: iterative deepening, up to depth 4, 1 second budget.
- The AI gets only what a human would see: no peeking at secret moves or through fog.
- Secret Moves: score each move against the opponent's strongest likely replies. Power Cards: simple heuristics per card.

## Boards

Five layouts (`#` = wall), each mirrored left-right and top-bottom for fairness. Setup offers each one or random.

```text
Open Floor   Four Pillars   The Cross    Diamond      Gates
.......      .......        .......      .......      ...#...
.......      .......        ...#...      ...#...      ...#...
.......      ..#.#..        ...#...      .......      .......
.......      .......        .##.##.      .#.#.#.      #.....#
.......      ..#.#..        ...#...      .......      .......
.......      .......        ...#...      ...#...      ...#...
.......      .......        .......      .......      ...#...
```

A unit test checks symmetry and that every open square is reachable.

## Pages

1. **Home**: new game, join room, how to play, scoreboard, sound toggle.
2. **How to Play**: base rules and all four modifiers, each with a small animated example.
3. **Setup**
   - vs computer: your blob (see `design.md`), difficulty, board, modifier
   - 2 players: both names (1–12 characters) and blobs (must differ), board, modifier
4. **Game**
5. **Lobby**: room code, copy invite link, player list, host settings, Start button (host only).
6. **Scoreboard**: vs-computer results only.

## 3D main menu

The front door is a dark neon arcade room at `/`. The camera flies to the screen of one arcade machine, a boot screen with a real loading bar plays on it, then the normal DOM screen takes over. The classic 2D Home stays at `/home`, as the "Classic menu" link in the room, and as the fallback.

- Everything is built in code (procedural geometry, canvas textures). No downloaded models or images, and no wall signs: machines are told apart by their own marquees, screens and shapes.
- Perspective camera for the room only. The board and gameplay keep the orthographic camera. `rendering/room/` draws the room and only reports taps, hovers and drags; it has no rules and no routing. Its barrel (`index.ts`) must stay free of three.js; import `RoomCanvas` and `soundMap` by path.
- Machines and where they lead: main SPLITZ cabinet = `/setup/cpu`, two-stick cabinet = `/setup/2p`, globe and network-cable cabinet = `/join` (online), gold high-score machine = `/scoreboard`, help kiosk = `/how-to-play`. The table is `features/menu3d/destinations.ts`. Each screen is a lazy route; the boot loads its chunk and sounds.
- Routes: `/` is the room layout and the five screens are its child routes, so they open over the paused room. `/home`, `/game`, `/result` and `/lobby` are outside it, so the room is freed there and rebuilt on return. `/room` redirects to `/`. Every Back and Home control goes to `/`.
- Return path: when `/` appears again after a screen (Back, Home, browser back, or after a match), the room plays the reverse: the CRT shrinks to a line, the camera pulls out to the doorway facing that machine. The machine is remembered in memory for the visit and in `storage/` (`lastMachine`) for next time. The state machine is `idle -> flying -> booting -> ui -> returning -> idle`.
- Phones: drag to look along the aisle (limited yaw, inertia), tap a machine, or use the bottom dock of five buttons (toolbar, arrow keys, Enter). The dock is also the accessible menu. Language, sound and CRT toggles and Skip intro stay available.
- The camera path, the flow, the look-around maths and the fallback decision are pure functions in `features/menu3d/` with unit tests. Never draw the UI into a texture: the UI stays DOM (Tailwind, Hebrew RTL, keyboard and screen-reader support). The room itself never mirrors; text on machines is canvas text so Hebrew shapes correctly.
- Fallbacks to the classic Home directly (no fly-in): no WebGL, renderer failure, reduced motion, forced colors or more contrast. A slow device keeps the room with a lighter scene (`?tier=low` forces it). A failed full build retries with a reduced scene; a lost context that does not return falls back.
- Diagnostics: `?debug=room` (on `/` or `/room`) shows why the room fell back, the error and build step, device and GPU facts, and a Copy report button.
- Performance: low-poly, emissive screens, fake glow with additive sprites, device pixel ratio capped at 2, no antialiasing on phones, canvas textures capped to the device limit (2048 on mobile). The room code is a separate lazy chunk.
- Visual reference: the room concept screen in the Stitch project. Follow it; do not design from memory.

## Scoreboard

- localStorage, behind `storage/`, with a schema version and Zod validation. Corrupt data resets to empty without crashing.
- Stores wins, losses and draws per difficulty, plus the last 20 matches (date, difficulty, board, modifier, score).
- Includes a "Clear results" action with confirmation.

## Multiplayer

- Room code: 5 characters, no lookalikes (0/O, 1/I). Invite URL: `/room/CODE`.
- The server is authoritative: it validates every move with the shared engine.
- Only the host can change settings and start. Start needs 2 players. A third visitor gets "Room is full".
- Reconnect: a token in sessionStorage holds the seat for 60 seconds, then the opponent wins.
- If the host leaves the lobby, the other player becomes host.
- Emotes: a fixed set of 6 (no free text), at most 1 per 2 seconds, enforced on the server.
- Validate every incoming event with Zod. Names are rendered as text only.
- Rooms live in memory: no database, one instance. A restart ends open rooms. Idle rooms expire after 30 minutes.

## Deployment (Vercel + Railway)

Two hosts, because Vercel cannot keep a Socket.IO server open:

- **Vercel** hosts the built web app (`apps/web`), connected to the GitHub repo `barakgotesman/Splitz`. Config in `vercel.json`. The web app reads the server address from `VITE_SERVER_URL`; when it is not set the app uses its own origin (local dev, or the Node server serving the build).
- **Railway** runs the Node server (Socket.IO, `/health`) as a **new service for this game** in the existing project **"barak-games"**. Config in `railway.json`. It reads `PORT` and `WEB_ORIGIN` (the Vercel URL, comma-separated for more than one); only those origins may open the socket. The server can still serve the built web app itself (`WEB_DIST`), which is how a single-host setup works.
- Keep `.env.example` current.

Railway rules:

- Use the existing Railway project **"barak-games"**. Do not create a new project.
- Create a **new service for this game** inside it. Do not touch, redeploy or change the other services there (for example `barak-games-loco-hatch-api`).
- If the project is not found or Railway is not connected, stop and ask. Do not create a replacement project.

Creating or changing Vercel or Railway resources and setting variables is outward-facing: confirm with Barak first unless he has just asked for it.

## Sounds

`tools/sounds/generate.py` (numpy + `wave`) synthesizes **all** sounds with a fixed seed into `apps/web/public/sounds/`. No downloaded audio. List and character: see `design.md`. Audio starts only after the first tap; mute is remembered.

## Phases

Finish and verify each before the next.
1. Workspaces, tooling, engine with base rules and boards, tests
2. Board rendering, 2-player local
3. AI and scoreboard
4. Modifiers, one at a time
5. Server, lobby, emotes
6. Sounds, effects, How to Play
7. E2E on mobile, Railway deploy

After each phase run typecheck, lint, tests and build, and report anything not run.

## Git

- **Commit every feature** once it is finished and typecheck, lint, tests and build pass. One feature per commit; do not bundle features or commit broken work.
- **Never push unless Barak explicitly asks.**
- No AI attribution in commits or PRs.
- Commits have a clear summary and a body explaining what changed and why.
