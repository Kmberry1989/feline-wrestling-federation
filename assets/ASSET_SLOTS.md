# FWF — every replaceable asset (the complete map)

Kyle's rule for this game: **drop your file at the same path and name, and it
takes over — no code change.** Every row below is a slot that already works
that way. If a file is missing, the game falls back to what it already does
(canvas art, procedural sound, or a synth), and never breaks.

Binary files (`.glb`, `.png`, `.mp3`) travel to GitHub by **browser upload**,
not the text snapshot push — same as the earlier placeholder batches.

---

## 1. Cats — `assets/cats/`

| Path | What it replaces | If missing |
| --- | --- | --- |
| `Moxie.glb` | Moxie (permanent roster) | The cat does not load; the game runs with the rest |
| `Mabel.glb` | Mabel (permanent roster) | Same |
| `Margo.glb` | Margo (permanent roster) | Same |
| 4th slot — any `.glb` | A new cat, an addition — never a replacement | Slot stays empty on the select screen |

- **Nicer models (not in game yet):** `Moxie-nicer.glb` /
  `Mabel-nicer.glb` / `Margo-nicer.glb` (Tripo) stay in the repo. Swapped
  in Dec 11, 2026, reverted the same day — retargeted animations deformed
  in motion. They return once the retarget is redone and Kyle approves.

- **In-game, no code:** file picker or drag-and-drop a `.glb` onto the page.
  First cat loaded is the player; a mid-match load waits at ringside and
  joins the next match. Max 4 cats.
- **Auto-load like the permanent three:** drop the `.glb` in this folder and
  add one line to the `PERMANENT_CATS` list in `fwf-arena.html` (that one line
  is the only code touch; it gets a neutral entrance until an entry is added
  to `ENTRANCE_CONFIGS`).
- **Requirements:** rigged `.glb` whose bone names match the pooled clip
  set (metarig names: `spine`, `spine.001` …, `upper_arm.L`, `thigh.L`,
  `tail.001` …) or the clips will not bind. DRACO-compressed files work —
  the loader already wires the DRACO decoder.
- **Do not** put a fake/placeholder cat GLB here — a real cat GLB is either
  Kyle's file or nothing. The cats are his real cats; only their GLBs ever
  depict them.

## 2. Animations — `assets/animations/`

| Path | What it replaces | If missing |
| --- | --- | --- |
| `morecatanimations.glb` | Shared pool of the original animation set (dodge, paw attacks, rear-up taunt, sneak); per-cat clips are embedded in the cat GLBs | Cats lose the shared combat clips; the game still runs |

- **Original animations (Kyle, Dec 11, 2026):** the retargeted Sketchfab
  sets (`sketchfab-retargeted.glb`, `metarig-retargeted.glb`) shipped and
  were reverted the same day — twisted in motion. They stay in the repo,
  not loaded. Do not reintroduce retargeted sets without Kyle's ask.
- **Replacing clips:** the game maps the embedded/pool clips by label in
  code; new clips go in the cat GLBs or the pool file targeting the
  33-bone rigs (`Hips`, `Spine`–`Spine3`, `Neck`, `Neck1`, `Head`, `Jaw`,
  `Left/RightShoulder`, `Arm`, `ForeArm`, `FrontFoot`, `FrontToeBase`,
  `UpLeg`, `Leg`, `HindFoot`, `HindToeBase`, `Tail1`–`Tail6`).
  Each cat uses its own 85; a missing clip falls back to another
  cat's same clip. Animate in place — the game flattens spine X/Z travel
  (physics owns horizontal movement) and clamps spine Y near standing
  height. Zero-duration clips are treated as held static poses.
- **Wired states:** rotating idles, WalkSlow/Walk/Trot/Run/Sprint by speed,
  Sneak stalk, JumpX_Loop pounce glide, Attack_Agressive_Legs landing,
  Attack_Left/Right paw attacks, Agressive_01 taunt/grab/block, Hit_*
  flinches (Light/Heavy), Lying down + Trans_* get-up, Death_01/02 into
  held Death poses on KO, Sitting victory sit, JumpX_Start dodge hop.
- **Wishlist (no real clip yet — the game approximates these):** roll /
  tumble (currently ragdoll mode), bite (and shake), body slam, pin hold,
  kick-out, stalk crouch + butt wiggle. Animate in place in
  `fwf-cats-animations.blend` and send the clips back.

## 3. Sound — `assets/sfx/` (all placeholders today)

Every `.mp3` here is a procedurally generated placeholder. Replace with a
real recording at the **same path and name** — no code change. Missing file
→ WebAudio synth version of the same sound. Prefer mono.

