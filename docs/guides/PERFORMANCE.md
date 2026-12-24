# Last Raise cloud performance update

Applies to the Neon-enabled Last Raise branch with the certificate verification fix.
Stop all old application processes before applying this update; mixed versions do
not share the same room locking and revision protocol. Back up the database first.

## Changes
- Reuse up to four PostgreSQL client connections per application process, retaining
  certificate validation for Neon.
- Serialize mutations within each room, not across unrelated rooms.
- Batch item/bid/pass queries: a normal 20-item snapshot now uses seven SELECTs
  rather than 64 (excluding authentication, transaction setup and settlement).
- Store a monotonically increasing revision per room. Unchanged rooms use a
  lightweight authenticated check; sockets send small timer messages when needed.
- Update the local display from committed HTTP responses without waiting for a
  WebSocket round trip; reject older snapshots and keep server-side bid validation.
- Offload cloud room handlers and WebSocket database work from the main event loop.
- Singapore (sin1) Vercel function region, matching the user's Neon Singapore endpoint.
- Existing SQLite local mode, interface, audio and game rules remain available.

A schema migration adds the rooms.revision column; it does not replace existing data.

## Verify
In PowerShell, activate the virtual environment, then:
```powershell
python -m pip install -r requirements-dev.txt
npm run build
python -m pytest -q
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log --log-level warning
```
In another activated terminal, use a dedicated Neon test branch/database:
```powershell
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
```
Both scripts create synthetic test rooms. The second checks simultaneous joins and
bids, not actual browser clients. Test an auction manually on two devices and
compare the response time after warm-up. Do not commit .env, .env.local or database
credentials. Use the Neon pooled DATABASE_URL (with TLS).

## Results from this update
- Build and audio checks passed.
- 18 Python tests passed (one dependency deprecation warning).
- Disposable local PostgreSQL: migrated the prior schema; two independent
  Uvicorn processes shared room state, WebSocket updates, countdown settlement and
  persistent auction history.
- Disposable PostgreSQL concurrent test: seven joins allowed with one host,
  eighth join refused, exactly one equal concurrent bid accepted among eight.

## Limitations
Real Neon/Vercel latency was not measured in this environment. Cloud status
propagation remains polling-based (0.75 seconds between live checks, 1.5 seconds
in the lobby), plus database and network time. Serverless idle starts, function
duration limits, and free-tier usage still apply. Cloud settlement is request-driven;
if no clients remain connected, expiry is settled on the next authenticated
snapshot. Full deployment, eight actual browser/device testing, reconnect after
function timeout, load testing and independent security review remain required.
Use the Hobby tier only for eligible personal/noncommercial testing; no payment integration.
