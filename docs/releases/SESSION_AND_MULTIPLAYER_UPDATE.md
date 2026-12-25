# Last Raise v1.2.1 — Session & multiplayer refinement

Apply after the v1.2.1 stability patch. This update retains the synchronized
four-second intro, five-second auction countdown, independent HTTP recovery
and mobile arena from the previous update. The version remains 1.2.1.

## Session ownership

A guest receives an independently generated account ID; display names need
not be unique. When room labels collide, the second and subsequent labels
receive a short account-ID suffix (extended if necessary). The account name is
unchanged. Wallets, membership, bids and history remain keyed by IDs.

The browser generates a random screen credential. A Web Lock prevents a
second ordinary tab from silently reusing the current screen credential.
The server stores a hash and verifies it on account and room operations,
including polling, heartbeats, bids, controls and local sockets. A new screen
must explicitly confirm takeover. Registered email and Google sign-in may
also transfer ownership after successful authentication. The former screen
loses access on its next authenticated operation or visible synchronization.
The same room, player ID, host privileges, wallet and game state are recovered
rather than creating another player.

The credential is browser-session based, not a physical device fingerprint.
A distinct guest identity created in another browser is a separate account.
Browsers without Web Locks (including some plain HTTP LAN browsers) may ask
for an explicit transfer after reload. The account or room credential is
still needed; a display name is never a recovery credential. Old API-only
sessions without a screen binding remain compatible until a browser claims
them. Update/reload older clients before using the new session flow.

## UI and gameplay

- Verified room codes enable a green Join button; protected rooms also require
  password input. The actual password and room limits are checked at join time.
- A compact current-item name and thumbnail are visible in the mobile Players
  and Activity panels, alongside the existing bid controls. Live view and
  desktop retain their original item card.
- Lobby hosts can change the starting wallet (100–100,000) and timer (5–60s).
  Existing item minimum bids must fit the wallet. All participants receive the
  same starting balance and readiness is reset. Edits are rejected after
  auction start or if the generation changed.
- Explicit departures from the finished room generate a themed alert and a
  persistent notice; the departed player remains in results but is not
  eligible for rematch. At least two online players are needed. The host starts
  only with confirmed online participants, preserving consent and host rules.
- Duplicate names are supported; the item-name input starts empty.
- Existing button arrangement, countdown and application-owned dialogs remain.

## Performance and storage

No new frontend libraries or runtime dependencies. Synchronization keeps the
existing bounded, serialized HTTP requests and monotonic room revisions.
The common version/timer check remains one indexed query with the screen
ownership comparison included. Account validation uses a read or PostgreSQL
row lock rather than a dummy database write. Local broadcasts use a single
auth lookup for all connected recipients. Full state is still fetched only
when revisions change or recovery needs it.

An additive database migration creates the active-client columns and an
account-membership index for both SQLite and PostgreSQL. No existing database,
room, account, credentials, history, environment variable or configuration
files are overwritten by the patch. Run against a disposable database before
production deployment; PostgreSQL migration should also be verified on an
isolated preview database branch. Existing stored session identifiers are kept
for compatibility. Never share console logs containing bearer tokens or
screen credentials.

## Verification

Run `npm run build`, `python -m pytest -q`, and the isolated HTTP smoke
test in the installation guide. The new tests cover duplicate screen access,
explicit takeover, linked guest and account identities, identical guest names,
live transfer with preserved auction state, host-only settings, verified
room availability, and rematch departure eligibility.

Browser test: with a normal host and incognito guest, join using the valid
code, then open a second incognito tab in that same incognito session. Cancel
the first takeover prompt and confirm the original player still works.
Reload the second screen and confirm the transfer. Verify the previous screen
shows the session-ended dialog and the new one keeps the same player ID and
balance. Test a registered account from a separate browser/device as well.
Use the Players/Activity tabs on mobile to verify that the current item
remains visible above bid controls.
