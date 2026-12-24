# Last Raise v1.2.0 — Responsive layout refinement

This overlay is for the previously supplied Last Raise v1.2.0 project. It includes the prior copy-paste corrections plus the compact icon toolbar. The health/version remains 1.2.0 and the asset cache keys are bumped to 122.

## What changed
- Four accessible lobby icons in one row at mobile widths (760px or less); the same icons include text labels on desktops.
- Players & controls scrolls/focuses the existing sidebar. Wishlist shortcut removed; the wishlist itself is unchanged.
- Extra header/profile spacing, equal desktop home panels, and four room-setting fields per row on wider desktops (1040px+). Two columns on narrower displays. Scroll remains as an accessibility fallback for very short viewports or the mobile keyboard.
- Same-revision room updates now process received emoji reactions. The existing backend room-wide delivery is retained.
- Intro replays on first launch and after 15 minutes closed or in the background, not rapid refreshes. To protect gameplay it does not play while rejoining a room, and respects reduced-motion and sound settings. Browser autoplay policies may suppress the audio until interaction.

## Apply the update
Stop Uvicorn, then from the existing project root in PowerShell:

```powershell
git status --short
Expand-Archive -Path "$HOME\Downloads\Last_Raise_v1.2.0_Layout_Refinement.zip" -DestinationPath "." -Force
npm run build
node tests/layout_refinement.test.cjs
python -m pytest -q
```

The archive contains complete replacement versions of four static files and one new standalone regression test. No environment file, credentials, database, server changes, dependencies or Git history are included. Keep the original v1.2.0 files that are not in the archive, including the intro sound.

Start the server as usual and hard refresh the browser (Ctrl+Shift+R). Check that the four lobby controls sit in one row on mobile, show icons and labels on desktop, and that both forms fit the screen at normal zoom. Try with two or more players and send reactions from different auction panels. Test the 15-minute rule by closing/reopening the app. For a fast first-launch check, close all incognito windows and open a new incognito session, or use a fresh browser profile. No production data needs to be cleared.

## Verification
Build, syntax/audio/navigation checks, the new Node regression tests, and eight connected local WebSocket clients receiving a guest reaction passed. Tests for inactivity simulate the clock. Fresh graphical browser testing, actual installed mobile behaviour, live Neon/Vercel, and the complete pytest suite (pytest was unavailable in the current execution environment) remain to be verified locally by the developer.
