# School Escape

A browser-based 3D stealth game built with Three.js. You're a blocky voxel student who has to sneak out of school during class — through the library, past a PTA meeting, across a flag ceremony in the gym, and finally past the Principal. Third-person or full-map top-down camera, vision-cone stealth, six connected levels, reward choices between rooms, and a school full of chatty, rowdy students, janitors, and trophy cases.

---

## START HERE (new to this? read this first)

### Why double-clicking `index.html` doesn't work

`index.html` is not a finished web page you can open directly. It loads JavaScript modules and the `three.js` game engine from the project, and browsers block that when a file is opened straight from disk (`file:///...`). The game must be served through a tiny local web server.

You never need to edit anything. Just pick ONE of the methods below.

### Option A — Windows one-click launcher (easiest)

1. Make sure [Node.js LTS](https://nodejs.org) is installed (see "Installing Node.js" below if you don't have it).
2. Double-click **`start-game.bat`** in this folder.
3. The first time, a black window installs the game's dependencies (needs internet, takes a few seconds). After that it starts the game and opens your browser automatically.
4. **Keep the black window open while you play.** To stop the game, close that window (or press `Ctrl+C` in it).

### Option B — Manual start (any system)

1. Install Node.js (see below).
2. Open a terminal **in this project folder**:
   - **Windows:** open the `escape-game` folder in File Explorer, click the address bar, type `cmd`, press Enter. (Or right-click the folder → "Open in Terminal".)
   - **Mac:** right-click the folder → Services → "New Terminal at Folder".
   - **VS Code:** open the folder, then `Terminal → New Terminal`.
3. Type these two commands, pressing Enter after each:

   ```bash
   npm install
   npm start
   ```

   - `npm install` downloads the game's dependencies. You only need to run it **once** (the first time).
   - `npm start` starts the game server and opens your browser to **http://localhost:5173/**.
4. If the browser doesn't open by itself, manually open **http://localhost:5173/**.
5. **Keep the terminal window open while playing.** Press `Ctrl+C` in it to stop the game.

> If `npm start` opens a different port because 5173 is busy, just use the `http://localhost:...` address it prints.

### Installing Node.js (one-time)

1. Go to **https://nodejs.org** and download the **LTS** version.
2. Run the installer and click Next/Agree through it (default settings are fine).
3. **Close and reopen your terminal** (or restart the computer) so the `node` and `npm` commands are recognized.
4. Check it worked: run `node --version`. If it prints a number like `v22.x.x`, you're ready.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| Double-clicked `index.html` and get a blank page or errors | Expected — use `start-game.bat` or `npm start` (see above). |
| `'node' is not recognized` / `'npm' is not recognized` | Node.js isn't installed, or you didn't reopen the terminal after installing it. Install from https://nodejs.org, then reopen the terminal. |
| `start-game.bat` closes immediately | Open a terminal in the folder and run `npm install` to see the actual error (usually no internet connection). |
| `npm install` fails | Check your internet connection and that you are inside the `escape-game` folder (it contains `package.json`). |
| Browser shows "This site can't be reached" | The terminal window running the game was closed, or you opened the wrong address/port. Run `npm start` again and open the printed `http://localhost:...` URL. |
| Page loads but the game is black / frozen | Use a recent Chrome, Edge, or Firefox. Close other heavy tabs, then reload. |
| Keys don't move the character | Click once on the game canvas so it has keyboard focus. For mouse-look, click the canvas to capture the mouse (or just drag with the mouse button held). |
| Port 5173 already in use | Vite automatically picks the next free port — read the URL printed in the terminal. |
| Double-clicked something in `dist/` and it doesn't work | `dist/` is the build output and also needs a server. Use `npm run preview`, not double-click. |

---

## How to play

You are a student stuck in class. Sneak out of the building without being seen by teachers and security.

### Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move (in 3D view: relative to the camera; in top view: relative to the screen, `W` = north) |
| Mouse | Orbit the camera in 3D view. Click the game once to capture the mouse — dragging with the button held also works |
| `Shift` | Sneak: move slower, fill the detection meter slower, and hide behind low cover (desks, benches, planters) |
| `C` | Crawl / lie low: slow crawl under desks and benches; hides you like sneaking. Press again to stand |
| `Space` | Jump, or climb up onto nearby furniture (desks, cabinets, trophy cases, bleachers). Press again to hop off |
| `V` | Toggle between the 3D third-person view and the full-map top-down (Pac-Man style) view. There is also a Top View / 3D View button in the top-right corner |
| `E` | Grab the keycard (Level 3) or confiscated keys (final level) |
| `Q` | Throw a paper ball — only after picking the **Paper Trail** reward. Nearby teachers turn to investigate |
| `R` | Restart the current level |
| `Esc` | Pause / resume (and release the mouse) |

### Rules

- Each teacher/guard has a visible yellow vision cone. Standing in it fills the **detection meter** at the top of the screen — when it hits 100%, you're caught and the level restarts. The cone turns orange/red as suspicion rises.
- **Sitting still at your desk is safe.** In Level 1 the teacher can stare right at you while you're seated and nothing happens. The moment you stand up and move, you're fair game.
- **Tall cover** (walls, lockers, bookshelves, cabinets, the reception counter, the central school block) blocks line of sight always.
- **Low cover** (desks, benches, planters) hides you only while you are sneaking (`Shift`) or crawling (`C`).
- **Crawl under furniture**: press `C` to lie low and slide under desks and benches; press `C` again to stand.
- **Climb furniture**: walk up to a desk, cabinet, trophy case, or bleacher and press `Space` to climb on top. Press `Space` again (or walk off) to jump back down. Some keys are hidden on top of trophy cabinets.
- Vision cones are clipped by walls and tall cover, so what you see is what the NPC can actually see.
- **Levels are connected.** Clearing a room opens its exit door and carries you straight into the next room after a short black "door opens" transition. You keep your reward build for the whole run; you only return to the menu if you choose **Leave Run** or finish the game.
- Exit doors slide open as you approach the pad (locked exits stay black and closed until you have the keycard/keys). In top view a closed door reads as a black slab; once it opens, the threshold clears.
- Reach the glowing green exit pad to clear a level. Level 3's front exit stays locked until you grab the keycard from the records office. The final exit needs all three confiscated keys.
- **Rewards:** after each room you choose 1 of 3 reward cards before the next door opens. Rewards stack and last for the run — faster movement, slower detection, shorter teacher vision, a head start, a Hall Pass save, or the paper-ball ability.
- The school is alive: **rowdy runners** sprint the halls, students chat in groups, and some students turn to talk to you. Walk close to an interactive student to start a dialogue; **move away to end it**. A janitor mops the halls, and trophy cabinets display gold trophies. Only teachers and security can spot you.
- **Boss fight (final level)**: the Principal patrols his office and chases you on sight. Break line of sight behind furniture, grab the three keys, and run for the door. Touching him means detention forever.
- Your character has a cyan ring and a direction pip on the floor so you're easy to spot in a crowd or in top view.
- At the end of a full run you get a rank based on total time and how many times you were caught, plus a summary of your reward build.
- Unlocked levels are saved in your browser (`localStorage`), so you can close the game and continue later on the same browser.

### Levels

1. **Classroom** — an 18×14 room with 12 desks. Sit tight while the teacher stares, then cross the rows to the far-corner door between blackboard checks.
2. **Hallway** — a huge two-loop hallway around two school blocks, with five patrolling teachers (north, south, east, west, and the central cross corridor), plus a rowdy crowd of runners and chatty students. Pick a route around either block, use lockers and benches as cover, and reach the stairwell doors.
3. **Front Office** — a 28×21 lobby with a records office (keycard, patrolled), a staff room, a looping guard, and a scanner guarding the exit. Grab the keycard and unlock the front doors.
4. **Library & PTA** — a wide two-wing level: sneak through tall library stacks patrolled by a librarian, then cross a PTA meeting full of seated parents, a podium speaker, and a guard, to reach the other building.
5. **Gymnasium** — a full basketball court with hoops, a stage, flags, and a school flag ceremony. Slip out of formation while the ceremony leader scans the lines and two coaches patrol the sidelines; bleachers give climbable cover.
6. **Principal's Office (boss)** — the Principal's office with a trophy-cabinet key hunt. Three confiscated keys are hidden around the room (two on top of trophy cabinets), and the Principal chases you on sight. Grab all three and escape.

---

## For developers

```bash
npm run dev       # start the dev server (hot reload) at http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the production build locally
npm test          # unit tests + level layout validation
```

### Project structure

```
index.html            HTML shell (do not open directly — use a server)
start-game.bat        Windows one-click launcher
src/
  main.js             renderer, cameras (3D + top view), game loop, state machine
  style.css           HUD, menus, overlays
  engine/
    voxel.js          voxel character + box builders, palettes, textures
    input.js          keyboard + mouse / pointer lock
    camera.js         third-person orbit camera with wall clamping
    collision.js      circle-vs-rect movement, line-of-sight, ray casting
  game/
    levels.js         data for all 6 levels (walls, props, doors, NPCs, students, dialogue)
    layout.js         pure collider/cover computation shared with tests
    level.js          builds a level scene from its data, doors, and exit
    npc.js            vision cones, patrols, distraction, detection
    player.js         student model, smoothed movement/animation, sneak, crawl, jump
    ambient.js        ambient students (sit / walk / idle) + chats and bubbles
    bubbles.js        speech-bubble canvas textures and phrases
    rewards.js        reward definitions, run modifiers, reward choices
    detection.js      pure vision / cover / suspicion logic
    hud.js            DOM HUD + menu / rewards / transition / pause / caught / win screens
    audio.js          WebAudio sound effects
    *.test.js         Vitest tests (collision, detection, level validation)
```

### Test suite

`npm test` runs unit tests plus a layout validator for every level: spawn/exit reachability by flood fill, keycard and boss-key pickup reachability, exit key requirements, reward stacking/choice behavior, and checks that every NPC patrol route and ambient student path stays clear of walls and props.