### Cat vocal banks (random variant per action, no immediate repeat)

| Bank | Files |
| --- | --- |
| Bell | `bell/bell-start.mp3`, `bell/bell-end.mp3` |
| Meow | `cats/meow-1.mp3`, `cats/meow-2.mp3`, `cats/meow-3.mp3` |
| Hiss | `cats/hiss-1.mp3`, `cats/hiss-2.mp3`, `cats/hiss-3.mp3` |
| Yowl | `cats/yowl-1.mp3`, `cats/yowl-2.mp3` |
| Growl | `cats/growl-1.mp3`, `cats/growl-2.mp3` |

To add a 4th variant: drop the file in and add one line to `SFX_BANKS` in
`fwf-arena.html` — nothing else changes.

### One-shot effects

| File | Used for |
| --- | --- |
| `impact.mp3` | Pounce / throw impact thud |
| `whoosh.mp3` | Pounce / throw whoosh |
| `slam.mp3` | Hard slam (big throw impacts) |
| `bell.mp3` | Ring bell (legacy single file) |
| `crowd-cheer.mp3` | Crowd cheer swell (taunts, pins, wins) |
| `pyro.mp3` | Pyro boom |
| `count-beep.mp3` | Referee beep on each pin-count tick |
| `fanfare.mp3` | Victory fanfare on the win |

### Break sounds (destructibles) — **no files yet, synth only**

| File | Used for |
| --- | --- |
| `break-cardboard.mp3` | Cardboard boxes breaking |
| `break-wood.mp3` | Wooden crate / table breaking |
| `break-ceramic.mp3` | Potted plant pot shattering |
| `break-glass.mp3` | Trophy case glass shattering |
| `break-metal.mp3` | Folding chair breaking |
| `break-cups.mp3` | Cup pyramid scattering |

These slots exist in code (`SFX_DEFS`) with synth fallbacks, but no `.mp3`
has been recorded yet. Drop a recording at the path and it takes over.

### Entrance themes — `assets/sfx/themes/`

| File | Used for |
| --- | --- |
| `moxie.mp3` | Moxie's entrance theme (loops) |
| `mabel.mp3` | Mabel's entrance theme (loops) |
| `margo.mp3` | Margo's entrance theme (loops) |

Loaded by cat name (`themes/<lowercase-name>.mp3`), so a new cat's theme
needs no code change — just drop `themes/<name>.mp3` in. Keep replacements
loop-clean (exact bars) or the loop seam will click.

## 4. Textures — `assets/textures/`

### Arena / menu art (generated placeholders — replace at same path/name)

| File | Wired to | Size |
| --- | --- | --- |
| `fwf-spark.png` | Pyro + sparkler particle sprite | 128×128 |
| `fwf-floor-paws.png` | Arena floor texture | 1024×1024 |
| `fwf-banner.png` | Gold FWF banner on the commentator-table cloth | 1024×320 |
| `fwf-logo.png` | Gold FWF + paw wordmark — select header + winner panel (`<img>`, hidden if missing) | 1024×1024 |
| `fwf-poster.png` | Empty arena poster art — select screen background | 1280×853 |
| `fwf-belt.png` | Championship belt (gold plates, red strap, paw buckle) — King of the Ring champion marker | 1200×400 |
| `fwf-crowd-banner.png` | Red/gold FWF banner on the front barricade | 1600×534 |

If a file is missing the game keeps the canvas version (or, for the logo,
hides the image and keeps the text header).

### Belt parts — `assets/textures/belt/` (NEW, Dec 10, 2026)

The belt is built in layers in `drawBelt()`. Each layer's artwork is now a
file slot. **All belt files are GRAYSCALE artwork** — the game multiplies
the chosen tint over them exactly as it does the canvas art, so a
replacement changes the artwork, never the colours, layout, or symmetry.
Missing file → the canvas drawing for that layer (the belt never breaks).

| File | Layer it replaces | Notes |
| --- | --- | --- |
| `strap-base.png` | Strap base: grey leather + grain | 1024×320. The strap colour tint multiplies over it. Stitching/edge stay in code. |
| `plate-classic.png` | Classic plate face | 512×512, transparent outside the shape. Finish gradient (bronze/silver/gold) multiplies over it. |
| `plate-shield.png` | Shield plate face | Same. |
| `plate-paw.png` | Paw plate face | Same. The paw pad itself is the gem layer (see below). |
| `plate-star.png` | Star plate face | Same. |
| `gem.png` | Gem / paw-pad face | 256×256, transparent outside the circle. Gem colour multiplies over it; the specular highlight is re-added in code so the gem keeps its sparkle. |

