# BidMate v1.1.0 — Navigation & Experience Update

## Changes

- One animated, accessible right-side menu on desktop and mobile.
- Sound, audio settings, team style, auction history, edit team, install and sign out are grouped in the menu. Install only appears when the browser supplies an install prompt; iOS uses its browser share menu.
- The unauthenticated screen has no audio settings or sound switch. Sound starts enabled for new users; previously saved preferences are honored. Browser autoplay restrictions still apply.
- Dark violet by default, matching light appearance, saved per browser.
- The brand and Return to Home button return from a completed auction without deleting its results. Back first closes the drawer; from an active room it requests confirmation. Cancelling leaves the game intact. On the home screen or sign-in screen, Back follows normal browser/OS behavior.
- Sign-out confirmation, keyboard focus, reduced-motion support, responsive controls and copyright © 2027.
- Existing room, auction, rematch, database and concurrency logic retained. No additional runtime dependencies.
- Asset versions and revalidation help existing PWA installations pick up the update without an automatic reload during a live game.

## Apply to an existing Git checkout (Windows PowerShell)

Stop Uvicorn first. From your existing BidMate folder:

```powershell
git switch main
git pull origin main
git status
git switch -c navigation-experience-v1.1.0
Expand-Archive -Path "$HOME\Downloads\BidMate_v1.1.0_Final.zip" -DestinationPath "." -Force
python -m pip install -r requirements-dev.txt
npm run build
python -m pytest -q
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log
```

The archive contains the full project source at its root. It deliberately excludes
.git, local secrets, .env.local, .env, .venv, node_modules, .neon and SQLite data.
Your existing environment and Neon settings are not overwritten.

## Verify locally

Open http://localhost:8000. Run the following against an isolated SQLite or
dedicated test database, not populated production data:

```powershell
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

Optional automated UI test: install Playwright and its Chromium in a test
environment, then run `python scripts/smoke_navigation.py http://127.0.0.1:8000`.
The UI test creates synthetic rooms and players. Confirm regular browser and installed PWA
navigation on your actual mobile device as well.

Check guest/login/signup, menu animation, theme persistence, audio previews, history,
all existing gameplay, Back/brand/Home, and sign-out before release. Use separate
browser profiles or devices for multiplayer. Small displays or zoomed pages may scroll
where required for accessibility; the existing live auction viewport layout remains.

## Validation performed for this source update

- Build, audio routing, audio preview and navigation assertions: passed.
- Backend test suite: 23 passed.
- Local SQLite integration: cloud-compatible smoke, eight-player concurrent joins/bids, departure and confirmed rematch passed.
- Chromium browser automation at 1366×768 and 360×740: guest, responsive drawer, saved theme/sound, audio/history dialogs, active-room Back cancellation, finished-auction navigation and sign out passed.
- Production Neon/Vercel and physical-device PWA testing must be performed after applying the update.

## Publish after verification

Review git status and diffs, and confirm secret files remain ignored. Commit the
changes, push the feature branch, create a pull request to main and merge after
checks pass. Vercel should deploy the main branch automatically. Verify the
production health endpoint reports 1.1.0 and test a complete game before publishing
a new GitHub release tagged v1.1.0. Keep the existing v1.0.0 release.
