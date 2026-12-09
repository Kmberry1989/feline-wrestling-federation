# Feline Wrestling Federation

Full-3D cat wrestling game. Cats in Halloween-costume wrestling gear rumble, scratch, bite, and throw each other around in a cat-scale wrestling ring.

Blueprint C — Physics Ragdoll Rumble: physics-driven cats, grab / throw / pounce / block, win by pin, ring-out, or last cat standing. Match types: free-for-all, King of the Ring, last cat standing.

## Play

Open `fwf-arena.html` in a browser. Moxie, Mabel, and Margo from Double Agent load automatically as the stand-in roster — Moxie is the player. One slot stays open for your own cat GLB.

- Load cats: file picker or drag-and-drop a cat `.glb` onto the page. First cat loaded is the player. Up to 4 cats.
- Controls: WASD move, G grab, T throw, Space pounce, Shift block.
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

Stand-in roster live (Dec 8, 2026): Moxie, Mabel, and Margo from Double Agent auto-load into the ring until Kyle's own cat GLBs arrive — each with a unique entrance at match start (lasers, fog, pyro, and a theme), player last, with a Skip button. Physics pass: 36/36 headless checks, zero page errors.

Phone-playtest follow-up live (Dec 8, 2026): ring scaled 3x (CAT_RING_SCALE 1.5, 9 m ring, side-on gameplay camera), entrances now cut between four camera angles with a big per-cat name card (Moxie MIDNIGHT, Mabel WALTZ, Margo VELVET), real pooled cat animations drive every state (idle, walk, running leap, laying, defensive scared, stand on hind legs) from the three cat GLBs plus `assets/animations/morecatanimations.glb`, and touch controls v1 — drag joystick, tap an opponent to pounce, hold-drag-release charged throws (sweet-spot band, fumble on over-hold, +50% Perfect bonus on the beat), hold the Block button to brace. Keyboard controls (WASD/G/T/Space/Shift) still work. Headless-verified at phone aspect (390×844). Kyle provides his own GLBs, animations, SFX, and textures.

Match-feel pass live (Dec 9, 2026): new elevated broadcast camera (33° down, three-quarter angle, gentle follow on the action centroid) replacing the square-on side view; HP 250 per cat with live HUD health bars (name + colour + bar, damage flash) — pounce 5, throw impact 6–10, blocking halves throw damage; pin is a 3-count with a kick-out at two if the downed cat is above 30% HP, KO at 0 HP; ring-out replaced by a 10-count count-out with the referee count on screen, and fights spill outside the ring — the invisible rope wall is gone, cats brawl on the arena floor and hop back in, AI steers back unless brawling; guardrails re-cut so the segments meet cleanly at the corners (ramp-side gap kept); the apron rumbles and the ropes wobble on big impacts (pounce, throw, slam, rope brush), with a small camera micro-shake on the biggest hits only. AI-vs-AI full match measured headless at 73 s sim time. Headless-verified at phone aspect (390×844), zero page errors.
