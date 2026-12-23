# BidMate Violet Arena Enhanced

Overlay update for the previous BidMate Live Arena / Violet Arena project. It is not a full project archive. Stop the server before extraction. Keep the existing static/favicon.png (the violet gavel), configuration, database and avatars.

## Included
- Permanent violet dark theme; compact sign-in, homepage and mixer layout.
- Five original Web Audio sound palettes, previews on category enable, theme change and explicit Test. Preview ignores mute/category preferences but honors master volume. Disabling a category stops the current sample.
- Existing host-only early auction ending, results, presence, rematch and live arena behavior.
- Manifest with gavel icon filenames and Apple touch icon; use the generator on your real favicon.

## Windows PowerShell (project root)
1. `git status` and `git branch --show-current` before extracting. Continue on your existing enhancement branch.
2. Extract the ZIP into the existing project folder using `Expand-Archive -Path "$HOME\Downloads\BidMate_Violet_Arena_Enhanced.zip" -DestinationPath "." -Force`.
3. Open `static\favicon.png` and confirm it shows the gavel. `python -m pip install Pillow` then `python scripts/update_icons.py`. Do not generate from a lightning-icon source.
4. `python -m pip install -r requirements-dev.txt` if needed.
5. `npm run build`; `python -m pytest -q`; `python -m py_compile main.py security.py`.
6. `python -m uvicorn main:app --host 0.0.0.0 --port 8000 --no-access-log`.
7. Hard refresh localhost. Test dark theme, all auth modes, sound samples, and two-player auction with host End auction; check both results and rematch. Test on physical mobile.
8. After validation, stage only intended files (never .env or database), commit and push the feature branch; merge after review. Vercel auto-deploys if configured. Remove and reinstall the installed mobile app from the live HTTPS URL if its icon remains stale.

## Validation
22 backend tests passed; build checks including JavaScript syntax, routing and sound preview tests passed.
Chromium with local SQLite: 1536x729 and 1366x650 desktop, 390x844 mobile all auth tabs fit; 360x640 login and guest fit with minimal overflow, signup requires scrolling. Browser audio-node scheduling, category previews, and host End auction with guest result transition passed. Headless browser tests do not validate acoustic quality, physical vibration, Google OAuth or production Neon/Vercel behavior. Keep scrolling on constrained screens, zoom, expanded guides and longer forms instead of hiding controls.
