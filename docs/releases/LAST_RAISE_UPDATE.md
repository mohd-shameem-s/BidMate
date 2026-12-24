# Last Raise v1.2.0 — Upgrade guide

Base: BidMate v1.1.0 source from the previous navigation update. The latest remote
commit was not independently fetched; review the Git diff against your actual
main branch before pushing. No remote repository or hosting setting was changed.

## Compatibility

The public identity is Last Raise; the existing favicon and PWA manifest identity
are retained. The repository history, `BIDMATE_*` environment variables, existing
SQLite file, SQLite/PostgreSQL data, local storage keys and room/profile tokens
are intentionally unchanged. PostgreSQL migration version 4 adds three room fields.
SQLite creates the same columns if missing. Do not delete your production database.

The start countdown uses a server timestamp, separates the five seconds from the
item timer, and forbids bid/pass before the gate opens. Reactions use a bounded
room transport buffer (24 entries, returned only while fresh, 1.2-second per-player
cooldown), not chat or history. Existing stale entries are pruned on new reaction,
early termination, normal finish or rematch.

Browser autoplay can disallow the intro sound until user interaction; the visual
intro is independent of audio. Reduced-motion skips the intro. The splash runs
once per app/tab session, not on internal page changes. The existing five sound
themes remain. The original startup effect is a compressed 3.2-second audio asset.

## Apply the update (Windows PowerShell)

Stop Uvicorn first. In the *existing cloned repository*, not the extracted archive:

```powershell
git switch main
git pull --ff-only origin main
git status
git switch -c last-raise-v1.2.0
Expand-Archive -Path "$HOME\Downloads\Last_Raise_v1.2.0_Update.zip" -DestinationPath "." -Force
git status --short
git diff --stat
```

If there are uncommitted changes, save or commit them before switching branches.
The update archive is an overlay; it does not contain a database, environment
file, Git history, virtual environment or Node modules. The three existing README screenshot
paths are retained.

## Verify locally

Activate your venv, install existing dependencies if necessary, and run:

```powershell
python -m pip install -r requirements-dev.txt
npm run build
python -m pytest -q
```

For isolated browser tests use a disposable database:
```powershell
$env:BIDMATE_TESTING="1"
$env:BIDMATE_DB="$env:TEMP\last-raise-test.db"
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log
```

In another PowerShell terminal:
```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8000/healthz"
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

Optional Playwright: `python -m pip install playwright`, then
`python -m playwright install chromium` and run
`python scripts/smoke_last_raise.py http://127.0.0.1:8000`.
Manual verification: new tab / PWA splash, original icon, guest invite, host reminder,
5-to-1 start, bid/pass, reactions, ordinary player's rematch request, host accepts,
host starts rematch, exit to home, dark/light theme, small-screen layout and sound preferences.

After stopping the test server:
```powershell
Remove-Item Env:BIDMATE_TESTING -ErrorAction SilentlyContinue
Remove-Item Env:BIDMATE_DB -ErrorAction SilentlyContinue
```

## Commit and deploy

Review the changed files, including the new MP3. Ensure .env, .env.local and database
files remain ignored. Commit and push only the reviewed update. Open a pull request,
wait for CI and Vercel Preview, then merge. Verify the production health endpoint
returns 1.2.0 and exercise a real test room before publishing a v1.2.0 release.

Do not remove older tags. Do not rename hosting or database configuration while
validating this upgrade. Rename the GitHub repository and change the Vercel domain
separately only after the release is verified; keep the old public address working
during the transition.

## Validation scope

Local backend/build checks and smoke scripts were exercised on SQLite; cloud
synchronization branches were tested with an isolated adapter fixture, not live Neon.
Actual production and installed-device verification remain required.

The enhanced browser flow passed in headless Chromium at desktop 1366×768 and
mobile 390×844 emulated viewports, including reminder and rematch popups, the
countdown, copied invite closure and synchronized emoji reactions. Actual touch
hardware, installed PWA update behavior and live Neon still require verification.
