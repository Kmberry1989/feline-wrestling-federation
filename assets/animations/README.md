# FWF animations

`sketchfab-retargeted.glb` is the game's animation set (Dec 11, 2026):
255 in-place clips, 85 per cat — Kyle's Sketchfab set retargeted onto the
cats' 33-bone rigs. Kyle's call: **new set only** — the original per-cat
clips embedded in the cat GLBs and the old `morecatanimations.glb` pool
are no longer loaded. The files stay in the repo; the game ignores them.

`metarig-retargeted.glb` is the same set baked for the nicer Tripo models'
metarigs. It shipped briefly on Dec 11, 2026 and was reverted the same
day — the animations deformed in motion. It stays in the repo while the
retarget is redone properly; the game does not load it.

## How clips are named

Clips are named `<Cat> - <ClipName>-IP` (`Moxie - Walk-IP`,
`Mabel - Attack_Left-IP`, `Margo - Death_01-IP`). The game registers them
per cat by readable name; each cat uses its own 85, and a missing clip
falls back to another cat's same clip (same bone names). The animation
director (`updateCatClips`) picks clips by phase:

- KO → `Death_01`/`Death_02` into the held `Death_01_Pose`/`Death_02_Pose`
- Down → `Lying_00/01/02`; get-up `Trans_Lying_to_Sitting` then
  `Trans_Sitting_to_Idle`
- Winner → `Sitting_00/01/02` victory sit
- Taunt / grabbing / blocking → `Agressive_01` (arched threat display)
- Airborne after a throw/pounce → ragdoll mode (mixer faded out, torso spins)
- Hit → `Hit_Head/Chest/Pelvis L/R Light`, `Heavy` on big hits
- Pounce glide → `JumpX_Loop`; landing → `Attack_Agressive_Legs_01/02`
- Close encounter → alternating `Attack_Left` / `Attack_Right`
- Pounce missed → `JumpX_Start` hop; approach → `WalkSlow`/`Walk`/`Trot`/
  `Run`/`Sprint` by speed, `Sneak` stalk when slow with an opponent near
- Idle → `Idle_00/01/02/Idle_03_LookAround` rotating

## Replacing the set

Drop a new `.glb` at the same path/name (`metarig-retargeted.glb`) with
clips named `<Cat> - <ClipName>-IP` targeting the metarig bones listed
above. Animate in place — the game flattens spine X/Z travel (physics
owns horizontal movement) and clamps spine Y near standing height.
Zero-duration clips are held static poses.

## Wishlist

- A dedicated **roll / tumble** clip. It does not exist yet: tumbling is
  currently the ragdoll mode (mixer faded out, physics torso spin), which
  is the correct approximation until a real roll clip lands.
- Bite (and shake), body slam, pin hold, kick-out, stalk crouch + butt
  wiggle.
