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

## 3. Sound — Sound Lab synth picks (2026-12-13)

Kyle picked variants in the FWF Sound Lab and those exact WebAudio synth
recipes now play in game — no `.mp3` files for these categories:

| Category | Pick | Trigger |
| --- | --- | --- |
| Bell | C (bright ding) | ×1 match start, ×3 finish |
| Meow | B (chirpy) | Taunt / victory / pounce |
| Hiss | C (spitty) | Grab / block |
| Yowl | A (rising wail) | Thrown / hard landing |
| Growl | A (low rumble) | Pinned / low HP |
| Whoosh | A (fast throw) | Pounce / throw |
| Impact | B (slam + spring rattle) | Hits; heavier for slams |
| Breaks | A (realistic debris) | Destructibles (wood/glass/cardboard; ceramic = glass, cups = quiet crumple) |
| Crowd | A (warm swell) | Big moments |
| Pin count | A (referee mat slaps) | Each count tick |
| Moxie theme | A (punk rock riff, 178 BPM) | Entrance loop |
| Mabel theme | A (glam metal, 126 BPM) | Entrance loop |
| Margo theme | C (orchestral hits, 100 BPM) | Entrance loop |

Fourth-slot / unknown cats get Moxie's punk theme as the neutral default.
Vocals get a subtle ±3% detune per play so repeats don't sound identical.
Old placeholder `.mp3` files under `assets/sfx/` are no longer loaded for
the categories above (kept in the repo, unused).

Round 2 picks (2026-12-13, `fwf-sound-lab-round-2`) — exact synth
recipes, no `.mp3` files; pyro/fanfare/break-metal placeholder files are
no longer loaded either:

| Category | Pick | Trigger |
| --- | --- | --- |
| Pyro | B (firework burst) | Entrances / win celebration |
| Fanfare | A (brass champion) | Victory |
| Break metal | C (tinny clatter) | Folding chair breaking |
| Scratch | B (single fast swipe) | Close-encounter paw attacks |
| Dodge | A (air slip) | Pounce missed |
| Kick-out | B (spring escape) | Kick-out at the 2-count |
| Rope twang | B (elastic boing) | Brushing past ropes (throttled) |
| Apron rumble | C (cinematic sub shake) | Big impacts (throttled) |
| Soft landing | C (springy hop) | Apron re-entry hop |
| Throw charge | A (rising ticks) | While charging; stops on release/cancel |
| Sweet-spot | C (harp glint) | Charge entering the 0.65–0.90 band |
| Perfect | C (arcade perfect) | On-beat charged release |
| Fumble | C (dull drop) | Over-held charge |
| UI tap | C (glass blip, single) | Menu buttons |
| UI confirm | A (two-note confirm) | Select cat / start / rematch |
| UI back | A (low pop down) | Setup / end / leave / exit / done |
| Belt unlock | A (gold arpeggio) | New belt unlock on winner panel |
| Training complete | C (level-up chiptune) | Checklist finished |
| MP join | A (friendly doorbell) | Room create/join, ready, opponent ready |
| MP disconnect | C (soft warning chime) | Socket drop / opponent disconnect |
| KO sting | C (arcade KO) | KO fall (host + guest event) |
| Purr | A (real low purr) | Winner settles after celebration |
| Bite | C (cartoon snap) | Grab hold (no bite move yet) |
| Challenger/crown | B (drum roll & crown chime) | KotR challenger enters / crown changes |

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

### Crowd — photo people only (Dec 13, 2026)

The audience is ONLY the 12 photo people (Kyle + 11 of his people).
Generic cartoon cutouts, generic sign-holders, back-row dots and camera
flashes were removed at Kyle's word — no non-photo crowd anywhere.

- **Real people — `assets/textures/crowd-people/`**: each person is one
  WebP atlas (`<slug>-atlas.webp`, 5×3 grid of 384×512 cells, 11 poses:
  cheer ×3, sign ×2, boo ×2, shock ×2, sad ×2) listed in
  `people-manifest.json` (pose categories, atlas cells, blank-board
  rects). Everyone alternates ~20 s holding a sign (handwritten board
  composited onto their blank board) and ~20 s rotating expressions,
  staggered so half hold signs at any moment; match reactions override
  the expressions phase. To swap a person's poses, replace their atlas
  at the same path/name (same grid) — no code change. A missing
  atlas/manifest just leaves that seat empty.
- **Crowd signs — `assets/textures/signs/`**: 18 handwritten
  marker-on-board JPEGs (512×341), one assigned per person in manifest
  order. Replace at the same path/name — no code change.

Heads-up: the live site is public, so photo faces are visible to anyone
with the link.

## 5. What is NOT a file slot

- **Arena geometry** — ring, ropes, apron, stage, ramp, barricades, crowd
  layout, lighting, sky: procedural code in
  `fwf-arena.html`. Crowd *people* are a slot (see §4, crowd).
  Environment GLBs (kitchen, garden) are a future build, not a slot yet.
- **Belt structure** — plate positions, symmetry, unlock rules, the layer
  order: code. Only the artwork layers above are slots.
- **Match rules, physics constants, unlock thresholds** — code.
- **`CAT_LABELS` clip mapping** — one line per new clip (see §2).
- **Multiplayer relay URL** — code default (`FWF_RELAY_URL`); the relay
  itself lives in `workers/fwf-multiplayer/`.
- **Cat rigs** — a replacement GLB must be a rigged cat (Mixamo-style) for
  the pooled clips to retarget onto it.

## 6. Menu, audience, backstage segments, Story Mode (2026-12-13)

- **Menu wizard** — match type → options → pick your cat; opponents are
  chosen automatically. There is no load/remove-cat UI; the roster is the
  roster (a 4th cat already in roster data still appears as a pick).
