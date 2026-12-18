# School Escape

**Play in your browser:** https://gamagamashi12.github.io/escape-school/

![School Escape gameplay](docs/screenshot.png)

A browser-based 3D stealth game built with Three.js. You're a blocky voxel student who has to sneak out of school during class — through the library, past a PTA meeting, across a flag ceremony in the gym, and finally past the Principal. Six connected levels, vision-cone stealth, reward choices between rooms, and a school full of chatty, rowdy students.

No install or Node.js is needed to play online.

---

## How to play

You are a student stuck in class. Sneak out of the building without being seen by teachers and security.

### Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move (3D view: camera-relative; top view: screen-relative, `W` = north) |
| Mouse | Orbit the camera in 3D view. Click the game once to capture the mouse — dragging also works |
| `Shift` | Sneak: move slower, fill detection slower, hide behind low cover |
| `C` | Crawl / lie low: crawl under desks and benches; hides you like sneaking |
| `Space` | Jump, or climb onto nearby furniture (desks, cabinets, trophy cases, bleachers) |
| `V` | Toggle 3D view and full-map top-down view |
| `E` | Grab keycards/keys, talk to a student, or hide in/leave a locker |
| `Q` | Throw a paper ball — after picking the **Paper Trail** reward |
| `G` | Throw the ringing decoy phone — after picking **Decoy Phone** |
| `F` | Trigger the fire drill — after picking **Fire Drill** |
| `T` | Place a sticky note — after picking **Sticky Note** |
| `M` | Mute / unmute |
| `R` | Restart the current level (keeps your reward build) |
| `Esc` | Pause / resume |

### Rules

- Each teacher/guard has a visible vision cone. Standing in it fills the detection meter; at 100% you're caught.
- **Sitting still at your desk is safe** in Level 1 until you stand up and move.
- **Tall cover** blocks sight. **Low cover** hides you only while sneaking or crawling.
- Climbing onto furniture does **not** make you invisible — elevated players are spotted more easily.
- **Levels are connected.** Clearing a room opens its exit door and carries you into the next room. Exit doors slide open as you approach; locked doors stay shut until you have the keycard/keys.
- After each room, choose **1 of 3 rewards** before the next door opens. Rewards stack for the whole run.
- Walk near a talkative student to see **Press E to talk**; start a conversation with `E` and move away to end it.
- The Principal chases you on sight. Standing on a cabinet won't save you — he can pull you down.

### Rewards

- **Swift Soles** — +12% movement speed
- **Ghost Steps** — teachers fill detection 18% slower
- **Head Start** — start each room unseen for 3s
- **Short Sight** — teacher vision range −10%
- **Hall Pass** — one free save per level
- **Paper Trail** — 2 paper balls per level; `Q` throws one and teachers investigate the landing spot
- **Locker Hide** — `E` at a locker hides you completely; an investigating teacher who reaches it will open it
- **Decoy Phone** — `G` throws a ringing phone; teachers within 7m walk over to investigate
- **Fire Drill** — `F` once per run freezes every teacher and turns them toward the nearest exit for 6s
- **Teacher's Pet** — carry books and walk through cones at 35% detection; running or sneaking breaks it
- **Sticky Note** — `T` leaves a "BACK IN 5" note; the next patrolling teacher pauses there for 4s
- **Cursed: Squeaky Sneakers** — +25% speed, but walking noise radius becomes 2.5m
- **Cursed: Overdue Books** — double paper-ball charges, but teacher vision grows 30%

Walking close to two or more moving students grants **BLENDING** (slower detection). Snitches call the nearest teacher if they see you — talk to them with `E` to silence them. Runners passing through a cone get scolded, creating patrol windows. The janitor leaves wet-floor patches (running over one makes a loud slip), and their cart is low cover. Daily runs use a date-based seed; patrol timings, some key spots, and an alternate hallway exit vary by seed. Every run shows its seed on the results screen. Settings (volumes, sensitivity, invert Y, colorblind cones, shadows, reduce motion) persist; gamepads are supported.

### Levels

1. **Classroom** — sneak across the rows to the far-corner door.
2. **Hallway** — a huge two-loop hallway with five patrols, runners and chatty students.
3. **Front Office** — grab the keycard from the records office and unlock the front doors.
4. **Library & PTA** — cross the stacks and a PTA meeting to reach the other building.
5. **Gymnasium** — slip out of the flag ceremony and past the coaches.
6. **Principal's Office** — grab three confiscated keys and escape the Principal.

---

## License

MIT — see `LICENSE`. The bundled Luckiest Guy font is Apache-2.0 (see `src/assets/LICENSE-LuckiestGuy.txt`).

---

## For developers

### Run locally

Requires [Node.js LTS](https://nodejs.org).

```bash
npm install
npm start        # starts Vite and opens http://localhost:5173
```

If the browser doesn't open, visit the `http://localhost:...` address printed in the terminal. Keep the terminal open while playing.

### Offline single-file build

```bash
npm run build:single   # writes dist-single/index.html
```

Open `dist-single/index.html` directly (double-click) — it is one self-contained file and works offline.

### Other commands

```bash
npm run dev       # dev server with hot reload
npm run build     # production build into dist/ (relative paths, GitHub Pages ready)
npm run preview   # preview the production build
npm test          # Vitest: unit tests + level layout validation
```

### Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, tests, builds, and deploys `dist/` to GitHub Pages. The workflow uses the official `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages` actions.

### Project structure

```
index.html            HTML shell
start-game.bat        Windows one-click local launcher
src/
  main.js             renderer, cameras (3D + top view), game loop, state machine
  style.css           HUD, menus, overlays
  engine/             voxel builders, input, camera, collision
  game/
    levels.js         data for all 6 levels (walls, props, doors, NPCs, students)
    level.js          builds a level scene, doors, exit, cutaway walls, merged props
    player.js         movement and animation
    ambient.js        ambient students, chats and bubbles
    npc.js            vision cones, state markers, patrols, distraction
    npcBrain.js       pure alert/investigate/return/chase state machine
    navgrid.js        pure 0.5m nav grid, A* pathfinding and smoothing
    noise.js          pure movement/landing noise rules
    rewards.js        reward definitions, run modifiers, reward choices
    run.js            rank, medals, progress normalisation, time formatting
    paperball.js      pure paper-ball physics
    rng.js            seeded RNG and daily seed
    variants.js       deterministic patrol-timing level variants
    settings.js       persisted settings model
    detection.js      pure vision / cover / suspicion logic
    layout.js         pure collider/cover computation shared with tests
    hud.js            DOM HUD and screens
    audio.js          WebAudio buses and sound effects
    music.js          procedural adaptive score
    *.test.js         Vitest tests
docs/screenshot.png   README screenshot
CREDITS.md            third-party credits
```

### Test suite

`npm test` runs 136 tests: unit tests for collision, elevation-aware detection, reward stacking and cursed trade-offs, paper-ball physics, noise, settings, seeded RNG, alternate exits/key spots, NPC state transitions, and run ranking/medals; a layout validator for every level (spawn/exit reachability, pickups, exit requirements, patrol/student paths); navgrid path tests; and a time-expanded **solvability simulation** that proves every level can be finished with no rewards using sneaking, cover and patrol timing. The simulation also sets each level's `parTime`, which drives the rank thresholds and Speedrunner medal.

Add `?debug` to the URL for an FPS / draw-call / triangle / shader-program overlay. Static props and idle student bodies are merged by material; the expanded hallway renders in **119 draw calls** in the tested 3D view (under the 120-call target).

The menu uses the locally bundled **Luckiest Guy** font. The game is MIT licensed; third-party credits are in `CREDITS.md`.
