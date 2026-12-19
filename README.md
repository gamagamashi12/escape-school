# School Escape

**Play in your browser:** https://gamagamashi12.github.io/escape-school/

![School Escape gameplay](docs/screenshot.png)

A browser-based 3D stealth game built with Three.js. You're a blocky voxel student sneaking out of school during class — pick one of three schools, choose your student, and run an interconnected campaign through a classroom, hallway, front office, library, a three-floor atrium with stairs and an elevator, gym, and the Principal's office. Vision-cone stealth, reward choices between rooms, an always-on minimap, a procedural human-like walk/crouch rig, and a school full of chatty, rowdy students.

No install or Node.js is needed to play online.

---

## How to play

Pick a **school** from the main menu, then pick your **student**. Each school is a full connected run that starts in a classroom and winds through its connected rooms to the Principal's office. Sneak through without being seen by teachers and security.

### Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move |
| Mouse | Orbit the camera. Click the game once to capture the mouse — dragging also works |
| `Shift` | Sneak: move slower, fill detection slower, hide behind low cover |
| `C` | Crawl / lie low: crawl under desks and benches; hides you like sneaking |
| `Space` | Jump, or climb onto nearby furniture (desks, cabinets, trophy cases, bleachers) |
| `E` | Grab keycards/keys, talk to a student, hide in/leave a locker, or call/ride the elevator |
| `Q` | Throw a paper ball — after picking the **Paper Trail** reward |
| `G` | Throw the ringing decoy phone — after picking **Decoy Phone** |
| `F` | Trigger the fire drill — after picking **Fire Drill** |
| `T` | Place a sticky note — after picking **Sticky Note** |
| `M` | Mute / unmute |
| `R` | Restart the current room (keeps your reward build) |
| `Esc` | Pause / resume |

The **map** is always visible in the floating square panel on the right side during play. It shows walls, cover, the exit, items, teachers with their vision cones, and your position. In multi-floor rooms it shows the active floor, a floor badge (F1/3, F2/3, ...), stairs as hatched ramps and the elevator as an **E** square.

**Stairs and elevators:** walk onto the stairs to smoothly climb or descend between floors. At an elevator door press `E` to call/open it, step inside, and press `E` again to ride to the next stop. Keys, patrols and the minimap are scoped to each floor.

### Schools

Each school is a chain of 7–9 connected rooms. Clearing a room opens its exit door and carries you into the next room — the exit sign above each door names where it leads.

1. **Maple Grove Elementary** (K–5) — Classroom → Hallway → Front Office → Library & PTA → **Art Room** → Gymnasium → Principal's Office.
2. **Cedar Ridge Middle School** (Grades 6–8) — Classroom → Hallway → Front Office → Library & PTA → **Science Lab** → Gymnasium → Principal's Office.
3. **Northgate High School** (Grades 9–12) — Classroom → Hallway → Front Office → Library & PTA → **Three-Floor Atrium** → **Science Lab** → **Cafeteria** → Gymnasium → Principal's Office.

Each school has its own colors, lockers, room names, and shuffled/mirrored layouts for some rooms. Clearing a school saves its best rank and time on the menu card.

### Students

After picking a school, choose one of five students. Each has a year level, a strength, and stats that change how they play:

| Student | Type | Year | Good at | Stats |
| --- | --- | --- | --- | --- |
| **Milo Brooks** | Boy | Year 9 | All-Rounder | Jump +10%, otherwise balanced |
| **Ava Patel** | Girl | Year 10 | Light-Footed | Sneak speed +18%, footsteps 25% quieter |
| **Theo Kim** | Nerd | Year 12 | Teacher's Favourite | Suspicion fills 18% slower, 10% quieter |
| **Jordan Cruz** | Sports | Year 11 | Track Star | Speed +12%, jump +18%, footsteps 20% louder |
| **Raven Vale** | Emo | Year 10 | Lurker | Teacher sight −14%, speed −5% |

### Rules

- Each teacher/guard has a visible vision cone. Standing in it fills the detection meter; at 100% you're caught.
- **Sitting still at your desk is safe** at the start until you stand up and move.
- **Tall cover** blocks sight. **Low cover** hides you only while sneaking or crawling.
- Climbing onto furniture does **not** make you invisible — elevated players are spotted more easily.
- **Rooms are connected.** Clearing a room opens its exit door and carries you into the next room. Exit doors slide open as you approach; locked doors stay shut until you have the keycard/keys.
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

### Rooms

1. **Classroom** — sneak across the rows to the far-corner door.
2. **Hallway** — a huge two-loop hallway with five patrols, runners and chatty students.
3. **Front Office** — grab the keycard from the records office and unlock the doors to the Library wing.
4. **Library & PTA** — cross the stacks and a PTA meeting to reach the next room.
5. **Three-Floor Atrium** (Northgate) — a 3-storey lobby, second-floor classroom ring and third-floor loft connected by a west staircase and a north-east elevator; find the key on the Second Floor and unlock the Third Floor exit.
6. **Art Room** (Maple Grove) — staggered art tables, a sink wall and a teacher sweeping the north half.
7. **Science Lab** (Cedar Ridge & Northgate) — lab benches, a demo counter and tall shelves guarding the exit.
8. **Cafeteria** (Northgate) — rows of lunch tables, a serving line, a salad-bar island and busy aisles.
9. **Gymnasium** — slip out of the flag ceremony and past the coaches.
10. **Principal's Office** — grab three confiscated keys and escape the Principal.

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
  main.js             renderer, camera, game loop, school/player flow
  style.css           HUD, minimap, menus, overlays
  engine/             voxel builders, input, camera, collision
  game/
    levels.js         room blueprints: classic rooms, Art Room, Science Lab, Cafeteria and the 3-floor Atrium
    schools.js        schools, room chains and themed/mirrored room resolution
    transforms.js     pure mirror transform for school layouts (including floors, stairs, elevators)
    characters.js     5 playable students, palettes and stat modifiers
    gait.js           pure 2-bone leg IK and procedural walk/crouch/seat/jump poses
    vertical.js       pure floor/stairs/elevator/support logic and elevator state machine
    minimap.js        pure map scene, projector and canvas drawing (per-floor scenes)
    level.js          builds a room scene, doors, exit, cutaway walls, merged props
    player.js         movement, animation and character model swap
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
    hud.js            DOM HUD, minimap canvas, school/player screens
    audio.js          WebAudio buses and sound effects
    music.js          procedural adaptive score
    *.test.js         Vitest tests
docs/screenshot.png   README screenshot
CREDITS.md            third-party credits
```

### Test suite

`npm test` runs the unit tests and simulations: collision, elevation-aware detection, reward stacking and cursed trade-offs, paper-ball physics, noise, settings, seeded RNG, alternate exits/key spots, NPC state transitions, run ranking/medals, mirror transforms, school chains/themes, the 5 student stat sets, gait/leg-IK poses, vertical floor/stair/elevator logic, minimap projection/rendering math, and per-school progress records. The layout validator covers every room across all three schools (spawn/exit reachability, pickups, exit requirements, patrol/student paths); navgrid path tests and a time-expanded **solvability simulation** prove the classic rooms, the new rooms, mirrored school layouts and the three-floor Atrium (with floor-scoped NPC danger and stairs/elevator portals) can be finished with no rewards using sneaking, cover and patrol timing.

Add `?debug` to the URL for an FPS / draw-call / triangle / shader-program overlay.

The menu uses the locally bundled **Luckiest Guy** font. The game is MIT licensed; third-party credits are in `CREDITS.md`.
