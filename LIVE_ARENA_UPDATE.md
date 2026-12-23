# BidMate: live arena and rematch update

Apply the included full replacement files to the latest Neon/performance-compatible
main branch. No new runtime dependencies, environment variables, or paid services.

## Behavior

- A room heartbeat runs every 9 seconds. Last activity less than 18 seconds
  old shows Online, 18–39 seconds shows Reconnecting, and 40 seconds or older
  shows Offline. Background-tab throttling or poor networks can delay these
  transitions; refreshing or returning to the tab resends presence. Leaving
  explicitly is immediate once the request succeeds.
- Explicit departures during an auction keep all accepted bids and sold items,
  but the departing session is revoked and cannot bid again. A departed leader
  can still win its existing bid. An explicit lobby departure releases its
  room slot and removes its wishlist entries. If the host leaves explicitly,
  ownership moves to an available remaining member when possible. A temporary
  host disconnect alone does not trigger automatic ownership transfer.
- Offline members don't block lobby readiness or immediate settlement after
  other players bid/pass. Reconnecting members retain their place during the
  grace period. Returning players may continue if the room still exists and
  their session is valid.
- Rematch is opt-in. The host requests confirmation after results; members
  accept or decline. The host can advance with at least two confirmed online
  members (including the host). Waiting, declined, disconnected and departed
  members are excluded from the new generation, along with their wishlist
  entries. Previous results/history are retained. The retained members are
  reset to their starting budgets and must mark ready again.
- The gradient and moving particles use CSS only, with reduced-motion support.
  The desktop live arena uses three panels; the mobile/tablet arena uses tabs
  while keeping the bid controls and wallet available. Long detail lists
  scroll inside their panels. History is a modal, not an inline page section.

## Validation

Run using a disposable database (smoke scripts create synthetic data):

```powershell
python -m pip install -r requirements-dev.txt
npm run build
python -m pytest -q
```

In a separate terminal with the virtual environment active:

```powershell
$env:BIDMATE_TESTING = "1"
$env:BIDMATE_DB = "$env:TEMP\bidmate-arena-test.db"
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --no-access-log --log-level warning
```

Then run:

```powershell
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

To test Neon, use a separate disposable branch and a private DATABASE_URL.
Remove BIDMATE_TESTING and BIDMATE_DB in the server terminal first. Do not
place real credentials in Git. Back up production before deploying.
The PostgreSQL migration is additive and automatic (schema revision 3).
Old memberships initially appear offline until they resume their room session.

Validation performed with the existing test suite, local PostgreSQL with
two separate app workers, and Chromium at desktop and phone viewport sizes.
A live Vercel/Neon deployment and physical mobile device confirmation are
still required after merging. This is not a full production security or
performance audit.
