# FWF multiplayer relay

Cloudflare Worker + Durable Object rooms for online 1v1 in the Feline
Wrestling Federation. Live at
`https://fwf-multiplayer.kylematthewberry.workers.dev`
(deployed Dec 10, 2026 — see Deploy).

## Design — the relay does NOT simulate the game

FWF is a cannon-es physics game (ragdoll cats, grabs, throws, pins) that
cannot run in a Worker, so the match simulation lives in the **host**
player's browser (slot 0). This relay is a lobby + message router +
referee:

- **Lobby:** room codes, player names, picked cats, and each player's
  **belt** — the portable Belt Studio JSON (`{v:1, cat, strap, plate,
  finish, gem}`) — which is the player's representation in the lobby.
- **Router:** guest input packets → host; host snapshots → guest.
  The relay does not interpret either payload, it only checks the
  sender's slot and a numeric `seq` / `tick`.
- **Referee:** ready-up + start, 30-second disconnect forfeit, 2-hour
  room TTL. The host is authoritative for falls (pin / KO / count-out)
  and sends an `end` packet; the relay records it and broadcasts the
  final state.

Netcode in plain terms: the host runs the real physics for both cats.
The guest's taps and drags travel to the host as input packets; the host
applies them to the guest's cat, simulates, and sends back snapshots
(positions, HP, pin state) about 10 times a second. The guest renders
both cats from those snapshots. If either player disconnects, the other
sees "opponent left" and has 30 seconds to come back; after that the
player still connected wins by forfeit. Late join is not supported —
reconnect with the same token within 30 seconds is.

## Protocol

```
POST /api/rooms/create {name, cat, belt} -> {code, token, slot:0}
POST /api/rooms/join   {code, name, cat, belt} -> {code, token, slot:1, host:{name,cat,belt}}
WS   /room/<CODE>?token=<token>
```

Server → client:

- `{type:'welcome', slot, code, reconnectSeconds:30}`
- `{type:'state', players:[{slot,name,cat,belt,ready,connected}|null], started, finished, winner, reason, paused}`
- `{type:'start'}` — both ready + both connected; instant start, no entrances
- `{type:'input', ...}` — guest → host only (opaque)
- `{type:'snap', ...}` — host → guest only (opaque)
- `{type:'end', winner, how}` — host → guest; `how` is `pin` | `ko` | `count-out` | `forfeit`

Client → server:

- `{type:'ready', ready:boolean}`
- `{type:'input', seq, move:{x,z,mag}, block, act}` — guest only.
  `act` is null or `{kind, dx, dz, power, target}` with kind in
  `pounce | grab | release | throw | flick | sling | toss | shove`.
- `{type:'snap', tick, cats:[{slot,x,y,z,q:[x,y,z,w],vx,vy,vz,hp,state,blocking,grabbing,grabbedBy,down,downTimer,outTimer}], pin, msg, falls, events:[{seq,kind,...}]}` — host only, ~10 Hz.
  Event kinds: `pounce | grab | throw | slam | damage | pinTick | pinStart | kickOut | ko | count | bell | win`.
- `{type:'end', winner, how}` — host only.

Validation: cats must be Moxie, Mabel, or Margo (a custom file-loaded
cat cannot render on the other machine). Belts are validated by shape
only (`v:1`, matching cat, short lowercase layer ids) — the arena
validates layer ids against its own tables before rendering a remote
belt. Names are stripped of `<`/`>` and capped at 18 characters.

## Wins and belt unlocks

Wins in multiplayer count toward belt unlocks the same as local wins
(1 win → Silver). Each client records only its OWN win
(`beltRecordWin` in the arena gates on `winner.isPlayer`), so a win is
never double-counted. 1v1 is FFA rules, so there is no KotR win in a
networked match — **Gold stays KotR-only**.

## Deploy

```sh
npm install
npm test
npx wrangler deploy
```

**Redeploy rule (learned from the Double Agent relay): OMIT the
`migrations` block on redeploy.** Resending `new_tag v1` fails HTTP 412
because the tag is already v1 — only include migrations on the first
deploy or when Durable Object classes change. If a redeploy fails with
412, remove the `migrations` key from `wrangler.jsonc` and deploy again.

If `wrangler` is not logged in here, deploy from a shell that is
(`wrangler login`), or use the Cloudflare API script-upload endpoint
with the same `wrangler.jsonc` bindings + migrations metadata.

## Local dev / test

```sh
npx wrangler dev   # local relay on http://localhost:8787 with local Durable Objects
npm test           # vitest: belt/cat/name validators, start + forfeit rules
```
