# Last Raise v1.2.1 — Stability & Gameplay Refinement

## Reliability

In v1.2.0 the initial inventory/state request was followed by a long-lived room
socket. A connection that stopped delivering updates without closing could leave
a guest on an outdated item, countdown or phase while another player progressed.
A socket being open did not prove the latest server state was reaching the UI.
This is an identified code weakness, not a confirmed incident diagnosis.

v1.2.1 adds an authenticated, no-cache room revision synchronization endpoint.
Cloud deployments use serialized short HTTP requests (approximately every 0.8 s
during live play, plus request latency; 2 s otherwise), independent of long-lived
Vercel connections. Local deployments retain WebSockets with HTTP reconciliation.
A full snapshot is periodically requested to repair drift; older room revisions
and responses from previous sessions are rejected. Request deadlines, a freshness
watchdog and bounded retry backoff prevent indefinite client-side waits, and stale
bidding controls are disabled until state is synchronized. Bidding requests are
never automatically replayed after a timeout, since they may have committed.
Pause and resume return the committed snapshot to the host. Reconnect, tab focus
and online events request resynchronization. Neon keeps authoritative item deadlines,
wallet settlement, presence and room state; SQLite gains an additive revision column.

## Experience

- First-paint splash guard; the existing gavel animation now runs for 4 seconds.
  Quick refresh, active-room return, existing sound preferences and reduced-motion
  handling are preserved. The intro replays after 15 minutes away.
- Lobby action order: Copy code, Share invite link, Players & controls, Leave room.
- Results action order: Copy code, Share invite link, Leave room (three mobile icons
  in one row). Sharing remains disabled after lobby closure to prevent dead invitations.
- Themed asynchronous confirmations replace application-owned native confirm/prompt
  dialogs; form errors use app notifications. Browser/OS permission, sharing, install,
  and external sign-in screens remain controlled by their respective platforms.
- Static asset cache version updated and health endpoint reports 1.2.1.

## Testing

`npm run build` includes JS parsing, audio, navigation, layout and synchronization
regression checks. `python -m pytest -q` includes the two-client HTTP fallback
tests with SQLite and mock cloud storage. Run optional Playwright checks
(`scripts/smoke_navigation.py`, `scripts/smoke_last_raise.py`) against a disposable
server; their confirmation actions now exercise the new application dialog.

`python scripts/smoke_sync.py http://127.0.0.1:8000` creates a synthetic room and
two players, ignores WebSocket entirely, misses several updates, recovers
pause/resume, receives an emoji, settles an item and checks equal results.
Also run it against a Vercel preview connected to a separate Neon test branch.
Do not use production players' rooms or data.

The cloud request frequency is a trade-off for improved recovery. Measure database
and function usage, latency, and multi-player behavior before releasing. The
client-side checks and syntax checks passed when preparing this update, but actual
backend and browser integration tests need to be run in the developer's environment
with dependencies installed. No production deployment or independent load test
was performed by the update author.
