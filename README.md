# Feline Wrestling Federation

Full-3D cat wrestling game. Cats in Halloween-costume wrestling gear rumble, scratch, bite, and throw each other around in a cat-scale wrestling ring.

Blueprint C — Physics Ragdoll Rumble: physics-driven cats, grab / throw / pounce / block, win by pin, ring-out, or last cat standing. Match types: free-for-all, King of the Ring, last cat standing.

## Play

Open `fwf-arena.html` in a browser. The arena is empty until cats are loaded.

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

Physics pass live (Dec 8, 2026): 36/36 headless checks, zero page errors. No cats in the repo yet — Kyle provides the GLBs, animations, SFX, and textures.
