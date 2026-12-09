# Feline Wrestling Federation

Full-3D cat wrestling game. Cats in Halloween-costume wrestling gear rumble, scratch, bite, and throw each other around in a cat-scale wrestling ring.

Blueprint C — Physics Ragdoll Rumble: physics-driven cats, grab / throw / pounce / block, win by pin, ring-out, or last cat standing. Match types: free-for-all, King of the Ring, last cat standing.

## Play

Open `fwf-arena.html` in a browser. Moxie, Mabel, and Margo are the permanent roster — they stay for sure. Moxie is the player. One slot stays open for a 4th cat GLB (an addition, never a replacement).

- Load cats: file picker or drag-and-drop a cat `.glb` onto the page. First cat loaded is the player. Up to 4 cats.
- Controls: WASD move, G grab, T throw, Space pounce, Shift block. Touch: drag joystick, tap a cat to pounce, hold to charge a throw, flick to fling, hold your own cat + pull back to slingshot, drag while grabbing to toss, swipe a foe to shove, hold Block to brace.
- Remove a cat from the setup panel; Remove all to empty the ring.

## Upload your files here

- `assets/cats/` — cat GLB models
- `assets/animations/` — FBX animations
- `assets/sfx/` — sound effects
- `assets/textures/` — textures and environment objects

## Files

- `fwf-arena.html` — the arena with the physics pass (cannon-es ragdoll, match rules, GLB loader)
- `feline-wrestling-federation-blueprints.html` — the three blueprint options; Blueprint C was picked

## Status

Permanent roster (Dec 8, 2026): Moxie, Mabel, and Margo auto-load into the ring — they stay for sure, future cats are additions in the 4th slot, not replacements. Each gets a big FWF entrance at match start (lasers, fog, pyro, sparklers, and its own theme song), player last, with a Skip button. Physics pass: 36/36 headless checks, zero page errors.

Phone-playtest follow-up live (Dec 8, 2026): ring scaled 3x (CAT_RING_SCALE 1.5, 9 m ring, side-on gameplay camera), entrances now cut between four camera angles with a big per-cat name card showing only the cat's name, real pooled cat animations drive every state (idle, walk, running leap, laying, defensive scared, stand on hind legs) from the three cat GLBs plus `assets/animations/morecatanimations.glb`, and touch controls v1 — drag joystick, tap an opponent to pounce, hold-drag-release charged throws (sweet-spot band, fumble on over-hold, +50% Perfect bonus on the beat), hold the Block button to brace. Keyboard controls (WASD/G/T/Space/Shift) still work. Headless-verified at phone aspect (390×844). Kyle provides his own GLBs, animations, SFX, and textures.

Match-feel pass live (Dec 9, 2026): new elevated broadcast camera (33° down, three-quarter angle, gentle follow on the action centroid) replacing the square-on side view; HP 250 per cat with live HUD health bars (name + colour + bar, damage flash) — pounce 5, throw impact 6–10, blocking halves throw damage; pin is a 3-count with a kick-out at two if the downed cat is above 30% HP, KO at 0 HP; ring-out replaced by a 10-count count-out with the referee count on screen, and fights spill outside the ring — the invisible rope wall is gone, cats brawl on the arena floor and hop back in, AI steers back unless brawling; guardrails re-cut so the segments meet cleanly at the corners (ramp-side gap kept); the apron rumbles and the ropes wobble on big impacts (pounce, throw, slam, rope brush), with a small camera micro-shake on the biggest hits only. AI-vs-AI full match measured headless at 73 s sim time. Headless-verified at phone aspect (390×844), zero page errors.

Playtest-3 pass live (Dec 9, 2026): steel steps removed (physics bodies 32, no `steelSteps` in the scene); action slowed ~15% (MOVE_SPEED 2.0*S, pounce cap 4.7*S, throw 4.4*S, pounce cooldown 1.4 s, AI think 0.35+rand*0.25) — HP/damage and match rules unchanged; camera zoomed in (CAM_HOME 13, 9.5, 4.5, FOV 55, follow weight 0.65); brawl floor opened up (BARRICADE_DIST 11.1 m, floor 90*S); pyro gone big (PYRO_N 300, 4 entrance lasers, 240-point sparkler fountains at all 4 posts, win pyro at ring centre + posts, canvas spark/floor/banner textures plus real PNGs under `assets/textures/`); richer lighting (gobo spotlight, cool rim light, emissive apron/titantron), animated titantron, livelier crowd wave + flashes, ground shadow ring under each cat; entrances now 11 s per cat with a 2.75 s ramp-top taunt ('stand on hind legs', pyro + cheer + meow) and name cards showing only the cat's name — the Midnight/Waltz/Velvet named entrance themes were removed Dec 9, every cat gets the one shared white/gold FWF entrance look; all four gestures live (flick to fling, slingshot, grab-and-toss, swipe shove) alongside the charge throw; Animation Director v2 (ragdoll mode mid-flight with the mixer faded out, alternating paw attacks up close, get-up through 'from laying to sitting', speed-picked move clips — true per-limb ragdoll visual is not possible in this architecture, the GLB visual follows only the torso quaternion, so limp bind pose + physics torso spin is the approximation); sound banks live (bell/meow/hiss/yowl/growl, random variant, no immediate repeat, ~1 s per-cat vocal cooldown, procedural synth fallback for every bank; bell x1 at fight start, x3 + cheer at the win, soft bell tick on each pin-count second — see `assets/sfx/README.md` for the full action map). Headless-verified at phone aspect (390×844): zero page errors, 3 cats load, full AI match 74 s sim (Mabel wins), thrown cats ragdoll mid-flight (mixer weight 0), paw attacks both sides seen, get-up clip seen, win pyro seen on a focused re-check. Still owed: Kyle's phone playtest for touch/drag feel and the real-device read on the new camera and pace.

Taunt headshot fix live (Dec 9, 2026): the entrance lasers were crossing the taunt camera's line of sight from behind the stage and blocking the cat — during the 2.75 s ramp-top taunt the 4 laser cones are now hidden and the laser spots are at intensity 0, fading back in over ~0.5 s once the walk starts and sweeping the ring (never aimed at the cat); the taunt is lit by ambient + rim + stage wash only. The taunt camera is now a tight headshot: FOV tightened 55 -> 42, camera ~2.7 m from the head pushing in to ~2.3 m with a slow arc and gentle handheld sway, head projected dead-centre. Mid-taunt pyro moved behind the cat and out to the sides, and taunt fog spawns low behind / to the sides instead of at the head. Headless-verified at 390×844 (probe4-taunt): zero page errors, laserFade 0 / cones hidden / spot intensity 0 through the whole taunt, head at screen centre (195, 420-428 vs centre 195, 422), laserFade 0.03 -> 0.53 -> 1.0 in the first half-second of the walk, Skip still ends entrances cleanly and FOV restores to 55. Screenshot: `workspace/fwf-test/shot-taunt-headshot.png`.
