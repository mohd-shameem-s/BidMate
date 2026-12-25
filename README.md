<div align="center">

<img src="static/favicon.png" alt="Last Raise logo" width="96">

# Last Raise

### The Auction Arena

**One More Bid. One More Chance.**

![Source version](https://img.shields.io/badge/Version-1.2.1-7658EE?style=flat-square)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat-square)
![Local Python tests](https://img.shields.io/badge/pytest-29%20passed-brightgreen?style=flat-square)

A lightweight, real-time multiplayer virtual auction game built for friends, strategy and friendly competition.

[![Play Last Raise](https://img.shields.io/badge/PLAY_LAST_RAISE-7658EE?style=for-the-badge&logo=googlechrome&logoColor=white)](https://last-raise.vercel.app)
[![GitHub Releases](https://img.shields.io/badge/RELEASES-24292E?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mohd-shameem-s/Last-Raise/releases)

**Virtual bids. Real excitement. No real money.**

</div>

---

## About Last Raise

Last Raise began with an Instagram reel about an auction game. I shared it with a close friend, and we started bidding against each other in chat. That game, along with the strategy of the IPL mini auction, inspired me to build an arena where friends could play together.

Create a private room, add items to a shared wishlist and decide how much of your virtual wallet each item is worth. Play on desktop or mobile.

## Key Features

| Area | What players can do |
| --- | --- |
| Rooms & players | Run live auctions for 2–8 players. Invite friends by code or link, set an optional room password and see who is online, reconnecting, offline or has left. |
| Modes & bidding | Play Classic, Rapid, IPL-style or Custom. Choose a budget, currency and bid increment. The server validates bids, balances and auction rules. |
| Wishlist & host controls | Manage items with categories, images and duplicate prevention. Confirm readiness, send reminders and start a five-second animated countdown. Hosts manage members, pause, resume or end the auction early. |
| Accounts & appearance | Join as a guest, register, log in or use optional Google Sign-In. Choose from eight illustrated avatars, set team names, logos and colours, and save a light or dark theme. |
| Chat & sound | Use room chat and six shared floating emoji reactions. Preview five sound themes and adjust the volume. |
| Results & rematches | Compare purchases and spending, export results to CSV and revisit auction history. Hosts and players can request a rematch. |
| Devices & storage | Play on desktop or mobile and install the PWA on supported devices. Neon PostgreSQL provides cloud storage, with SQLite available locally. |

## Game Experience

- A four-second gavel strike and logo reveal play before authentication appears. The intro can replay when the app reopens after 15 minutes of inactivity.
- An animated hourglass counts down to the first bid. On mobile, the Players and Activity tabs keep the current item name and thumbnail beside the bid controls.
- The lobby groups Copy code, Share invite link, Players & controls and Leave room in that order. The results view keeps its three room actions on one mobile row.
- In-app dialogs handle readiness reminders, rematch requests and session transfers. The navigation drawer, invitation sharing, sound previews and optional haptics are available alongside reduced-motion support.

## Application Screenshots

**Authentication** — Guest access, registration, sign-in and avatar selection.

![Last Raise authentication screen](docs/screenshots/01-authentication.png)

**Home** — Create or join a room and choose auction settings.

![Last Raise home screen](docs/screenshots/02-home.png)

**Auction lobby** — Build the wishlist, manage participants and confirm readiness.

![Last Raise auction lobby](docs/screenshots/03-lobby.png)

**Live auction arena** — Follow the current bid, wallet, countdown, room chat and reactions.

![Last Raise live auction arena](docs/screenshots/04-live-auction.png)

## Auction Modes

| Mode | Default timer | Experience |
| --- | --- | --- |
| Classic | 15 seconds | Traditional bidding |
| Rapid | 8 seconds | Fast-paced bidding |
| IPL-style | 30 seconds | Cricket-inspired auctions |
| Custom | 5–60 seconds | Configurable auction settings |

All modes use individual virtual wallets. IPL-style play does not enforce squad quotas.

## How to Play

1. Continue as a guest, sign in or register.
2. Create a room with your preferred mode, budget and bidding settings, or join by code or invitation link.
3. Add items to the shared wishlist. Everyone, including the host, confirms readiness.
4. The host starts the auction. After the five-second countdown, bid or pass while managing your wallet. Chat and react as the auction plays out.
5. Review purchases and balances, export the CSV, return home or request a rematch.

### Auction Rules

- Starting requires at least two available players, one item and readiness from all participants.
- In the lobby, the host can edit the starting budget and timer. A settings change resets readiness so players can review the new terms.
- Bids must meet the minimum and increment and fit the player's balance. Accepted bids reset the item timer unless the item sells immediately.
- The highest bidder must wait until outbid before bidding again or passing. A pass applies to the current item and round.
- Unsold items get a second opportunity. Wallet balances carry over between rounds.
- The server enforces host permissions. A rematch needs at least two eligible online players. The host starts with confirmed participants.

## Sound Themes

| Theme | Style |
| --- | --- |
| Neon Pulse | Modern electronic feedback |
| Cyber Arena | Futuristic competitive sounds |
| Royal Auction | Refined auction effects |
| Arcade Rush | Energetic arcade feedback |
| Zen Flow | Soft, minimal notifications |

Toggle sound globally, adjust master volume or preview individual sound categories. Events include auction and countdown cues, victories and connection alerts. Playback and mobile vibration depend on browser and device support.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Browser app | HTML5, CSS3, vanilla JavaScript, Web Audio API and installable Progressive Web App (PWA) |
| API & authentication | Python, FastAPI, Pydantic and Uvicorn. Bearer sessions and optional Google OAuth |
| Data & live updates | Neon PostgreSQL with Psycopg in production, SQLite locally. REST API, WebSockets and cloud snapshots |
| Testing | pytest and HTTPX for Python, Node.js for JavaScript checks, Playwright for browser tests |
| Delivery & hosting | Git and GitHub for version control, GitHub Actions for CI and Vercel for deployment and hosting. Docker, Docker Compose and Caddy for self-hosting |

## Application Architecture

```mermaid
flowchart TD
    A["Desktop browser"] --> C["Last Raise frontend"]
    B["Mobile browser or PWA"] --> C
    C <-->|REST API and live updates| D["FastAPI backend"]
    D --> E["Authentication"]
    D --> F["Auction engine"]
    D --> G["Room management"]
    D --> H["Database layer"]
    H --> I["Neon PostgreSQL in production"]
    H --> J["SQLite for local development"]
    K["GitHub repository"] --> L["Vercel deployment"]
    L --> D
```

## Performance and Accessibility

The frontend uses native CSS animations, lightweight images, browser-generated audio and a compressed startup sound. Countdown and reaction rendering limit repeated updates. Timed HTTP synchronization lets a player recover missed bids or pause events, and clients discard stale responses. The backend uses connection pooling, optimized database queries and concurrent bidding checks.

Desktop and mobile layouts support reduced motion, saved appearance and audio preferences, and scrolling where needed for zoom, keyboard input or smaller screens. Cloud latency, hosting limits and database wake-up time can affect responsiveness.

## Getting Started

Use Python 3.10+, Git and a modern browser. Node.js is needed for the build and JavaScript checks. Docker is optional.

```bash
git clone https://github.com/mohd-shameem-s/Last-Raise.git
cd Last-Raise
python -m venv .venv
```

Activate the environment in Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

On Linux or macOS:

```bash
source .venv/bin/activate
```

Install dependencies and start the server:

```bash
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open [localhost:8000](http://localhost:8000). Local development uses SQLite when PostgreSQL is unconfigured.

### Local Network Play

On a trusted Wi-Fi network, run the command below and share the host computer's local IP address and port 8000 with the other players. Keep the development server on the local network.

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

## Cloud Deployment

The public app uses Vercel, HTTPS and Neon PostgreSQL, with `main` as the production branch. Set environment variables privately using `.env.example` and the deployment guide. Optional Google Sign-In requires a Web OAuth client with the correct authorized origins. Keep credentials, session secrets and local databases out of Git.

[Live application](https://last-raise.vercel.app) · [Production health and version](https://last-raise.vercel.app/healthz) · [Source repository](https://github.com/mohd-shameem-s/Last-Raise) · [Releases](https://github.com/mohd-shameem-s/Last-Raise/releases)

## Install Last Raise as an App

- **Android:** Open the game in Chrome and choose **Install app** or **Add to Home screen** when available.
- **Desktop:** Use the install option in a compatible browser.
- **iOS:** Open the game in Safari and choose **Share → Add to Home Screen**.

Live multiplayer requires an active server connection.

## Testing

```bash
python -m pip install -r requirements-dev.txt
npm run build
python -m pytest -q
python -m py_compile main.py security.py cloud_db.py
```

To run individual JavaScript checks:

```bash
node tests/audio.test.cjs
node tests/audio_preview.test.cjs
node tests/navigation.test.cjs
node tests/layout_refinement.test.cjs
node tests/sync_recovery.test.cjs
node tests/session_lobby.test.cjs
```

With a disposable local server running, use the integration checks below. They create synthetic players and rooms. Use a disposable database or a dedicated test database branch.

```bash
python scripts/smoke_sync.py http://127.0.0.1:8000
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

Optional browser checks require Playwright and a compatible Chromium browser:

```bash
python scripts/smoke_navigation.py http://127.0.0.1:8000
python scripts/smoke_last_raise.py http://127.0.0.1:8000
```

### Local v1.2.1 Validation

| Check | Result |
| --- | --- |
| Python tests | 29 passed, with one Starlette/AnyIO deprecation warning |
| Build and JavaScript checks | Passed, including audio routing and previews, navigation, layout, intro replay, session transfer and synchronization recovery |
| Python compilation and Git whitespace check | Passed |
| Local health endpoint | Returned `ok` and version `1.2.1` |
| Synchronization smoke test | Passed countdown, missed bid recovery, pause/resume, reactions, settlement, matching balances and invalid-session rejection |
| Multiplayer gameplay | Manually played and verified locally |

## Project Structure

```text
Last-Raise/
├── .github/workflows/ci.yml
├── docs/
│   ├── guides/           # Deployment, Neon, performance and release checklist
│   ├── releases/        # Version-specific changes
│   └── screenshots/     # Authentication, home, lobby and live arena
├── scripts/             # Build, smoke tests and icon generation
├── static/              # HTML, CSS, JavaScript, avatars, icons, audio and PWA files
├── tests/               # Python and JavaScript tests
├── main.py
├── security.py
├── cloud_db.py
├── requirements.txt
├── requirements-dev.txt
├── package.json
├── package-lock.json
├── neon.ts
├── vercel.json
├── Dockerfile
├── compose.yaml
├── Caddyfile
├── .env.example
├── .gitignore
└── README.md
```

## Documentation

- [Deployment guide](docs/guides/DEPLOYMENT.md) and [Neon setup](docs/guides/NEON_SETUP.md)
- [Performance guide](docs/guides/PERFORMANCE.md) and [release checklist](docs/guides/RELEASE_CHECKLIST.md)
- [Desktop and mobile layouts](docs/releases/LAYOUT_REFINEMENT.md)
- [v1.2.1 stability update](docs/releases/STABILITY_UPDATE.md) and [session and multiplayer update](docs/releases/SESSION_AND_MULTIPLAYER_UPDATE.md)

## Security

Last Raise uses password hashing, expiring session tokens, optional room passwords, origin checks, security response headers and basic rate limiting. The server validates input, bids, wallet balances and host permissions. Public deployments require HTTPS and private environment configuration. Independent security auditing and large-scale load testing remain future work.

## Current Limitations

Multiplayer requires a server connection. Database wake-up times and hosting limits can affect response times. Audio, vibration and PWA installation vary by device. Google Sign-In needs external configuration. Automatic host replacement and cross-device recovery remain areas for improvement.

## Future Roadmap

- [ ] Spectator mode, automatic bidding, mystery auctions and shared-wallet auctions
- [ ] Advanced cricket auction rules, player achievements, badges and global leaderboards
- [ ] Reusable auction templates and PDF or Excel reports
- [ ] Account recovery, automatic host replacement and improved cross-device recovery
- [ ] Scalability improvements and load testing

## Release

### v1.2.1 — Stability & Multiplayer Experience Update

This source version adds recovery for missed auction updates, explicit transfer of an active player session, verified room availability and host editing of lobby budgets and timers. Guests can share a display name while retaining separate identities. Results show player departures so the room can see who remains eligible for a rematch.

### v1.2.0 — The Auction Arena

Introduced the Last Raise identity, animated intro and countdown, live reactions, customizable audio, responsive navigation and persistent cloud storage. Updates follow semantic versioning. See [published releases](https://github.com/mohd-shameem-s/Last-Raise/releases).

## Contributions

Fork the repository, create a feature branch, implement and test your changes, commit and open a pull request. Suggestions, feature requests and bug reports are welcome through [GitHub Issues](https://github.com/mohd-shameem-s/Last-Raise/issues).

## Disclaimer

Last Raise is for entertainment, friendly competition and education. All currencies, wallets, items, bids and transactions are virtual. The game does not support real-money payments, gambling or financial transactions.

## Developer

**Mohammed Shameem S** · [GitHub profile](https://github.com/mohd-shameem-s)

---

<div align="center">

<img src="static/favicon.png" alt="Last Raise" width="48">

**Last Raise — The Auction Arena**

One More Bid. One More Chance.

[Play Now](https://last-raise.vercel.app) · [Source Code](https://github.com/mohd-shameem-s/Last-Raise) · [Releases](https://github.com/mohd-shameem-s/Last-Raise/releases)

**Virtual bids. Real excitement. No real money.**

© 2027 Last Raise · v1.2.1

</div>
