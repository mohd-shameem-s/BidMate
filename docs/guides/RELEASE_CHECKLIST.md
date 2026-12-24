# Last Raise release checklist

## Local verification

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest -q
python -m py_compile main.py security.py
node tests/audio.test.cjs
Get-ChildItem static -Filter *.js | ForEach-Object { node --check $_.FullName }
```

The GitHub workflow runs these checks on Python 3.10 and 3.12.
Before merging, manually verify dark/light themes at 320px, 375px, 768px and desktop widths; invitations for new and returning users; password-protected rooms; host and member readiness; reconnect during bidding; second-round unsold items; results, CSV, rematch, avatars and audio. Test up to eight separate devices or browser profiles. Automated tests do not replace these checks.

## GitHub

Commit the supplied files on your UI enhancement branch, push it, and open a pull request to main. Review the diff and wait for the Last Raise checks workflow to pass before merging.

## Free online demonstration (optional)

Render can run the existing Docker image with WebSockets. Select New > Web Service, connect the GitHub repository, select the main branch, Docker runtime and Free instance. Set the health check path to `/healthz` and environment variables:

- `BIDMATE_PUBLIC=1` (HTTPS only)
- `BIDMATE_DB=/data/bidmate.db`
- `PORT=8000`
- `GOOGLE_CLIENT_ID` only if configured for the service's exact HTTPS origin.

Keep one instance and one worker. Use throwaway guest profiles and non-sensitive sample items. Do not use real money. Render Free has an ephemeral filesystem: accounts, room history and games can disappear after idle shutdown, restart or redeployment. Cold starts can delay access. This is a demonstration, not durable production hosting. If you need persistent history, use the persistent-volume Docker Compose deployment described in DEPLOYMENT.md on an appropriate host.

GitHub Pages only serves static content. Vercel's function lifecycle and state model are not a drop-in fit for Last Raise's process-local timers and SQLite storage.

## Release safeguards

The proxy's body limit accommodates the existing team-logo size limit. The Docker command reduces routine access/handshake logging; WebSocket bearer tokens still travel in query strings, so ensure your hosting/proxy logs do not record them. The proxy limit applies to Caddy deployments, not direct access to Uvicorn or third-party hosting.

Do not commit .env, virtual environments, databases, or real credentials. Use HTTPS, a single worker and backups for persistent hosting. Independent security review, production load and device testing, privacy/moderation procedures, account recovery and multi-worker support remain pending. The provided configuration has not been live-deployed or tested on Render by this update.