- **Audience** — all 12 photo people sit in two rows on the camera-facing
  side of the bowl (west arc, ramp gap clear) so everyone is visible in
  the initial broadcast framing.
- **Backstage sets** — interview backdrop/mic boom, corridor (security
  cam), locker room, and parking lot are procedural code in
  `fwf-arena.html` (garden variant deferred). Segments are skippable;
  interview captions are always funny. Debug: `__fwfArena.test.segment(kind)`
  with `pre-interview`, `post-interview`, `corridor-sneak`,
  `locker-staredown`, `parking-ambush`.
- **Story Mode** — three chapters vs the other roster cats, scripted
  segment beats between matches, progress in `localStorage`
  (`fwf-story-v1`: cat, rivals, chapter, heat, wins). Losing a chapter
  offers a chapter rematch; winning the final earns the belt.

## 7. Generated textures (2026-12-13)

Image-generated, compressed WebP (~1.03 MB total), procedural fallback if
a file is missing: belt `assets/textures/belt/{leather,goldplate,
centerplate,gems}.webp` (strap tint / finish / gem variants overlay so
unlocks stay distinct; centre plate banner carries the cat name), arena
`assets/textures/{ringmat,apron}.webp` (mat markings redrawn over the
canvas texture), segment sets `assets/textures/{interview-backdrop,
locker-wall,corridor-wall,corridor-floor,asphalt}.webp` (corridor floor:
dark 6x6 tile grid, cable border cropped, 1 tile = 1 m), destructibles
`assets/textures/props/{cardboard,cratewood}.webp` (whole + pieces share
the material). Texture pass 2 (same day): `assets/textures/{ring-logo,
turnbuckle,ramp,stage-screen}.webp` — ring centre logo composited over
the mat canvas (FWF verified), turnbuckle pad (gold star), ramp diamond
plate, titantron LED screen (scroll stops on upgrade). Paw rule (Kyle,
Dec 13): repeating paw-print patterns removed everywhere — apron, ring
mat, interview backdrop, ramp, stage screen, arena floor decals, crowd
banner (stars instead); a single paw emblem stays where it makes sense
(ring logo, belt centre plate). The 3D belt stand beside the stage was
removed from the arena view (it clipped at the top of the match frame);
belt displays in Belt Studio, cat pick, locker room, and the winner
panel stay. Menu (same day): tap a selection to advance (no Next/Start
buttons; tap cat = start), only Story Mode + Multiplayer 1v1 offered
(other modes hidden, code intact) plus Belt Studio, generated icons
`assets/textures/icons/{icon-story,icon-multi,menu-icons}.webp`, and
procedural menu music (112 BPM minor groove, mute toggle in the header,
`__fwfArena.test.sfx.menuMusic()`).

Apron + worn belt (Kyle, Dec 13, later): apron is now MEOW IS WAR —
black curtain, distressed red/white/red slab letters (RAW IS WAR ring),
generated banner verified letter-exact and cropped to apron aspect in
`assets/textures/apron.webp` (2048x336), single banner per side, no
repeat/scroll; procedural canvas fallback draws the same words. Ropes
stay red, mat surround darkened, ring logo kept. Worn belt flattened
entirely: thin elliptical strap band + flat centre/side plates + flat
gem discs (no torus), same generated belt textures and size.
Interview backdrop (Kyle, Dec 13, later): plain flat wallpaper, no logo,
no lighting gradient (`assets/textures/interview-backdrop.webp`, unlit
MeshBasicMaterial, backdrop plane angled slightly). Plant geometry
rebuilt: individual bent leaves on curved stems in layered rings,
rimmed tapered pot + saucer + soil, foliage texture v2; break pieces
unchanged.

Kitchen + Garden arenas (Kyle, Dec 14): alternate match environments
picked in the wizard options step (Arena/Kitchen/Garden, applies to the
next match in any mode; multiplayer host's pick rides the snapshots).
Textures `assets/textures/{kitchen-floor,kitchen-cabinets,garden-grass,
garden-fence}.webp` (generated, seamless-tiled floors; kitchen floor is
the v2 cream/terracotta diamond). Kitchen: perimeter counters (tops
standable), island with cup pyramid, fridge/stove/sink, pendant lights,
entrance through the west door, all 13 photo people along the north +
west counters. Garden: lawn, picket fence with roses, flower beds,
tree, cat tree, birdbath (cups on the bowl), entrance through the west
gate, crowd behind the north + west fence, daylight. No ropes/apron in
either; boundary is counters/walls or fence; pin/KO rules unchanged.
Hub: kitchen door off the backstage corridor (north, hall to the
kitchen's SW corner), garden gate out of the parking lot (west); both
walkable with breakable props. Environment viewer has Kitchen + Garden.

Exported concept meshes (Kyle, Dec 25): `assets/meshes/mesh-<name>.glb`
(38 objects from his concept images, decimated, 512 WebP textures, Draco)
integrated across arena/barricade/truss/mixer, backstage (lockers, bench,
doors, dumpster, studio lights, bins, cones, crates, chairs), kitchen
(oven, fridge, sink, island, cabinets, kettle, mug, window, curtains,
clock, pendants), garden (birdbath, fence, stepping stones, slat table,
tray). Garden plants via `assets/plants/plant-{tree,rose-bush,sunflower,
hanging-basket,flower-bed,hedge}.glb`, all enabled in manifest.json.
Every mesh GLB has `whole` + `piece_01..N` (split chunks): destructible
props break into their own polygon pieces on a flying-cat impact
(thresholds by impact speed; chairs flatten first). Skipped: gibberish
crate, black backdrop (grey curtain stays), unidentified loop, cardboard
fragments. Procedural versions remain as load fallback.
