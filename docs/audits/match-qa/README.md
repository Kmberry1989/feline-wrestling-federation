# Match controls QA on ace2041

From the repository root, run `node --test tools/match-rules.test.cjs`. Six of nine tests previously stopped on missing VM globals. Supply arena bounds and the actual edge calculation, plus inert camera and sound hooks. All nine original assertions pass unchanged. The tenth test checks local and remote reversal, release, vertical velocity and AI acceleration/coasting. No game code changed.

## Browser checks

Served the repository root on loopback and followed the index redirect to fwf-arena.html in fresh Chromium contexts. Selected Story Mode → Arena → Moxie and skipped the opening segment. To keep software WebGL practical, suppressed continuous main scene draws after startup and rendered on demand for screenshots. Physics and AI continued running. For a short finishing sequence, set the opponent to 1 HP during play. The game handled damage, victory and chapter progression. This checks a finish from low health and does not measure full match balance, frame rate, physical phone feel or controller input.

- [Desktop, 1100 × 650](desktop.jpg) — D and A reversed movement intent, then release. Used Shift, Space, G and T against an approaching AI. Moxie took damage and changed height. A successful grab/throw pair was not confirmed. Space attacks finished Margo at 0 HP and [Chapter 1 completed](result.jpg).
- [Emulated touch, 844 × 390](mobile.jpg) — dragged right, reversed left and released. Observed the joystick and movement direction changing from (0.355, −0.935) to (−0.355, 0.935). Tapped the projected opponent position to pounce. [Moxie won](mobile-win.jpg) with Mabel at 0 HP. Back to setup returned to Step 1 and restored Moxie to 250 HP. Exact braking is covered by the VM test because collisions can still move a released cat.

## Local multiplayer

In `workers/fwf-multiplayer`, `npm test` passed 33 tests. Running `node test/smoke-local.mjs` against `wrangler dev --local --ip 127.0.0.1 --port 8787` passed 22 checks, including a paused match after guest disconnect and host victory after the 30-second deadline. No live opponents or production relay. Successful reconnection was not exercised.

After the desktop win, Back to setup returned to Step 1. Selected Multiplayer 1v1 → Arena → Moxie and intercepted Create room locally to simulate an [unreachable relay](offline.jpg). The error appeared and Back to setup returned to cat selection. The disabled Ready control still read “Loading opponent’s cat…” even without a room.

## Second pass

The [same offline failure](fixed.jpg) now leaves the disabled button labeled Ready. Only the label condition changed. The eleventh VM test covers the idle lobby, an empty room, model loading with a guest present, enabled Ready, and waiting after readying.

The expanded local smoke suite passed 26 checks. After disconnection, the guest reused the original token to restore slot 1. The host saw the pause clear and received fresh guest input. A second disconnect paused play again and triggered the expected forfeit. This exercises relay recovery through disposable WebSockets. The browser's automatic retry timer was not tested. All 33 worker unit tests passed again.

### Full-health desktop match

Entered Story Mode from the root redirect after leaving the unavailable lobby. Moxie and Margo both started at 250 HP. Used Chromium keyboard events to hold G, press T when a grab was observed, then release G. Used Space between grab attempts. The first grab set Moxie's held opponent to Margo. T cleared the hold, set Margo's throw timestamp and credited Moxie as the attacker. Margo also grabbed Moxie during the fight.

With the same on-demand rendering as above, no health or match state edits, and the regular AI, [Moxie won Chapter 1 by KO](full-end.jpg) at 0:58 on the game clock, 174 HP to 0. Back to setup restored both to 250 and cleared the holds. This was one automated keyboard match. Physical controller and phone feel remain unverified.