The placeholders are exports of what the canvas code already draws, so the
belt looks the same with them in place as without them. Any size works —
the game draws each file scaled into its layer — but keep them grayscale
(or near-white) or the tints will shift: a coloured file tints the belt
with its own colour on top of the chosen one.

### Prop materials — `assets/textures/props/` (NEW, Dec 10, 2026)

One texture per destructible material, wired into the 7 arena props.
Missing file → the procedural material already in the game.

| File | Materials it replaces | Props using them |
| --- | --- | --- |
| `wood.png` | `wood`, `darkWood` | Crate, table legs, trophy-case base/lid |
| `cardboard.png` | `cardboard` | Stacked boxes |
| `ceramic.png` | `terra` | Potted plant pot |
| `glass.png` | `glass` | Trophy case panels (opacity 0.35 stays) |
| `metal.png` | `steel` | Chair frames |
| `plastic.png` | `cupRed`, `cupBlue`, `cupYellow`, `chairBlue` | Cup pyramid, chair seat/back |

Colours multiply over the file, so cups keep their red/blue/yellow and dark
wood stays dark. These are full textures (not grayscale) — match the current
procedural colours (see the placeholders) and the props look the same.

### Crowd cutouts — `assets/textures/crowd/` (NEW, Dec 12, 2026)

The front three crowd rows are flat WWF Attitude-style cutout people with
hand-held signs (generic canvas-drawn placeholders today, 2-frame arm-swap
cheer, bobbing with the crowd wave). Real people — Kyle and folks he
knows, as easter eggs — swap in from photos:

1. Drop a **transparent PNG** cutout in this folder: upper body, front
   facing, head near the top, roughly **512×768** (any size works; it is
   drawn on a 1.5×2.4 m plane, waist at the bottom edge).
2. Add one line to `CROWD_PHOTO_CUTOUTS` in `fwf-arena.html`, e.g.
   `'assets/textures/crowd/kyle.png',` — that one line is the only code
   touch. Each listed photo takes a reserved front-row slot (the generic
   cutout there steps aside) and bobs/tilts with the crowd.
3. **Crowd signs — `assets/textures/signs/`** (handwritten set, Dec 13,
   2026): 18 marker-on-board sign images (`sign-moxie-rules.jpg`,
   `sign-cat-fight.jpg`, …), 512×341 JPEGs. The three cat signs
   (MOXIE RULES / MABEL IS MY CHAMPION / MARGO 4 LIFE) are always up; the
   other 15 shuffle across the remaining sign holders each load. To
   replace a sign, drop a new image at the same path/name — no code
   change. To add one, drop the image in this folder and add one line to
   `CROWD_SIGNS` in `fwf-arena.html` (phrase + path; the phrase is also
   the canvas fallback if the image is missing, so a missing file just
   shows the typed board — the game never breaks).

Heads-up: the live site is public, so photo faces are visible to anyone
with the link. If a listed file is missing, that slot just keeps its
generic cutout — the game never breaks.

4. **Real people — `assets/textures/crowd-people/`** (Dec 13, 2026): Kyle
   and 11 of his people sit in front-row seats as easter eggs. Each person
   is one WebP atlas (`<slug>-atlas.webp`, 5×3 grid of 384×512 cells, 11
   poses: cheer ×3, sign ×2, boo ×2, shock ×2, sad ×2) listed in
   `people-manifest.json` (pose categories, atlas cells, blank-board
   rects). Expressions react to the match — shock at near-falls and big
   throws, boo/sad/cheer split on a fall — and a rotating few hold signs
   with the handwritten boards composited onto their blank boards at load.
   To swap a person's poses, replace their atlas at the same path/name
   (same grid) — no code change. A missing atlas/manifest just leaves the
   generic cutouts in those seats.

## 5. What is NOT a file slot

- **Arena geometry** — ring, ropes, apron, stage, ramp, barricades, crowd
  layout (rows, dots, flashes), lighting, sky: procedural code in
  `fwf-arena.html`. Crowd *faces* are a slot (see §4, crowd cutouts).
  Environment GLBs (kitchen, garden) are a future build, not a slot yet.
- **Belt structure** — plate positions, symmetry, unlock rules, the layer
  order: code. Only the artwork layers above are slots.
- **Match rules, physics constants, unlock thresholds** — code.
- **`CAT_LABELS` clip mapping** — one line per new clip (see §2).
- **Multiplayer relay URL** — code default (`FWF_RELAY_URL`); the relay
  itself lives in `workers/fwf-multiplayer/`.
- **Cat rigs** — a replacement GLB must be a rigged cat (Mixamo-style) for
  the pooled clips to retarget onto it.
