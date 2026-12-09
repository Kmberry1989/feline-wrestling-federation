# FWF animations

`morecatanimations.glb` is the pooled animation batch: its clips join the
pool for **every** cat (the per-cat clip libraries in `fwf-arena.html` merge
the cat's own GLB clips with Mabel's, Margo's, Moxie's, and this batch).

## How clips are named

`CAT_LABELS` in `fwf-arena.html` maps each GLB's internal clip UUIDs to
canonical labels (`'stand on hind legs'`, `'idle, curious'`, `'running
leap'`, `'left paw attack'`, `'dodge'`, … — 40 pooled clips). The animation
director (`updateCatClips`) picks clips by phase:

- KO/out/down-stopped → `'laying'` / get-up `'from laying to sitting'`
- Taunt → `'stand on hind legs'` (fallback `'idle, curious'` / `'excited trot'`)
- Airborne after a throw/pounce → ragdoll mode (mixer faded out, torso spins)
- Grabbing → `'stand on hind legs'`; blocking → `'defensive scared'`
- Close encounter → alternating `'left paw attack'` / `'right paw attack'`
- Pounce missed → `'dodge'`; approach → `'slow walk'` / `'trot'` / `'gallop'` by speed

## Adding clips

Drop a new `.glb` (or FBX converted to GLB) with clips here, add its UUID →
label entries to `CAT_LABELS`, and the pool picks them up — no engine
changes needed.

## Wishlist (Kyle's FBX list)

- A dedicated **roll / tumble** clip. It does not exist yet: tumbling is
  currently the ragdoll mode (mixer faded out, physics torso spin), which
  is the correct approximation until a real roll clip lands.
